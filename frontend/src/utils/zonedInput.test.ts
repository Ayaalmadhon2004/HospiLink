import { afterEach, describe, it, expect } from 'vitest';
import { fromZonedInput, setActiveTimezone, toZonedInput } from './datetime';

describe('datetime-local in the display timezone', () => {
  afterEach(() => setActiveTimezone(undefined));

  it('shows and reads wall-clock time of the chosen zone', () => {
    setActiveTimezone('Asia/Gaza');
    expect(toZonedInput(new Date('2027-01-05T08:00:00.000Z'))).toBe('2027-01-05T10:00');
    expect(fromZonedInput('2027-01-05T10:00')).toBe('2027-01-05T08:00:00.000Z');
    setActiveTimezone('UTC');
    expect(fromZonedInput('2027-01-05T10:00')).toBe('2027-01-05T10:00:00.000Z');
  });
});
