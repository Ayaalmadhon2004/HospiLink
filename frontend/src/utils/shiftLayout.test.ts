import { describe, it, expect } from 'vitest';
import { layoutShifts } from './shiftLayout';

const shift = (id: string, from: string, to: string) => ({
  id, staffId: id, type: 'DAY', department: 'ICU', startTime: from, endTime: to,
});

describe('layoutShifts', () => {
  it('draws a shift ending at midnight to the end of the day', () => {
    const [block] = layoutShifts([shift('a', '2026-01-01T16:00:00Z', '2026-01-02T00:00:00Z')], '2026-01-01', 'UTC');
    expect(block.left).toBeCloseTo(66.67, 1);
    expect(block.width).toBeCloseTo(33.33, 1);
  });

  it('cuts an overnight shift at 24:00', () => {
    const [block] = layoutShifts([shift('a', '2026-01-01T22:00:00Z', '2026-01-02T06:00:00Z')], '2026-01-01', 'UTC');
    expect(block.left + block.width).toBeCloseTo(100, 5);
  });

  it('gives overlapping shifts their own lane and reuses it afterwards', () => {
    const lanes = layoutShifts([
      shift('a', '2026-01-01T06:00:00Z', '2026-01-01T14:00:00Z'),
      shift('b', '2026-01-01T08:00:00Z', '2026-01-01T16:00:00Z'),
      shift('c', '2026-01-01T14:00:00Z', '2026-01-01T20:00:00Z'),
    ], '2026-01-01', 'UTC').map((b) => b.lane);
    expect(lanes).toEqual([0, 1, 0]);
  });

  it('places shifts by the hospital clock, not the browser or UTC', () => {
    // 06:00-14:00 in Gaza (UTC+2 in January).
    const [block] = layoutShifts([shift('a', '2026-01-01T04:00:00Z', '2026-01-01T12:00:00Z')], '2026-01-01', 'Asia/Gaza');
    expect(block.left).toBeCloseTo(25, 5);
    expect(block.width).toBeCloseTo(33.33, 1);
  });

  it('shows the morning part of a night shift that started the day before', () => {
    const night = shift('a', '2025-12-31T22:00:00Z', '2026-01-01T06:00:00Z');
    const [block] = layoutShifts([night], '2026-01-01', 'UTC');
    expect(block.left).toBe(0);
    expect(block.width).toBeCloseTo(25, 5);
  });
});
