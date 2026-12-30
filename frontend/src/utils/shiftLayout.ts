import type { Shift } from '../types/staff';

export interface ShiftBlock {
  shift: Shift;
  /** Position on the 24h axis, in percent. */
  left: number;
  width: number;
  /** Row inside the department track, so overlapping shifts never cover each other. */
  lane: number;
}

const HOUR_MS = 3_600_000;
const MIN_WIDTH_PCT = 8;

/** Places one department's shifts on the day axis. A shift that runs past midnight is cut at 24:00. */
export const layoutShifts = (shifts: readonly Shift[]): ShiftBlock[] => {
  const laneEnds: number[] = [];
  return [...shifts]
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
    .map((shift) => {
      const start = new Date(shift.startTime);
      const startHour = start.getHours() + start.getMinutes() / 60;
      const hours = (Date.parse(shift.endTime) - start.getTime()) / HOUR_MS;
      const endHour = Math.min(24, startHour + hours);
      const free = laneEnds.findIndex((end) => end <= startHour);
      const lane = free === -1 ? laneEnds.length : free;
      laneEnds[lane] = endHour;
      const left = (startHour / 24) * 100;
      const width = Math.max(((endHour - startHour) / 24) * 100, MIN_WIDTH_PCT);
      return { shift, left, width: Math.min(width, 100 - left), lane };
    });
};
