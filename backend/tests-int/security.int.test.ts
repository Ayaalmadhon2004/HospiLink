// Abuse cases against the real server: least-privilege roles, cross-site requests, live sockets after access is removed,
// tenant isolation of legacy uploads, and two data-integrity rules around admins and incident codes.
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { io, Socket } from 'socket.io-client';
import { prisma, resetDb, closeDb } from './helpers/db';
import { makeWorld, makeUser, makeStaff, makeWard, makeBed, tokenFor, bearer } from './helpers/factories';
import { startServer, connectAs, connectUser, settle, http, RunningServer } from './helpers/server';

type World = Awaited<ReturnType<typeof makeWorld>>;
const ORIGIN = 'http://localhost:5173';
const EVIL = 'https://evil.example';
const PNG = Buffer.from('89504e470d0a1a0a0000', 'hex');
const STATUS = { OK: 200, CREATED: 201, BAD_REQUEST: 400, FORBIDDEN: 403, NOT_FOUND: 404, CONFLICT: 409, TOO_LARGE: 413 } as const;
const SERVER_BOOT_MS = 60_000;
const HOUR_MS = 3_600_000;
const HEART_RATE = 80;
const OVER_UPLOAD_LIMIT = 5 * 2 ** 20 + 1; // one byte above the 5 MB upload limit

let server: RunningServer;
let A: World;
let B: World;
let open: Socket[] = [];

beforeAll(async () => {
  server = await startServer();
}, SERVER_BOOT_MS);

afterAll(async () => {
  await server.stop();
  await closeDb();
});

beforeEach(async () => {
  await resetDb();
  A = await makeWorld();
  B = await makeWorld();
});

afterEach(() => {
  open.forEach((s) => s.disconnect());
  open = [];
});

const cookieSocket = (userId: string, origin: string): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = io(server.url, {
      transports: ['websocket'], forceNew: true, reconnection: false,
      extraHeaders: { Origin: origin, Cookie: `token=${tokenFor(userId)}` },
    });
    open.push(socket);
    socket.once('connect', () => resolve(true));
    socket.once('connect_error', () => resolve(false));
  });

const upload = async (userId: string, patientId: string, content: Buffer, type: string, name: string) => {
  const form = new FormData();
  form.set('reportFile', new Blob([new Uint8Array(content)], { type }), name);
  const res = await fetch(`${server.url}/api/patients/${patientId}/reports`, { method: 'POST', headers: { Authorization: bearer(userId), Origin: ORIGIN }, body: form });
  return { status: res.status, body: (await res.json()) as { data?: { fileName: string } } };
};

describe('a DISPATCHER cannot reach clinical data', () => {
  it('cannot read vitals or appointments', async () => {
    const dispatcher = await makeUser(A.hospital.id, 'DISPATCHER');
    const staff = await makeStaff(A.hospital.id);
    const appointment = await prisma.appointment.create({ data: { patientId: A.patient.id, doctorId: staff.id, scheduledAt: new Date(Date.now() + HOUR_MS), type: 'CONSULTATION', department: 'ICU' } });
    const vitals = await prisma.patientVitals.create({ data: { patientId: A.patient.id, heartRate: HEART_RATE, recordedBy: A.nurse.id } });
    const urls = ['/api/vitals', `/api/vitals/${vitals.id}`, '/api/appointments', '/api/appointments/today', '/api/appointments/upcoming', `/api/appointments/${appointment.id}`];
    const statuses = async (userId: string) => Promise.all(urls.map(async (url) => ({ url, status: (await http(server, 'GET', url, userId)).status })));
    expect(await statuses(dispatcher.id)).toEqual(urls.map((url) => ({ url, status: STATUS.FORBIDDEN })));
    expect(await statuses(A.nurse.id)).toEqual(urls.map((url) => ({ url, status: STATUS.OK })));
  });

  it('cannot put a file into a patient record', async () => {
    const dispatcher = await makeUser(A.hospital.id, 'DISPATCHER');
    expect((await upload(dispatcher.id, A.patient.id, PNG, 'image/png', 'x.png')).status).toBe(STATUS.FORBIDDEN);
    expect(await prisma.report.count()).toBe(0);
  });
});

describe('report uploads', () => {
  it('refuses content that is not what its type claims, and answers 400 rather than 500', async () => {
    expect((await upload(A.nurse.id, A.patient.id, Buffer.from('<script>alert(1)</script>'), 'image/png', 'x.png')).status).toBe(STATUS.BAD_REQUEST);
    expect((await upload(A.nurse.id, A.patient.id, Buffer.from('hello'), 'text/plain', 'x.txt')).status).toBe(STATUS.BAD_REQUEST);
    expect((await upload(A.nurse.id, A.patient.id, Buffer.alloc(OVER_UPLOAD_LIMIT), 'image/png', 'big.png')).status).toBe(STATUS.TOO_LARGE);
  });

  it('keeps an Arabic file name readable', async () => {
    const res = await upload(A.nurse.id, A.patient.id, PNG, 'image/png', 'تقرير.png');
    expect(res.status).toBe(STATUS.CREATED);
    expect(res.body.data?.fileName).toBe('تقرير.png');
  });
});

describe('cross-site requests with the session cookie', () => {
  it('refuses a WebSocket opened by another site', async () => {
    expect(await cookieSocket(A.doctor.id, ORIGIN)).toBe(true);
    expect(await cookieSocket(A.doctor.id, EVIL)).toBe(false);
  });

  it('refuses a state change posted by another site', async () => {
    const call = await prisma.dispatchCall.create({ data: { hospitalId: A.hospital.id, type: 'Accident', location: 'Main St', priority: 'HIGH' } });
    const post = (origin: string) =>
      fetch(`${server.url}/api/dispatch/calls/${call.id}/cancel`, { method: 'POST', headers: { Origin: origin, Cookie: `token=${tokenFor(A.admin.id)}` } });
    expect((await post(EVIL)).status).toBe(STATUS.FORBIDDEN);
    expect((await prisma.dispatchCall.findUniqueOrThrow({ where: { id: call.id } })).status).toBe('PENDING');
    expect((await post(ORIGIN)).status).toBe(STATUS.OK);
  });
});

describe('live sockets lose access together with the account', () => {
  it('drops them when an admin deactivates the user or changes their role', async () => {
    const nurse = await connectUser(server, A.nurse.id);
    const doctor = await connectUser(server, A.doctor.id);
    open.push(nurse, doctor);
    expect((await http(server, 'PUT', `/api/users/${A.nurse.id}/deactivate`, A.admin.id)).status).toBe(STATUS.OK);
    expect((await http(server, 'PUT', `/api/users/${A.doctor.id}/role`, A.admin.id, { role: 'DISPATCHER' })).status).toBe(STATUS.OK);
    await settle();
    expect(nurse.connected).toBe(false);
    expect(doctor.connected).toBe(false);
  });

  it('drops only the signed-out session on logout', async () => {
    const jwtFor = () => {
      return jwt.sign({ userId: A.doctor.id }, process.env.JWT_SECRET as string, { expiresIn: '1h', jwtid: randomUUID() });
    };
    const [first, second] = [jwtFor(), jwtFor()];
    const s1 = await connectAs(server, first);
    const s2 = await connectAs(server, second);
    open.push(s1, s2);
    await fetch(`${server.url}/api/auth/logout`, { method: 'POST', headers: { Origin: ORIGIN, Authorization: `Bearer ${first}` } });
    await settle();
    expect(s1.connected).toBe(false);
    expect(s2.connected).toBe(true);
  });
});

describe('legacy files under /uploads', () => {
  const name = 'security-int-legacy.pdf';
  const file = path.resolve(__dirname, '../uploads', name);
  beforeAll(() => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, '%PDF-1.4 test');
  });
  afterAll(() => fs.rmSync(file, { force: true }));

  it('are served only to clinical staff of the hospital that owns the report', async () => {
    await prisma.report.create({ data: { fileName: name, fileUrl: `/uploads/${name}`, fileType: 'application/pdf', patientId: A.patient.id } });
    const dispatcher = await makeUser(A.hospital.id, 'DISPATCHER');
    const get = async (userId: string) => (await http(server, 'GET', `/uploads/${name}`, userId)).status;
    expect(await get(A.nurse.id)).toBe(STATUS.OK);
    expect(await get(B.admin.id)).toBe(STATUS.NOT_FOUND);
    expect(await get(dispatcher.id)).toBe(STATUS.FORBIDDEN);
  });
});

describe('integrity', () => {
  it('two admins deactivating each other at once never leaves the hospital without an admin', async () => {
    const second = await makeUser(A.hospital.id, 'ADMIN');
    await Promise.all([
      http(server, 'PUT', `/api/users/${second.id}/deactivate`, A.admin.id),
      http(server, 'PUT', `/api/users/${A.admin.id}/deactivate`, second.id),
    ]);
    expect(await prisma.user.count({ where: { hospitalId: A.hospital.id, role: 'ADMIN', accountStatus: 'ACTIVE' } })).toBeGreaterThan(0);
  });

  it('incidents can still be created after one was deleted, also concurrently', async () => {
    const create = () => http(server, 'POST', '/api/incidents', A.admin.id, { title: 'Leak', type: 'EQUIPMENT_FAILURE', severity: 'MODERATE', location: 'B1', reportedBy: 'Ops' });
    const first = await create();
    await create();
    expect((await http(server, 'DELETE', `/api/incidents/${first.body.data.id}`, A.admin.id)).status).toBe(STATUS.OK);
    const after = await Promise.all([create(), create(), create()]);
    expect(after.map((r) => r.status)).toEqual(after.map(() => STATUS.CREATED));
  });
});

describe('least privilege for the DISPATCHER', () => {
  it('sees which beds are taken, but no patient, staff or rota', async () => {
    const dispatcher = await makeUser(A.hospital.id, 'DISPATCHER');
    const bed = await makeBed(A.hospital.id, (await makeWard(A.hospital.id)).id);
    await prisma.patient.update({ where: { id: A.patient.id }, data: { bedId: bed.id } });
    const forbidden = ['/api/patients', '/api/staff', '/api/staff/shifts', '/api/staff/shifts/timeline'];
    const statuses = await Promise.all(forbidden.map(async (url) => (await http(server, 'GET', url, dispatcher.id)).status));
    expect(statuses).toEqual(forbidden.map(() => STATUS.FORBIDDEN));
    const beds = await http(server, 'GET', '/api/beds', dispatcher.id);
    const single = await http(server, 'GET', `/api/beds/${bed.id}`, dispatcher.id);
    expect(JSON.stringify([beds, single])).not.toContain(A.patient.id);
    expect(JSON.stringify(await http(server, 'GET', '/api/beds', A.nurse.id))).toContain(A.patient.id);
  });
});

describe('clinical records keep their history', () => {
  it('keeps the old reading when vitals are changed and then deleted', async () => {
    const admin = await makeUser(A.hospital.id, 'ADMIN');
    const vitals = await prisma.patientVitals.create({ data: { patientId: A.patient.id, heartRate: HEART_RATE, recordedBy: A.nurse.id } });
    const changed = await http(server, 'PUT', `/api/vitals/${vitals.id}`, A.nurse.id, { heartRate: HEART_RATE + 1 });
    const removed = await http(server, 'DELETE', `/api/vitals/${vitals.id}`, admin.id);
    expect([changed.status, removed.status]).toEqual([STATUS.OK, STATUS.OK]);
    const history = await prisma.auditLog.findMany({ where: { entityId: vitals.id, action: { startsWith: 'VITALS_BEFORE' } }, orderBy: { createdAt: 'asc' } });
    expect(history.map((row) => [row.action, JSON.parse(row.details ?? '{}').heartRate])).toEqual([
      ['VITALS_BEFORE_UPDATE', HEART_RATE],
      ['VITALS_BEFORE_DELETE', HEART_RATE + 1],
    ]);
  });

  it('discharges once, and the audit trail marks the refused repeat as failed', async () => {
    const admin = await makeUser(A.hospital.id, 'ADMIN');
    const url = `/api/patients/${A.patient.id}/discharge`;
    const first = await http(server, 'PUT', url, admin.id);
    const date = (await prisma.patient.findUniqueOrThrow({ where: { id: A.patient.id } })).dischargeDate;
    const second = await http(server, 'PUT', url, admin.id);
    expect([first.status, second.status]).toEqual([STATUS.OK, STATUS.CONFLICT]);
    expect((await prisma.patient.findUniqueOrThrow({ where: { id: A.patient.id } })).dischargeDate).toEqual(date);
    await settle();
    const actions = (await prisma.auditLog.findMany({ where: { entityId: A.patient.id } })).map((row) => row.action).sort();
    expect(actions).toEqual(['DISCHARGE_PATIENT', 'DISCHARGE_PATIENT_FAILED']);
  });
});

describe('shifts', () => {
  it('never double-books a staff member, even with simultaneous requests', async () => {
    const admin = await makeUser(A.hospital.id, 'ADMIN');
    const staff = await makeStaff(A.hospital.id);
    const shift = { staffId: staff.id, type: 'DAY', startTime: '2027-01-01T08:00:00Z', endTime: '2027-01-01T16:00:00Z', department: 'ICU' };
    const create = () => http(server, 'POST', '/api/staff/shifts', admin.id, shift);
    const statuses = (await Promise.all([create(), create(), create()])).map((res) => res.status).sort();
    expect(statuses).toEqual([STATUS.CREATED, STATUS.CONFLICT, STATUS.CONFLICT]);
    const next = await http(server, 'POST', '/api/staff/shifts', admin.id, { ...shift, startTime: shift.endTime, endTime: '2027-01-01T20:00:00Z' });
    expect(next.status).toBe(STATUS.CREATED);
  });
});

describe('signing up with a taken email', () => {
  it('gets the same answer as a new one and creates nothing', async () => {
    const signup = async (email: string) => {
      const res = await fetch(`${server.url}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
        body: JSON.stringify({ email, password: 'Str0ng!passw0rd', name: 'New Person', department: 'ICU', shift: 'DAY', hospitalCode: A.hospital.code }),
      });
      return { status: res.status, body: await res.json() };
    };
    const fresh = await signup('fresh@example.com');
    const before = await prisma.user.count();
    const taken = await signup(A.nurse.email);
    expect(fresh.status).toBe(STATUS.CREATED);
    expect(taken).toEqual(fresh);
    expect(await prisma.user.count()).toBe(before);
  });
});
