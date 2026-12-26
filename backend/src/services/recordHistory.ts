import prisma from '../config/db';

interface Actor {
  id?: string;
  hospitalId: string;
}

/**
 * Keeps what a clinical record said before it is overwritten or deleted. Put it in the same transaction as the
 * change, so the two happen together or not at all. Readable by ADMINs through the audit log.
 */
export const keepPrevious = (action: string, actor: Actor, record: { id: string }) =>
  prisma.auditLog.create({
    data: { action, userId: actor.id, hospitalId: actor.hospitalId, entityId: record.id, details: JSON.stringify(record) },
  });
