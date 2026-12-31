import { describe, it, expect } from 'vitest';
import { isPhysician } from './staffRoles';

describe('isPhysician', () => {
  it('keeps specialties and drops the other jobs', () => {
    expect(['Cardiologist', 'ER Physician', 'Surgeon', 'DOCTOR'].every(isPhysician)).toBe(true);
    expect(['Nurse', 'Paramedic', 'Technician', 'Admin'].some(isPhysician)).toBe(false);
  });
});
