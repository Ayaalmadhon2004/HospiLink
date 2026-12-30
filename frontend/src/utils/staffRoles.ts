// `Staff.role` is free text (a specialty or a job title), so physicians are told apart from the other jobs.
const NON_PHYSICIAN_ROLES = /nurse|paramedic|technician|admin|driver|dispatcher|pharmacist|reception/i;

export const isPhysician = (role: string | null | undefined): boolean => !NON_PHYSICIAN_ROLES.test(role ?? '');
