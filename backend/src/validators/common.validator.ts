// backend/src/validators/common.validator.ts
import { z } from 'zod';

// All ids in prisma/schema.prisma use @default(uuid()).
export const idSchema = z.string().trim().min(1, 'id is required').uuid('id must be a valid UUID');
export const idParams = z.object({ id: idSchema });
export const reportIdParams = z.object({ reportId: idSchema });

export const nonEmpty = (label: string, max = 255) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

// Native Prisma enum, tolerant of case/spacing from older clients ('Day', 'on duty' -> DAY, ON_DUTY).
export const enumValue = <T extends Record<string, string>>(e: T, label: string) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toUpperCase().replace(/[\s-]+/g, '_') : v),
    z.nativeEnum(e, { message: `${label} must be one of: ${Object.values(e).join(', ')}` })
  );

// Accepts ISO strings / anything Date.parse understands (the UI sends ISO strings).
export const dateString = (label = 'date') =>
  z.string().min(1, `${label} is required`).refine((v) => !Number.isNaN(Date.parse(v)), `${label} must be a valid date`);

// Starts with a calendar date: accepts "2026-06-10" and "2026-06-10T08:00:00Z"; rejects "2026" and "June 10, 2026".
// https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B4%7D-%5Cd%7B2%7D-%5Cd%7B2%7D%28T%7C%24%29&flags=gm&testString=2026-06-10%0A2026-06-10T08%3A00%3A00Z%0A2026%0AJune%2010%2C%202026
const DAY_PREFIX = /^\d{4}-\d{2}-\d{2}(T|$)/;
const DATE_LENGTH = 'YYYY-MM-DD'.length;

const isCalendarDay = (v: string): boolean => {
  if (!DAY_PREFIX.test(v)) return false;
  const day = v.slice(0, DATE_LENGTH);
  const parsed = new Date(`${day}T00:00:00Z`);
  // "2026-02-31" parses as 3 March: the round trip catches it.
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(day);
};

// A day filter (`?date=`): the date part is the local day wanted.
export const dayString = (label = 'date') => z.string().refine(isCalendarDay, `${label} must be a date (YYYY-MM-DD)`);

const isNumericString = (v: unknown): v is string =>
  typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v));

// '' / null -> undefined, '12' -> 12, everything else untouched (and then validated).
const normaliseNumber = (v: unknown): unknown => {
  if (v === '' || v === null) return undefined;
  return isNumericString(v) ? Number(v) : v;
};

// Optional number that tolerates form values (see normaliseNumber).
export const looseNumber = (min: number, max: number, opts: { int?: boolean } = {}) => {
  const base = z.number().min(min).max(max);
  return z.preprocess(normaliseNumber, (opts.int ? base.int() : base).optional());
};

// Digits only. Accepts "20", rejects "-1", "2.5" and "abc".
export const digitsString = z.string().regex(/^\d+$/, 'must be a positive integer');

// Optional page/limit for list endpoints. They stay strings: `pageParams()` (utils/pagination) parses and clamps them.
export const pageQueryShape = { page: digitsString.optional(), limit: digitsString.optional() } as const;
