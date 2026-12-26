import type { Prisma } from '@prisma/client';
import prisma from '../config/db';

export class ShiftRuleError extends Error {
  constructor(
    readonly status: number,
    readonly code: 'SHIFT_OVERLAP' | 'VALIDATION_ERROR',
    message: string,
  ) {
    super(message);
  }
}

interface ShiftTimes {
  staffId: string;
  startTime: Date;
  endTime: Date;
  /** The shift being edited, which does not clash with itself. */
  exceptId?: string;
}

/** Runs `write` only when the staff member is free; the per-person lock closes the check-then-write race. */
export const withFreeSlot = <T>(times: ShiftTimes, write: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> => {
  const { staffId, startTime, endTime, exceptId } = times;
  if (endTime <= startTime) {
    return Promise.reject(new ShiftRuleError(400, 'VALIDATION_ERROR', 'endTime must be after startTime'));
  }
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${staffId}))`;
    const clash = await tx.shift.findFirst({
      where: { staffId, startTime: { lt: endTime }, endTime: { gt: startTime }, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    });
    if (clash) throw new ShiftRuleError(409, 'SHIFT_OVERLAP', 'This staff member already has a shift at that time');
    return write(tx);
  });
};
