// backend/src/validators/clinical.validator.ts
// hospitalId / authorId / author names / flags are server-controlled and never accepted.
import { z } from 'zod';
import { idSchema, nonEmpty, enumValue, looseNumber, digitsString } from './common.validator';
import { NoteType, PrescriptionStatus, LabPriority, LabOrderStatus } from '@prisma/client';

const text = (label: string, max: number) => nonEmpty(label, max);
const optText = (max: number) => z.string().trim().max(max).nullable().optional();
const trueFalse = z.enum(['true', 'false']);
const page = { page: digitsString.optional(), limit: digitsString.optional() };

// ---- notes ----
export const noteListQuery = z.object({ patientId: idSchema, type: enumValue(NoteType, 'type').optional(), ...page });
export const createNoteSchema = z.object({ patientId: idSchema, type: enumValue(NoteType, 'type'), content: text('content', 10000) });
export const amendNoteSchema = z.object({ content: text('content', 10000) });

// ---- medications ----
export const medicationListQuery = z.object({ active: trueFalse.optional(), q: z.string().trim().max(100).optional(), ...page });
export const createMedicationSchema = z.object({
  name: text('name', 150),
  genericName: optText(150),
  form: text('form', 50),
  strength: text('strength', 50),
  reorderLevel: looseNumber(0, 1_000_000, { int: true }),
  unitPriceMinor: looseNumber(0, 1_000_000_000, { int: true }),
});
export const updateMedicationSchema = z.object({
  name: text('name', 150).optional(),
  genericName: optText(150),
  form: text('form', 50).optional(),
  strength: text('strength', 50).optional(),
  active: z.boolean().optional(),
  reorderLevel: looseNumber(0, 1_000_000, { int: true }),
  unitPriceMinor: looseNumber(0, 1_000_000_000, { int: true }),
});

// ---- prescriptions ----
export const prescriptionListQuery = z.object({ patientId: idSchema, status: enumValue(PrescriptionStatus, 'status').optional(), ...page });
export const prescriptionItemSchema = z.object({
  medicationId: idSchema,
  dose: text('dose', 100),
  frequency: text('frequency', 100),
  route: optText(50),
  durationDays: looseNumber(1, 3650, { int: true }),
  instructions: optText(500),
});
export const createPrescriptionSchema = z.object({
  patientId: idSchema,
  notes: optText(2000),
  items: z.array(prescriptionItemSchema).min(1, 'at least one item is required').max(20),
});
export const closePrescriptionSchema = z.object({ status: z.enum(['COMPLETED', 'CANCELLED']) });

// ---- lab orders ----
export const labListQuery = z.object({
  patientId: idSchema,
  status: enumValue(LabOrderStatus, 'status').optional(),
  ...page,
});
export const createLabOrderSchema = z.object({
  patientId: idSchema,
  testName: text('testName', 150),
  testCode: optText(50),
  priority: enumValue(LabPriority, 'priority').optional(),
  notes: optText(1000),
});
const limit = looseNumber(-1e9, 1e9);

type Limits = { criticalLow?: number | null; refLow?: number | null; refHigh?: number | null; criticalHigh?: number | null };
// A swapped pair would silently turn an abnormal value into a normal one.
export const limitsOrdered = (r: Limits): boolean => {
  const limits = [r.criticalLow, r.refLow, r.refHigh, r.criticalHigh].filter((x): x is number => typeof x === 'number');
  return limits.every((x, i) => i === 0 || limits[i - 1] <= x);
};
export const LIMIT_ORDER_MESSAGE = 'limits must be ordered: criticalLow <= refLow <= refHigh <= criticalHigh';
export const labResultItemSchema = z
  .object({
    analyte: text('analyte', 100),
    value: limit,
    textValue: optText(500),
    unit: optText(30),
    refLow: limit,
    refHigh: limit,
    criticalLow: limit,
    criticalHigh: limit,
  })
  .refine((r) => r.value !== undefined || !!r.textValue, { message: 'a result needs a value or a textValue', path: ['value'] })
  .refine(limitsOrdered, { message: LIMIT_ORDER_MESSAGE, path: ['refLow'] });
export const submitResultsSchema = z.object({ results: z.array(labResultItemSchema).min(1).max(50) });

// ---- lab test catalogue ----
// null clears a limit on update; a missing key leaves it unchanged. z.null() must come FIRST: looseNumber maps null
// to "not provided", which would swallow it and silently keep the old limit.
const clearable = z.union([z.null(), limit]).optional();
const labTestShape = {
  code: optText(50),
  unit: optText(30),
  refLow: clearable,
  refHigh: clearable,
  criticalLow: clearable,
  criticalHigh: clearable,
};
export const labTestListQuery = z.object({ active: trueFalse.optional(), ...page });
export const createLabTestSchema = z.object({ name: text('name', 150), ...labTestShape }).refine(limitsOrdered, { message: LIMIT_ORDER_MESSAGE, path: ['refLow'] });
export const updateLabTestSchema = z.object({ name: text('name', 150).optional(), active: z.boolean().optional(), ...labTestShape });
