export type Role = 'ADMIN' | 'DOCTOR' | 'NURSE' | 'DISPATCHER';

/** UI actions gated by role. Mirrors the `authorize(...)` calls of the matching backend routes. */
export type Permission = 'incidents:report' | 'incidents:manage' | 'staff:manage' | 'dispatch:operate' | 'dispatch:delete-unit' | 'wards:manage' | 'beds:manage' | 'beds:delete'
  | 'vitals:thresholds' | 'clinical:read' | 'notes:write' | 'rx:write' | 'labs:order' | 'labs:result' | 'medications:manage' | 'labs:catalog'
  | 'shifts:manage' | 'shifts:delete' | 'patients:discharge' | 'pharmacy:read' | 'pharmacy:manage' | 'pharmacy:dispense' | 'billing:manage' | 'export:clinical' | 'export:billing';

const PERMISSION_ROLES: Readonly<Record<Permission, readonly Role[]>> = {
  'incidents:report': ['ADMIN', 'DOCTOR', 'NURSE'],
  'incidents:manage': ['ADMIN', 'DOCTOR'], // edit, resolve, progress, delete
  'staff:manage': ['ADMIN'],
  'shifts:manage': ['ADMIN', 'DOCTOR'], // add and edit
  'shifts:delete': ['ADMIN'],
  'patients:discharge': ['ADMIN', 'DOCTOR'],
  'dispatch:operate': ['ADMIN', 'DISPATCHER'], // includes adding and editing units
  'dispatch:delete-unit': ['ADMIN'],
  'wards:manage': ['ADMIN'],
  'beds:manage': ['ADMIN', 'DOCTOR'], // add and edit
  'beds:delete': ['ADMIN'],
  'vitals:thresholds': ['ADMIN', 'DOCTOR'], // override / reset alert limits; nurses read
  'clinical:read': ['ADMIN', 'DOCTOR', 'NURSE'],
  // Nurses write nursing notes only; the note form narrows the type list for them.
  'notes:write': ['DOCTOR', 'NURSE'],
  'rx:write': ['DOCTOR'],
  'labs:order': ['DOCTOR'],
  'labs:result': ['DOCTOR', 'NURSE'],
  'medications:manage': ['ADMIN', 'DOCTOR'],
  'labs:catalog': ['ADMIN', 'DOCTOR'],
  'pharmacy:read': ['ADMIN', 'DOCTOR', 'NURSE'],
  'pharmacy:manage': ['ADMIN'], // receive / adjust stock
  'pharmacy:dispense': ['ADMIN', 'DOCTOR', 'NURSE'],
  'billing:manage': ['ADMIN'],
  'export:clinical': ['ADMIN', 'DOCTOR'], // patients, appointments, vitals
  'export:billing': ['ADMIN'],
};

/** Routes that only some roles may open. A route that is not listed is open to every signed-in user. */
export const ROUTE_ROLES: Readonly<Record<string, readonly Role[]>> = {
  '/patients': ['ADMIN', 'DOCTOR', 'NURSE'],
  '/staff': ['ADMIN', 'DOCTOR', 'NURSE'],
  '/appointments': ['ADMIN', 'DOCTOR', 'NURSE'],
  '/vitals': ['ADMIN', 'DOCTOR', 'NURSE'],
  '/dispatch': ['ADMIN', 'DISPATCHER'],
  '/audit-logs': ['ADMIN'],
  '/users': ['ADMIN'],
  '/pharmacy': ['ADMIN', 'DOCTOR', 'NURSE'],
  '/pharmacy/movements': ['ADMIN'],
  '/billing': ['ADMIN'],
};

export const hasPermission = (role: string | undefined, permission: Permission): boolean =>
  !!role && (PERMISSION_ROLES[permission] as readonly string[]).includes(role);

export const canAccessRoute = (role: string | undefined, path: string): boolean => {
  const allowed: readonly string[] | undefined = ROUTE_ROLES[path];
  return !allowed || (!!role && allowed.includes(role));
};
