// Sign-ins belong in the audit trail, the failed ones too: they are how password guessing against an account shows.
import prisma from '../config/db';
import logger from '../config/logger';

export const recordAuthEvent = async (action: 'LOGIN' | 'LOGIN_FAILED', user: { id: string; hospitalId: string }): Promise<void> => {
  try {
    await prisma.auditLog.create({
      data: { action, userId: user.id, hospitalId: user.hospitalId, entityId: user.id, details: `User ${user.id} ${action}` },
    });
  } catch (error) {
    logger.error({ err: error }, 'Audit log failed:');
  }
};
