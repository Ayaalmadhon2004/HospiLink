import { DEPARTMENTS } from '../constants/hospital';
import type { FieldConfig } from '../components/Form/types';
import { ROLES } from '../types/user';
import type { Role } from './permissions';

export interface InviteUserFormValues {
  name: string;
  email: string;
  password: string;
  role: Role;
  department: string;
  shift: string;
}

const SHIFTS = ['DAY', 'EVENING', 'NIGHT', 'ON_CALL'] as const;

export const inviteUserFields: FieldConfig<InviteUserFormValues>[] = [
  { name: 'name', label: 'users.invite.name', type: 'text', required: true, colSpan: 2, autoComplete: 'off' },
  { name: 'email', label: 'users.invite.email', type: 'email', required: true, colSpan: 2, autoComplete: 'off' },
  // new-password keeps the browser from filling in the admin's own saved password.
  { name: 'password', label: 'users.invite.password', type: 'password', required: true, colSpan: 2, autoComplete: 'new-password', helperText: 'users.invite.passwordHelp' },
  { name: 'role', label: 'users.invite.role', type: 'select', required: true, colSpan: 2, options: ROLES.map((r) => ({ value: r, label: `users.roles.${r}` })) },
  // ICU is offered at sign-up but is not in DEPARTMENTS.
  { name: 'department', label: 'users.invite.department', type: 'select', required: true, colSpan: 2, options: ['ICU', ...DEPARTMENTS].map((d) => ({ value: d, label: `departments.${d}` })) },
  { name: 'shift', label: 'users.invite.shift', type: 'select', required: true, colSpan: 2, options: SHIFTS.map((s) => ({ value: s, label: `users.invite.shifts.${s}` })) },
];
