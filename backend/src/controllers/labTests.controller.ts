import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../config/db';
import logger from '../config/logger';
import { hospitalIdOf } from '../utils/tenant';
import { pageParams, pageInfo } from '../utils/pagination';
import { ok, fail } from '../utils/apiResponse';
import { limitsOrdered, LIMIT_ORDER_MESSAGE } from '../validators/clinical.validator';

const duplicate = (error: unknown): boolean => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
const DUPLICATE_MESSAGE = 'A lab test with this name already exists';

// GET /api/lab-tests?active=true
export const listLabTests = async (req: Request, res: Response) => {
  try {
    const { active } = req.query as { active?: 'true' | 'false' };
    const where: Prisma.LabTestWhereInput = { hospitalId: hospitalIdOf(req), ...(active ? { active: active === 'true' } : {}) };
    const page = pageParams(req.query);
    const [rows, totalCount] = await Promise.all([
      prisma.labTest.findMany({ where, orderBy: [{ name: 'asc' }, { id: 'asc' }], skip: page.skip, take: page.take }),
      prisma.labTest.count({ where }),
    ]);
    return ok(res, rows, { count: rows.length, pagination: pageInfo(page, totalCount) });
  } catch (error: unknown) {
    logger.error({ err: error }, 'List lab tests error:');
    return fail(res, 500, 'INTERNAL_ERROR', 'Failed to load lab tests');
  }
};

// POST /api/lab-tests (ADMIN, DOCTOR)
export const createLabTest = async (req: Request, res: Response) => {
  try {
    const { name, code, unit, refLow, refHigh, criticalLow, criticalHigh } = req.body;
    const test = await prisma.labTest.create({
      data: { hospitalId: hospitalIdOf(req), name, code: code || null, unit: unit || null, refLow: refLow ?? null, refHigh: refHigh ?? null, criticalLow: criticalLow ?? null, criticalHigh: criticalHigh ?? null },
    });
    return ok(res, test, {}, 201);
  } catch (error: unknown) {
    if (duplicate(error)) return fail(res, 409, 'LAB_TEST_EXISTS', DUPLICATE_MESSAGE);
    logger.error({ err: error }, 'Create lab test error:');
    return fail(res, 500, 'INTERNAL_ERROR', 'Failed to create lab test');
  }
};

// PUT /api/lab-tests/:id (ADMIN, DOCTOR). Retire with { active: false }; results keep their own copy of the limits.
export const updateLabTest = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.labTest.findFirst({ where: { id, hospitalId: hospitalIdOf(req) } });
    if (!existing) return fail(res, 404, 'NOT_FOUND', 'Lab test not found');
    // The order rule applies to the row as it will be, not only to the fields sent.
    if (!limitsOrdered({ ...existing, ...req.body })) return fail(res, 400, 'LIMITS_ORDER', LIMIT_ORDER_MESSAGE);
    const test = await prisma.labTest.update({ where: { id }, data: req.body });
    return ok(res, test);
  } catch (error: unknown) {
    if (duplicate(error)) return fail(res, 409, 'LAB_TEST_EXISTS', DUPLICATE_MESSAGE);
    logger.error({ err: error }, 'Update lab test error:');
    return fail(res, 500, 'INTERNAL_ERROR', 'Failed to update lab test');
  }
};
