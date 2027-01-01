import { Request, Response, NextFunction } from 'express';
import { auditOutcome, writeAuditRow } from './audit.middleware';

// Reading a patient's record is audited, but screens refetch on every socket event, tab switch and poll.
// One row per person, record type, patient and outcome within the window keeps the trail readable.
export const READ_WINDOW_MS = 15 * 60 * 1000;
const MAX_REMEMBERED = 5000;

// Per process: after a restart (or on a second instance) a read is simply recorded again.
const remembered = new Map<string, number>();

const isRepeat = (key: string, now: number): boolean => {
  const last = remembered.get(key);
  if (last !== undefined && now - last < READ_WINDOW_MS) return true;
  remembered.delete(key);
  remembered.set(key, now);
  // Oldest first in insertion order; forgetting early only means one extra audit row.
  if (remembered.size > MAX_REMEMBERED) remembered.delete(remembered.keys().next().value as string);
  return false;
};

/**
 * Like logActivity, for GET routes of patient data. The patient is `?patientId=`; a handler addressing a single
 * record sets `res.locals.auditEntityId` to the patient it belongs to.
 */
export const logRead = (action: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const userId = req.user?.id;
    if (userId) {
      const asked = typeof req.query.patientId === 'string' ? req.query.patientId : undefined;
      const recordRead = async () => {
        const entityId = String(res.locals.auditEntityId ?? asked ?? req.params.id ?? 'N/A');
        const outcome = auditOutcome(action, res);
        const key = [userId, outcome, entityId].join('|');
        if (isRepeat(key, Date.now())) return;
        // A row that was not stored must not silence the next read.
        if (!(await writeAuditRow(req, outcome, entityId))) remembered.delete(key);
      };
      const settle = () => void recordRead();
      // A client that already hung up fired 'close' before we could listen; the read below still runs.
      if (res.closed) settle();
      else res.once('close', settle);
    }
    next();
  };
};
