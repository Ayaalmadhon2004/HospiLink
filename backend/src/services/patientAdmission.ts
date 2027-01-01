// backend/src/services/patientAdmission.ts
// Admit / update / discharge / delete transactions for patients (extracted from patient.controller).
import prisma from '../config/db';
import { BED_TX_OPTIONS, claimBed, lockBeds, releaseBed, type Tx } from './bedAssignment';
import type { AppointmentStatus, PatientStatus, Prisma } from '@prisma/client';
import type { ErrorCode } from '../utils/apiResponse';

const PATIENT_CODE_BASE = 2040;
const MAX_CODE_ATTEMPTS = 10;
// Serialises patient-code allocation between concurrent admits (transaction-scoped advisory lock, released on commit/rollback).
const PATIENT_CODE_LOCK_KEY = 4204001;

// Business-rule failure inside the admit transaction: safe to show to the client.
export class AdmitError extends Error {
  constructor(message: string, readonly status: number, readonly code: ErrorCode) {
    super(message);
  }
}

export const isPatientCodeConflict = (error: unknown): boolean => {
  const e = error as { code?: string; meta?: { target?: unknown } };
  return e?.code === 'P2002' && String(e.meta?.target ?? 'patientCode').includes('patientCode');
};

// Next free number: above both the row count and the highest existing PT-<n>,
// so deleted or seeded rows can't make the count-based guess collide.
export const nextPatientNumber = async (db: Pick<typeof prisma, 'patient' | '$queryRaw'> = prisma): Promise<number> => {
  const count = await db.patient.count();
  // Compared as numbers: as text 'PT-9999' sorts above 'PT-10000'. Prisma's aggregate cannot cast, hence raw SQL.
  const rows = await db.$queryRaw<{ highest: bigint | null }[]>`
    SELECT MAX(CAST(substring("patientCode" FROM 4) AS BIGINT)) AS highest
    FROM "Patient" WHERE "patientCode" ~ '^PT-[0-9]{1,15}$'`;
  return Math.max(PATIENT_CODE_BASE + count, Number(rows?.[0]?.highest ?? 0)) + 1;
};

export interface AdmitInput {
  name: string;
  age: string | number;
  gender: Prisma.PatientUncheckedCreateInput['gender'];
  department: string;
  diagnosis: string;
  bedId?: string | null;
  doctorId?: string | null;
}

export const admitPatientTx = async (input: AdmitInput, hospitalId: string) => {
  const { name, age, gender, department, diagnosis, bedId, doctorId } = input;

  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        // pg_advisory_xact_lock returns void, which only $executeRaw tolerates (found by the integration suite).
        // Under the lock a concurrent admit has already committed its row, so the number read here is really free.
        // (Without it, N simultaneous admits all read the same "next" number and N-1 of them collide.)
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${PATIENT_CODE_LOCK_KEY}::bigint)`;
        const patientCode = `PT-${await nextPatientNumber(tx)}`;
        let validBedId = null;

        if (doctorId) {
          const doctor = await tx.staff.findFirst({ where: { id: doctorId, hospitalId }, select: { id: true } });
          if (!doctor) throw new AdmitError('Doctor not found', 404, 'DOCTOR_NOT_FOUND');
        }

        if (bedId) {
          // Atomic: only a free AVAILABLE bed can be claimed (404 / 409 otherwise).
          await lockBeds(tx, hospitalId);
          await claimBed(tx, bedId, hospitalId);
          validBedId = bedId;
        }

        const patientData: Prisma.PatientUncheckedCreateInput = {
          patientCode,
          name,
          age: parseInt(String(age)),
          gender,
          department,
          diagnosis,
          status: 'OBSERVATION',
          hospitalId,
        };

        if (validBedId) patientData.bedId = validBedId;
        if (doctorId) patientData.doctorId = doctorId;

        return tx.patient.create({ data: patientData });
      }, BED_TX_OPTIONS);
    } catch (error) {
      // Concurrent admits can pick the same number; the unique index rejects one, so retry with the next.
      if (isPatientCodeConflict(error) && attempt < MAX_CODE_ATTEMPTS - 1) continue;
      throw error;
    }
  }
};

export interface PatientUpdateInput {
  fields: Omit<Prisma.PatientUncheckedUpdateInput, 'bedId'> & { doctorId?: string | null; status?: PatientStatus };
  requestedBedId?: string | null;
}

const applyPatientUpdate = async (
  tx: Tx,
  id: string,
  hospitalId: string,
  fields: PatientUpdateInput['fields'],
  existingBedId: string | null,
  targetBedId: string | null,
  dischargeDate: Date | null | undefined,
) => {
  const bedChanges = targetBedId !== existingBedId;
  if (bedChanges) {
    if (targetBedId) await claimBed(tx, targetBedId, hospitalId);
    if (existingBedId) await releaseBed(tx, existingBedId, hospitalId);
  }
  return tx.patient.update({
    where: { id },
    data: {
      ...fields,
      ...(bedChanges ? { bedId: targetBedId } : {}),
      ...(dischargeDate !== undefined && fields.dischargeDate === undefined ? { dischargeDate } : {}),
    },
    include: { bed: true },
  });
};

export type UpdatePatientOutcome =
  | { kind: 'not-found' }
  | { kind: 'doctor-not-found' }
  | { kind: 'discharged-with-bed' }
  | { kind: 'discharge-forbidden' }
  | { kind: 'ok'; patient: Awaited<ReturnType<typeof applyPatientUpdate>> };

export const updatePatientRecord = async (
  id: string,
  hospitalId: string,
  { fields, requestedBedId }: PatientUpdateInput,
  mayDischarge: boolean,
): Promise<UpdatePatientOutcome> =>
  prisma.$transaction(async (tx): Promise<UpdatePatientOutcome> => {
    await lockBeds(tx, hospitalId);
    const existing = await tx.patient.findFirst({ where: { id, hospitalId, deletedAt: null }, select: { id: true, bedId: true, status: true } });
    if (!existing) return { kind: 'not-found' };
    if (fields.doctorId && !(await tx.staff.findFirst({ where: { id: fields.doctorId, hospitalId }, select: { id: true } }))) {
      return { kind: 'doctor-not-found' };
    }

    // Bed rules (OCCUPIED <=> has a patient): a DISCHARGED patient holds no bed and cannot be given one.
    const wasDischarged = existing.status === 'DISCHARGED';
    const discharging = (fields.status ?? existing.status) === 'DISCHARGED';
    // Discharging and readmitting are doctor/admin decisions, whichever route asks for them.
    if (discharging !== wasDischarged && !mayDischarge) return { kind: 'discharge-forbidden' };
    if (discharging && requestedBedId) return { kind: 'discharged-with-bed' };
    // The bed the patient ends up in: discharge frees it, an explicit bedId (or null) replaces it, otherwise unchanged.
    const targetBedId = discharging ? null : requestedBedId === undefined ? existing.bedId : requestedBedId;
    // Discharge stamps the date; readmission clears it; otherwise it is left alone.
    let dischargeDate: Date | null | undefined;
    if (discharging && !wasDischarged) dischargeDate = new Date();
    else if (!discharging && wasDischarged) dischargeDate = null;

    const patient = await applyPatientUpdate(tx, id, hospitalId, fields, existing.bedId, targetBedId, dischargeDate);
    return { kind: 'ok', patient };
  }, BED_TX_OPTIONS);

// Appointments that have not happened yet cannot take place for a deleted patient (and would block the doctor's slot).
const UPCOMING_STATUSES: AppointmentStatus[] = ['SCHEDULED', 'CONFIRMED'];

/** Soft delete; returns false when the patient does not exist in the hospital. */
export const softDeletePatient = async (id: string, hospitalId: string): Promise<boolean> =>
  prisma.$transaction(async (tx) => {
    await lockBeds(tx, hospitalId);
    const patient = await tx.patient.findFirst({ where: { id, hospitalId, deletedAt: null }, select: { id: true, bedId: true } });
    if (!patient) return false;

    if (patient.bedId) await releaseBed(tx, patient.bedId, hospitalId);
    await tx.appointment.updateMany({
      where: { patientId: id, status: { in: UPCOMING_STATUSES }, scheduledAt: { gte: new Date() } },
      data: { status: 'CANCELLED' },
    });
    await tx.patient.update({ where: { id }, data: { deletedAt: new Date(), bedId: null } });
    return true;
  }, BED_TX_OPTIONS);

/** Returns null when the patient does not exist in the hospital. */
export const dischargePatientRecord = async (id: string, hospitalId: string) =>
  prisma.$transaction(async (tx) => {
    await lockBeds(tx, hospitalId);
    const patient = await tx.patient.findFirst({
      where: { id, hospitalId, deletedAt: null },
      select: { id: true, bedId: true, status: true },
    });
    if (!patient) return null;
    // A second discharge would rewrite the date of the real one.
    if (patient.status === 'DISCHARGED') return 'already-discharged' as const;

    if (patient.bedId) await releaseBed(tx, patient.bedId, hospitalId);
    return tx.patient.update({
      where: { id },
      data: { status: 'DISCHARGED', dischargeDate: new Date(), bedId: null },
    });
  }, BED_TX_OPTIONS);
