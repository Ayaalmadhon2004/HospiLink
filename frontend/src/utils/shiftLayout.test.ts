import { describe, it, expect } from 'vitest';
import { layoutShifts } from './shiftLayout';

const shift = (id: string, from: string, to: string) => ({
  id, staffId: id, type: 'DAY', department: 'ICU', startTime: from, endTime: to,
});

describe('layoutShifts', () => {
  it('draws a shift ending at midnight to the end of the day', () => {
    const [block] = layoutShifts([shift('a', '2026-01-01T16:00:00', '2026-01-02T00:00:00')]);
    expect(block.left).toBeCloseTo(66.67, 1);
    expect(block.width).toBeCloseTo(33.33, 1);
  });

  it('cuts an overnight shift at 24:00', () => {
    const [block] = layoutShifts([shift('a', '2026-01-01T22:00:00', '2026-01-02T06:00:00')]);
    expect(block.left + block.width).toBeCloseTo(100, 5);
  });

  it('gives overlapping shifts their own lane and reuses it afterwards', () => {
    const lanes = layoutShifts([
      shift('a', '2026-01-01T06:00:00', '2026-01-01T14:00:00'),
      shift('b', '2026-01-01T08:00:00', '2026-01-01T16:00:00'),
      shift('c', '2026-01-01T14:00:00', '2026-01-01T20:00:00'),
    ]).map((b) => b.lane);
    expect(lanes).toEqual([0, 1, 0]);
  });
});
