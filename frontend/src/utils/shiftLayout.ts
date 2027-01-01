import type { Shift } from '../types/staff';
import { toZonedInput } from './datetime';

export interface ShiftBlock {
  shift: Shift;
  /** Position on the 24h axis, in percent. */
  left: number;
  width: number;
  /** Row inside the department track, so overlapping shifts never cover each other. */
  lane: number;
}

const DAY_HOURS = 24;
const MIN_WIDTH_PCT = 8;

/** Hour of `day` (a calendar day in `timeZone`) at that instant, clamped to 0..24. */
const hourOfDay = (iso: string, day: string, timeZone: string): number => {
  const [date = '', time = ''] = toZonedInput(new Date(iso), timeZone).split('T');
  if (date < day) return 0;
  if (date > day) return DAY_HOURS;
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours + minutes / 60;
};

/**
 * Places one department's shifts on the axis of the hospital's local `day`. The part of a night shift that
 * belongs to the day before or after is cut off at 00:00 / 24:00.
 */
export const layoutShifts = (shifts: readonly Shift[], day: string, timeZone: string): ShiftBlock[] => {
  const laneEnds: number[] = [];
  return [...shifts]
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
    .map((shift) => {
      const startHour = hourOfDay(shift.startTime, day, timeZone);
      const endHour = hourOfDay(shift.endTime, day, timeZone);
      const free = laneEnds.findIndex((end) => end <= startHour);
      const lane = free === -1 ? laneEnds.length : free;
      laneEnds[lane] = endHour;
      const left = (startHour / DAY_HOURS) * 100;
      const width = Math.max(((endHour - startHour) / DAY_HOURS) * 100, MIN_WIDTH_PCT);
      return { shift, left, width: Math.min(width, 100 - left), lane };
    });
};
