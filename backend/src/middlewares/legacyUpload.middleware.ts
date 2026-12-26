import type { NextFunction, Request, Response } from 'express';
import prisma from '../config/db';
import logger from '../config/logger';
import { hospitalIdOf } from '../utils/tenant';
import { fail } from '../utils/apiResponse';

/**
 * Files uploaded before reports moved into the database live on disk under /uploads. Serve one only when a report
 * of a patient in the caller's hospital points at it. Mount after `protect`, in front of express.static.
 */
export const ownsLegacyUpload = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const report = await prisma.report.findFirst({
      where: { fileUrl: `/uploads${decodeURIComponent(req.path)}`, patient: { hospitalId: hospitalIdOf(req), deletedAt: null } },
      select: { id: true },
    });
    if (report) next();
    else fail(res, 404, 'NOT_FOUND', 'File not found');
  } catch (err) {
    logger.error({ err }, 'Legacy upload lookup failed');
    fail(res, 500, 'INTERNAL_ERROR', 'Failed to fetch file');
  }
};
