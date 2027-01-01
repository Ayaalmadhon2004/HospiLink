import type { CSSProperties } from 'react';

const GAP_PX = 4;
const EDGE_PX = 8;

/**
 * Fixed position for a menu hanging from `trigger`, aligned to its inline end. It opens towards the side with more
 * room and scrolls inside itself, so a scrolling table around the trigger can never clip it.
 */
export const menuPosition = (trigger: DOMRect, viewport: { width: number; height: number }, rtl: boolean): CSSProperties => {
  const below = viewport.height - trigger.bottom;
  const vertical: CSSProperties =
    below >= trigger.top
      ? { top: trigger.bottom + GAP_PX, maxHeight: below - GAP_PX - EDGE_PX }
      : { bottom: viewport.height - trigger.top + GAP_PX, maxHeight: trigger.top - GAP_PX - EDGE_PX };
  const horizontal: CSSProperties = rtl ? { left: trigger.left } : { right: viewport.width - trigger.right };
  return { position: 'fixed', ...vertical, ...horizontal };
};
