import { describe, it, expect } from 'vitest';
import { toLocalInput } from '../useAppointmentForm';

describe('toLocalInput', () => {
  it('round-trips through the datetime-local value without shifting the time', () => {
    const date = new Date('2026-03-10T14:30:00.000Z');
    expect(new Date(toLocalInput(date)).toISOString()).toBe(date.toISOString());
  });
});
