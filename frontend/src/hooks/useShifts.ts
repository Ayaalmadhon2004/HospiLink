import { useQuery } from '@tanstack/react-query';
import { getShifts } from '../services/staffService';
import { extractList } from '../types/api';
import type { Shift } from '../types/staff';

/** Lives under ['staff'], so whatever refreshes the directory refreshes the rota too. */
export const shiftsKey = (day: string, department: string): string[] => ['staff', 'shifts', day, department];

/** Shifts that touch the hospital's local `day` (a night shift shows on both days it covers). */
export const useShifts = (day: string, department = '') =>
  useQuery({
    queryKey: shiftsKey(day, department),
    queryFn: async () => extractList<Shift>(await getShifts({ date: day, department: department || undefined })),
    staleTime: 60_000,
  });

/** The shift each staff member is on at `now`, by staff id. */
export const shiftsInProgress = (shifts: readonly Shift[], now: number): Map<string, Shift> =>
  new Map(shifts.filter((s) => Date.parse(s.startTime) <= now && now < Date.parse(s.endTime)).map((s) => [s.staffId, s]));
