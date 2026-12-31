import { Request, Response, NextFunction } from 'express';
import prisma from '../config/db';
import logger from '../config/logger';

// The row is written when the response is known, so a refused or failed request never reads as a change that happened.
const record = async (req: Request, action: string, entityId: string): Promise<void> => {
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
  } catch (error) {
    logger.error({ err: error }, 'Audit log failed:');
  }
};

export const logActivity = (action: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.user?.id) {
      // Read now: handlers may rewrite the request.
      // The record named in the URL wins: a body is client-chosen (and unvalidated on body-less routes).
      const entityId = String(req.params.id || req.body?.patientId || 'N/A');
      const settle = () => {
        let outcome = action;
        if (!res.writableFinished) outcome = `${action}_UNCONFIRMED`;
        else if (res.statusCode >= 400) outcome = `${action}_FAILED`;
        void record(req, outcome, entityId);
      };
      // A client that already hung up fired 'close' before we could listen; the action below still runs.
      if (res.closed) settle();
      else res.once('close', settle);
    }
    next();
  };
};
