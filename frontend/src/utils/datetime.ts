// Shared date/time formatting: honours the user's timezone setting and the active UI language.
import i18n from '../i18n';

export const DEFAULT_TIMEZONE = 'UTC';

let currentTimezone: string = DEFAULT_TIMEZONE;

export const isValidTimezone = (tz: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

/** Called by SettingsProvider when the user's timezone setting changes. */
export const setActiveTimezone = (tz: string | null | undefined): void => {
  currentTimezone = tz && isValidTimezone(tz) ? tz : DEFAULT_TIMEZONE;
};

export const getActiveTimezone = (): string => currentTimezone;

/** IANA zones offered in the settings select (UTC always first). */
export const getTimezoneOptions = (): string[] => {
  const zones = ((): string[] => {
    try {
      return (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
    } catch {
      return [];
    }
  })();
  return ['UTC', ...zones.filter((z) => z !== 'UTC')];
};

type DateInput = string | number | Date | null | undefined;

const format = (value: DateInput, options: Intl.DateTimeFormatOptions, fallback: string): string => {
  if (value === null || value === undefined || value === '') return fallback;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(i18n.language || 'en', { timeZone: currentTimezone, ...options }).format(date);
};

export const formatDate = (
  value: DateInput,
  options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'numeric', day: 'numeric' },
  fallback = '',
): string => format(value, options, fallback);

export const formatTime = (
  value: DateInput,
  options: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' },
  fallback = '',
): string => format(value, options, fallback);

export const formatDateTime = (
  value: DateInput,
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
  },
  fallback = '',
): string => format(value, options, fallback);

// ── <input type="datetime-local"> in the same timezone the screens show ──

/** How far the active timezone is ahead of UTC at that instant, in milliseconds. */
const zoneOffset = (instant: number, timeZone: string): number => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(instant));
  const get = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) - Math.floor(instant / 1000) * 1000;
};

/** "YYYY-MM-DDTHH:mm" wall-clock value of an instant (in the user's zone unless another is given). */
export const toZonedInput = (date: Date, timeZone: string = currentTimezone): string =>
  new Date(date.getTime() + zoneOffset(date.getTime(), timeZone)).toISOString().slice(0, 16);

/** The instant a "YYYY-MM-DDTHH:mm" wall-clock value stands for, as an ISO string. */
export const fromZonedInput = (value: string, timeZone: string = currentTimezone): string => {
  const wall = Date.parse(`${value}:00Z`);
  // The offset is looked up twice so a value next to a daylight-saving change lands on the right side.
  return new Date(wall - zoneOffset(wall - zoneOffset(wall, timeZone), timeZone)).toISOString();
};
