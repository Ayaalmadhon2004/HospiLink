import { Request, Response, NextFunction } from 'express';
import prisma from '../config/db';
import logger from '../config/logger';

// The row is written when the response is known, so a refused or failed request never reads as a change that happened.
/** Writes one audit row; false when the database refused it (logged, never thrown). */
export const writeAuditRow = async (req: Request, action: string, entityId: string): Promise<boolean> => {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        userId: req.user?.id,
        hospitalId: req.user?.hospitalId,
        entityId,
        details: `User ${req.user?.id} performed ${action} on ${req.originalUrl}`,
      },
    });
    return true;
  } catch (error) {
    logger.error({ err: error }, 'Audit log failed:');
    return false;
  }
};

/** The action name for how the response ended. */
export const auditOutcome = (action: string, res: Response): string => {
  if (!res.writableFinished) return `${action}_UNCONFIRMED`;
  return res.statusCode >= 400 ? `${action}_FAILED` : action;
};

export const logActivity = (action: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.user?.id) {
      // Read now: handlers may rewrite the request.
      // The record named in the URL wins: a body is client-chosen (and unvalidated on body-less routes).
      const entityId = String(req.params.id || req.body?.patientId || 'N/A');
      const settle = () => {
        void writeAuditRow(req, auditOutcome(action, res), entityId);
      };
      // A client that already hung up fired 'close' before we could listen; the action below still runs.
      if (res.closed) settle();
      else res.once('close', settle);
    }
    next();
  };
};
