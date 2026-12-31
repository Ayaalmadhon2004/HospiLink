// Business rules that need the real database to be proven: races between bed/patient writes, soft delete and
// discharge side effects, clinical thresholds, shift windows and money limits.
import { prisma, resetDb, closeDb } from './helpers/db';
import { call } from './helpers/app';
import { bearer, makeWorld, makeBed, makePatient, makeStaff, makeUser, makeMedication, makePrescription } from './helpers/factories';
import { runReminders } from '../src/services/reminders.service';
import { lockBeds } from '../src/services/bedAssignment';
import { ingestReadings } from '../src/services/vitalsIngest';
import { parseJson } from '../src/services/vitalsAdapters';
import { attachDispatchEvents } from '../src/middlewares/dispatch.socket';
import { buildApp } from './helpers/app';
import type { Socket } from 'socket.io';

beforeEach(resetDb);
afterAll(closeDb);

/** Every OCCUPIED bed has a patient and every bed with a patient is OCCUPIED. */
const inconsistentBeds = async () => {
  const beds = await prisma.bed.findMany({ include: { patient: true } });
  return beds.filter((b) => (b.status === 'OCCUPIED') !== Boolean(b.patient)).map((b) => `${b.bedNumber}:${b.status}:${b.patient?.id ?? 'empty'}`);
};

const HTTP = { ok: 200, created: 201, badRequest: 400, forbidden: 403 } as const;
const ROUNDS = 8;
const MINUTE_MS = 60_000;
const SOON_MINUTES = 20;
const TACHYCARDIA = 180;
const NORMAL_HEART_RATE = 80;
const SEVERE_BRADYCARDIA = 20;
const RAISED_LIMIT = 150;
const LOW_CEILING = 120;
const ABOVE_CEILING = 200;
const BURST = 12;
const MAX_UNIT_PRICE = 1_000_000_000;
const BIG_QUANTITY = 1000;
const STOCK = 5;
const LOCK_HOLD_MS = 500;
const QUEUE_MS = 6000; // longer than Prisma's default 5s transaction limit
const CONFLICT = 409;

const rounds = Array.from({ length: ROUNDS }, (_, i) => i);
/** Runs `step` once per item, strictly one after another. */
const inSequence = <T>(items: readonly T[], step: (item: T) => Promise<void>): Promise<void> =>
  items.reduce<Promise<void>>(async (previous, item) => {
    await previous;
    await step(item);
  }, Promise.resolve());

describe('bed <-> patient invariant under concurrency', () => {
  it('two simultaneous moves of the same patient never leave a ghost OCCUPIED bed', async () => {
    const { admin, hospital, ward, bed, patient } = await makeWorld();
    const [b2, b3] = [await makeBed(hospital.id, ward.id), await makeBed(hospital.id, ward.id)];
    await call('put', `/api/patients/${patient.id}`, bearer(admin.id), { bedId: bed.id });
    await inSequence(rounds, async () => {
      await Promise.all([b2, b3].map((b) => call('put', `/api/patients/${patient.id}`, bearer(admin.id), { bedId: b.id })));
      expect(await inconsistentBeds()).toEqual([]);
    });
  });

  it('an edit that waits its turn behind a slow bed change succeeds instead of failing with a 500', async () => {
    const { admin, hospital, patient } = await makeWorld();
    let waiting: Promise<number> | undefined;
    await prisma.$transaction(async (tx) => {
      await lockBeds(tx, hospital.id);
      waiting = call('put', `/api/patients/${patient.id}`, bearer(admin.id), { diagnosis: 'after the queue' }).then((r) => r.status);
      await new Promise((resolve) => setTimeout(resolve, QUEUE_MS));
    }, { timeout: 2 * QUEUE_MS });
    expect(await waiting).toBe(HTTP.ok);
  });

  it('a discharge racing a bed move leaves no ghost bed and no discharged patient in a bed', async () => {
    const { admin, hospital, ward } = await makeWorld();
    await inSequence(rounds, async () => {
      const p = await makePatient(hospital.id);
      const [from, to] = [await makeBed(hospital.id, ward.id), await makeBed(hospital.id, ward.id)];
      await call('put', `/api/patients/${p.id}`, bearer(admin.id), { bedId: from.id });
      await Promise.all([
        call('put', `/api/patients/${p.id}/discharge`, bearer(admin.id)),
        call('put', `/api/beds/${to.id}`, bearer(admin.id), { patientId: p.id }),
      ]);
      const after = await prisma.patient.findUniqueOrThrow({ where: { id: p.id } });
      expect(after.status === 'DISCHARGED' ? after.bedId : null).toBeNull();
      expect(await inconsistentBeds()).toEqual([]);
    });
  });
});

describe('discharge and readmission', () => {
  it('a nurse cannot discharge through the general update route', async () => {
    const { nurse, patient } = await makeWorld();
    const res = await call('put', `/api/patients/${patient.id}`, bearer(nurse.id), { status: 'DISCHARGED' });
    expect(res.status).toBe(HTTP.forbidden);
    expect((await prisma.patient.findUniqueOrThrow({ where: { id: patient.id } })).status).toBe('OBSERVATION');
  });

  it('readmitting clears the old discharge date', async () => {
    const { doctor, patient } = await makeWorld();
    await call('put', `/api/patients/${patient.id}/discharge`, bearer(doctor.id));
    await call('put', `/api/patients/${patient.id}`, bearer(doctor.id), { status: 'STABLE' });
    expect((await prisma.patient.findUniqueOrThrow({ where: { id: patient.id } })).dischargeDate).toBeNull();
  });
});

describe('deleted patients', () => {
  const inMinutes = (m: number) => new Date(Date.now() + m * MINUTE_MS);

  it('their upcoming appointments are cancelled: the doctor slot is free again and nobody is reminded', async () => {
    const { admin, doctor, hospital, patient } = await makeWorld();
    const staff = await makeStaff(hospital.id, { userId: doctor.id });
    const other = await makePatient(hospital.id);
    const at = inMinutes(SOON_MINUTES);
    const appt = await prisma.appointment.create({ data: { patientId: patient.id, doctorId: staff.id, scheduledAt: at, type: 'CONSULTATION', department: 'ICU' } });

    expect((await call('delete', `/api/patients/${patient.id}`, bearer(admin.id))).status).toBe(HTTP.ok);

    expect((await prisma.appointment.findUniqueOrThrow({ where: { id: appt.id } })).status).toBe('CANCELLED');
    expect((await runReminders()).appointments).toBe(0);
    const rebook = await call('post', '/api/appointments', bearer(admin.id), { patientId: other.id, doctorId: staff.id, scheduledAt: at.toISOString(), type: 'CONSULTATION' });
    expect(rebook.status).toBe(HTTP.created);
  });

  it('are never named in an appointment reminder, even if a live appointment row is left behind', async () => {
    const { doctor, hospital, patient } = await makeWorld();
    const staff = await makeStaff(hospital.id, { userId: doctor.id });
    await prisma.appointment.create({ data: { patientId: patient.id, doctorId: staff.id, scheduledAt: inMinutes(SOON_MINUTES), type: 'CONSULTATION', department: 'ICU' } });
    await prisma.patient.update({ where: { id: patient.id }, data: { deletedAt: new Date() } });
    expect((await runReminders()).appointments).toBe(0);
  });
});

describe('vital thresholds', () => {
  it('configuring one limit keeps the built-in defaults for the others', async () => {
    const { doctor, nurse, patient } = await makeWorld();
    const put = await call('put', '/api/vitals/thresholds', bearer(doctor.id), { department: 'ICU', vitalType: 'HEART_RATE', maxCritical: RAISED_LIMIT });
    expect(put.status).toBe(HTTP.ok);
    const res = await call('post', '/api/vitals', bearer(nurse.id), { patientId: patient.id, heartRate: SEVERE_BRADYCARDIA });
    expect(res.body.data.isCritical).toBe(true);
  });

  it('a partial update cannot leave the limits out of order', async () => {
    const { doctor } = await makeWorld();
    await call('put', '/api/vitals/thresholds', bearer(doctor.id), { department: 'ICU', vitalType: 'HEART_RATE', maxCritical: LOW_CEILING });
    const res = await call('put', '/api/vitals/thresholds', bearer(doctor.id), { department: 'ICU', vitalType: 'HEART_RATE', minCritical: ABOVE_CEILING });
    expect(res.status).toBe(HTTP.badRequest);
  });
});

describe('device batches', () => {
  it('two timed readings of one patient are both stored, so an earlier critical value is not overwritten', async () => {
    const { hospital, patient } = await makeWorld();
    const readings = parseJson({
      readings: [
        { patientCode: patient.patientCode, heartRate: TACHYCARDIA, observedAt: '2026-01-01T10:00:00Z' },
        { patientCode: patient.patientCode, heartRate: NORMAL_HEART_RATE, observedAt: '2026-01-01T10:05:00Z' },
      ],
    });
    await ingestReadings(hospital.id, 'key', readings);
    const stored = await prisma.patientVitals.findMany({ where: { patientId: patient.id }, orderBy: { recordedAt: 'asc' } });
    expect(stored.map((v) => [v.heartRate, v.isCritical])).toEqual([[TACHYCARDIA, true], [NORMAL_HEART_RATE, false]]);
  });
});

describe('notifications', () => {
  it('pending and deactivated accounts receive no clinical alerts', async () => {
    const { hospital, nurse, patient } = await makeWorld();
    const pending = await makeUser(hospital.id, 'DOCTOR', { accountStatus: 'PENDING' });
    const disabled = await makeUser(hospital.id, 'NURSE', { accountStatus: 'DISABLED' });
    await call('post', '/api/vitals', bearer(nurse.id), { patientId: patient.id, heartRate: ABOVE_CEILING });
    expect(await prisma.notification.count({ where: { userId: { in: [pending.id, disabled.id] } } })).toBe(0);
    expect(await prisma.notification.count()).toBeGreaterThan(0);
  });
});

describe('shift windows', () => {
  it('a night shift across midnight appears on the timeline and date filter of both local days', async () => {
    const { admin, hospital } = await makeWorld();
    await prisma.hospital.update({ where: { id: hospital.id }, data: { timezone: 'Asia/Gaza' } });
    const staff = await makeStaff(hospital.id);
    // 19:00 on 10 June to 07:00 on 11 June, local time (UTC+3 in summer).
    await prisma.shift.create({ data: { staffId: staff.id, type: 'NIGHT', department: 'ICU', startTime: new Date('2026-06-10T16:00:00Z'), endTime: new Date('2026-06-11T04:00:00Z') } });
    await inSequence(['2026-06-10', '2026-06-11'], async (date) => {
      const timeline = await call('get', `/api/staff/shifts/timeline?date=${date}`, bearer(admin.id));
      expect(timeline.body.data.ICU).toHaveLength(1);
      const list = await call('get', `/api/staff/shifts?date=${date}`, bearer(admin.id));
      expect(list.body.data).toHaveLength(1);
    });
    const before = await call('get', '/api/staff/shifts?date=2026-06-09', bearer(admin.id));
    expect(before.body.data).toHaveLength(0);
  });

  it('a date filter that is not YYYY-MM-DD is refused, not a server error', async () => {
    const { admin } = await makeWorld();
    const urls = ['/api/staff/shifts/timeline?date=2026', '/api/appointments?date=December%2030%2C%202026'];
    const statuses = await Promise.all(urls.map(async (url) => (await call('get', url, bearer(admin.id))).status));
    expect(statuses).toEqual([HTTP.badRequest, HTTP.badRequest]);
  });
});

describe('billing limits', () => {
  it('a line or an invoice total beyond the integer range is a 400, not a server error', async () => {
    const { admin, patient } = await makeWorld();
    const inv = await call('post', '/api/billing/invoices', bearer(admin.id), { patientId: patient.id });
    const url = `/api/billing/invoices/${inv.body.data.id}/lines`;
    const huge = await call('post', url, bearer(admin.id), { description: 'x', quantity: BIG_QUANTITY, unitPriceMinor: MAX_UNIT_PRICE });
    expect(huge.status).toBe(HTTP.badRequest);
    const bigLine = { description: 'x', quantity: 1, unitPriceMinor: MAX_UNIT_PRICE };
    await call('post', url, bearer(admin.id), bigLine);
    await call('post', url, bearer(admin.id), bigLine);
    const overflow = await call('post', url, bearer(admin.id), bigLine);
    expect(overflow.status).toBe(HTTP.badRequest);
  });
});

describe('incidents', () => {
  const incident = { title: 'Leak', type: 'OTHER', severity: 'LOW', location: 'A', reportedBy: 'me' };

  it('a burst of incidents reported at once all get their own code', async () => {
    const { admin } = await makeWorld();
    const results = await Promise.all(Array.from({ length: BURST }, () => call('post', '/api/incidents', bearer(admin.id), incident)));
    expect(results.map((r) => r.status)).toEqual(Array(BURST).fill(HTTP.created));
    expect(new Set(results.map((r) => r.body.data.code)).size).toBe(BURST);
  });

  it('editing a resolved incident keeps its resolution time; reopening clears it', async () => {
    const { admin } = await makeWorld();
    const { body } = await call('post', '/api/incidents', bearer(admin.id), incident);
    const url = `/api/incidents/${body.data.id}`;
    const first = await call('put', `${url}/status`, bearer(admin.id), { status: 'RESOLVED' });
    const again = await call('put', url, bearer(admin.id), { status: 'RESOLVED', title: 'Leak (fixed)' });
    const viaStatus = await call('put', `${url}/status`, bearer(admin.id), { status: 'RESOLVED' });
    expect(again.body.data.resolvedAt).toBe(first.body.data.resolvedAt);
    expect(viaStatus.body.data.resolvedAt).toBe(first.body.data.resolvedAt);
    const reopened = await call('put', `${url}/status`, bearer(admin.id), { status: 'ACTIVE' });
    expect(reopened.body.data.resolvedAt).toBeNull();
  });
});

describe('pharmacy', () => {
  it('a prescription being cancelled cannot be dispensed at the same moment', async () => {
    const { hospital, doctor, nurse, patient } = await makeWorld();
    const med = await makeMedication(hospital.id, { stockQuantity: STOCK });
    const { prescription, item } = await makePrescription(hospital.id, patient.id, med.id);
    expect(doctor).toBeDefined();
    let dispensing: Promise<{ status: number }> | undefined;
    // The cancellation has written the row but not committed yet while the nurse dispenses.
    await prisma.$transaction(async (tx) => {
      await tx.prescription.update({ where: { id: prescription.id }, data: { status: 'CANCELLED' } });
      dispensing = call('post', '/api/pharmacy/dispense', bearer(nurse.id), { prescriptionItemId: item.id, quantity: 1 }).then((r) => r);
      await new Promise((resolve) => setTimeout(resolve, LOCK_HOLD_MS));
    });
    expect((await dispensing)?.status).toBe(CONFLICT);
    expect((await prisma.medication.findUniqueOrThrow({ where: { id: med.id } })).stockQuantity).toBe(STOCK);
  });
});

describe('dispatch location pings', () => {
  it('a status sent over the socket is mirrored on the unit call, like the HTTP route does', async () => {
    buildApp(); // initialises socket.io for getIO()
    const { hospital } = await makeWorld();
    const dispatcher = await makeUser(hospital.id, 'DISPATCHER');
    const dispatch = await prisma.dispatchCall.create({ data: { hospitalId: hospital.id, type: 'Fall', location: 'A', status: 'EN_ROUTE' } });
    const unit = await prisma.dispatchUnit.create({ data: { hospitalId: hospital.id, unitCode: 'A-1', unitType: 'AMBULANCE', status: 'EN_ROUTE', currentCallId: dispatch.id } });
    const handlers: Record<string, (data: unknown) => Promise<void>> = {};
    const socket = {
      id: 's1',
      data: { user: { id: dispatcher.id, role: 'DISPATCHER', hospitalId: hospital.id } },
      on: (event: string, handler: (data: unknown) => Promise<void>) => { handlers[event] = handler; },
      to: () => ({ to: () => ({ emit: () => undefined }) }),
    } as unknown as Socket;
    attachDispatchEvents(socket);

    await handlers['unit-location-update']({ unitId: unit.id, lat: 1, lng: 1, status: 'ON_SCENE' });

    expect((await prisma.dispatchCall.findUniqueOrThrow({ where: { id: dispatch.id } })).status).toBe('ON_SCENE');
  });
});
