// backend/src/services/bedAssignment.ts
//
// One rule keeps beds and patients consistent: a bed is OCCUPIED if and only if a patient is assigned to it
// (Patient.bedId). Every place that changes either side goes through these helpers, inside a transaction.
import type { Prisma } from '@prisma/client';
import type { ErrorCode } from '../utils/apiResponse';

export type Tx = Prisma.TransactionClient;

/** A business-rule failure that is safe to show to the client. */
export class BedRuleError extends Error {
  constructor(readonly status: 400 | 404 | 409, message: string, readonly code?: ErrorCode) {
    super(message);
  }
}

/**
 * For every transaction that takes `lockBeds`: changes of one hospital wait for each other, and with Prisma's defaults
 * (2s to start, 5s in total) ten people saving at once against a slow database got a 500 instead of a short wait.
 */
export const BED_TX_OPTIONS = { maxWait: 10_000, timeout: 15_000 } as const;

/**
 * Serialises every change to the bed <-> patient link of one hospital until the transaction ends. Read the patient
 * or bed you are about to change AFTER taking it, otherwise a concurrent move/discharge leaves a ghost OCCUPIED bed.
 */
export const lockBeds = async (tx: Tx, hospitalId: string): Promise<void> => {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`beds:${hospitalId}`}))`;
};

/**
 * Takes a bed for a patient: only an AVAILABLE bed with nobody in it can be claimed, atomically, so two concurrent
 * requests cannot both get it (the loser gets 409). Marks the bed OCCUPIED.
 */
export const claimBed = async (tx: Tx, bedId: string, hospitalId: string): Promise<void> => {
  const { count } = await tx.bed.updateMany({
    where: { id: bedId, hospitalId, status: 'AVAILABLE', patient: { is: null } },
    data: { status: 'OCCUPIED' },
  });
  if (count > 0) return;
  const exists = await tx.bed.findFirst({ where: { id: bedId, hospitalId }, select: { id: true } });
  throw exists ? new BedRuleError(409, 'Bed is not available', 'BED_NOT_AVAILABLE') : new BedRuleError(404, 'Bed not found', 'BED_NOT_FOUND');
};

/** Frees a bed whose patient left (moved or discharged). */
export const releaseBed = async (tx: Tx, bedId: string, hospitalId: string): Promise<void> => {
  await tx.bed.updateMany({ where: { id: bedId, hospitalId }, data: { status: 'AVAILABLE' } });
};
