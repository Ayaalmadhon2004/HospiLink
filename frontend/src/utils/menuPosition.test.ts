import { describe, it, expect } from 'vitest';
import { menuPosition } from './menuPosition';

const rect = (top: number, left: number): DOMRect => ({ top, bottom: top + 30, left, right: left + 30 }) as DOMRect;
const viewport = { width: 400, height: 800 };

describe('menuPosition', () => {
  it.each([
    ['near the top, LTR', rect(100, 300), false, { top: 134, maxHeight: 658, right: 70 }],
    ['near the bottom, LTR', rect(700, 300), false, { bottom: 104, maxHeight: 688, right: 70 }],
    ['near the top, RTL', rect(100, 20), true, { top: 134, maxHeight: 658, left: 20 }],
  ])('%s', (_name, trigger, rtl, expected) => {
    expect(menuPosition(trigger, viewport, rtl)).toEqual({ position: 'fixed', ...expected });
  });
});
