import { DEPARTMENTS } from '../../constants/hospital';
import type { FieldConfig } from '../Form/types';
import type { Shift } from '../../types/staff';
import { toZonedInput, fromZonedInput } from '../../utils/datetime';
import type { StaffMember } from './staffMember';

export interface ShiftFormValues {
  staffId: string;
  type: string;
  start: string;
  end: string;
  department: string;
  notes?: string;
}

const SHIFT_TYPES = ['DAY', 'EVENING', 'NIGHT', 'ON_CALL'];

export const shiftFields = (staff: readonly StaffMember[], shift: Shift | null, zoneHint: string): FieldConfig<ShiftFormValues>[] => {
  const departments = [...new Set<string>([...DEPARTMENTS, ...staff.map((s) => s.department), ...(shift ? [shift.department] : [])])];
  const who: FieldConfig<ShiftFormValues>[] = shift
    ? [] // the API keeps a shift with its staff member: delete and add again to hand it over
    : [{
        name: 'staffId', label: 'forms.shift.staff', type: 'select', required: true, colSpan: 2,
        options: staff.filter((s) => s.isActive).map((s) => ({ value: s.id, label: `${s.name} (${s.role})` })),
      }];
  return [
    ...who,
    { name: 'type', label: 'forms.shift.type', type: 'select', required: true, colSpan: 1, options: SHIFT_TYPES.map((v) => ({ value: v, label: `staff.shifts.${v}` })) },
    { name: 'department', label: 'forms.shift.department', type: 'select', required: true, colSpan: 1, options: departments.map((d) => ({ value: d, label: (DEPARTMENTS as readonly string[]).includes(d) ? `departments.${d}` : d })) },
    { name: 'start', label: 'forms.shift.start', type: 'datetime-local', required: true, colSpan: 2, helperText: zoneHint },
    { name: 'end', label: 'forms.shift.end', type: 'datetime-local', required: true, colSpan: 2, helperText: 'forms.shift.endHint' },
    { name: 'notes', label: 'forms.shift.notes', type: 'textarea', rows: 2, colSpan: 2 },
  ];
};

export const shiftFormValues = (shift: Shift, timeZone: string): ShiftFormValues => ({
  staffId: shift.staffId,
  type: shift.type,
  start: toZonedInput(new Date(shift.startTime), timeZone),
  end: toZonedInput(new Date(shift.endTime), timeZone),
  department: shift.department,
  notes: shift.notes ?? '',
});

/** Instants to send. An untouched time is left out when editing, so a note change is never refused as a clash. */
export const shiftTimes = (values: ShiftFormValues, shift: Shift | null, timeZone: string) => {
  const before = shift ? shiftFormValues(shift, timeZone) : null;
  const startTime = before?.start === values.start ? undefined : fromZonedInput(values.start, timeZone);
  const endTime = before?.end === values.end ? undefined : fromZonedInput(values.end, timeZone);
  const start = startTime ?? shift?.startTime ?? '';
  const end = endTime ?? shift?.endTime ?? '';
  return { startTime, endTime, endsAfterStart: Date.parse(end) > Date.parse(start) };
};
