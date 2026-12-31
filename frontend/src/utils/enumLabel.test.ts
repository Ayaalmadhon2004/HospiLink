import { describe, it, expect } from 'vitest';
import i18n from '../i18n';
import { enumLabel } from './enumLabel';

describe('audit action labels', () => {
  it('names the outcome of a request that did not succeed', () => {
    expect(enumLabel(i18n.t, 'auditAction', 'ADMIT_PATIENT_FAILED')).toBe(`${enumLabel(i18n.t, 'auditAction', 'ADMIT_PATIENT')} (failed)`);
    expect(enumLabel(i18n.t, 'auditAction', 'ADMIT_PATIENT_UNCONFIRMED')).toContain('(unconfirmed)');
    expect(enumLabel(i18n.t, 'auditAction', 'LOGIN_FAILED')).toBe('Failed sign-in');
  });
});
