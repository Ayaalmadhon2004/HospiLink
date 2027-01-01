import { useCallback, useEffect, useRef } from 'react';

const ITEMS = '[role="menuitem"]:not([disabled])';

/** Where each arrow/Home/End key moves inside a menu of `count` items, from item `at`. */
const MOVES: Readonly<Record<string, (at: number, count: number) => number>> = {
  ArrowDown: (at, count) => (at + 1) % count,
  ArrowUp: (at, count) => (at <= 0 ? count - 1 : at - 1),
  Home: () => 0,
  End: (_at, count) => count - 1,
};

/**
 * Keyboard behaviour of a button menu: focus goes to the first item on open, arrows/Home/End move between items,
 * Escape and Tab close it and return to the button. Returns the ref for the `role="menu"` element.
 */
export const useMenuKeyboard = (trigger: React.RefObject<HTMLButtonElement | null>, close: () => void) => {
  const latestClose = useRef(close);
  useEffect(() => {
    latestClose.current = close;
  });

  return useCallback(
    (menu: HTMLElement | null) => {
      if (!menu) return undefined;
      const items = (): HTMLElement[] => [...menu.querySelectorAll<HTMLElement>(ITEMS)];
      items()[0]?.focus();
      const onKeyDown = (e: KeyboardEvent): void => {
        if (e.key === 'Escape' || e.key === 'Tab') {
          // Tab carries on from the button, so the focus order stays that of the page.
          if (e.key === 'Escape') e.preventDefault();
          trigger.current?.focus();
          latestClose.current();
          return;
        }
        const move = MOVES[e.key];
        const list = items();
        if (!move || !list.length) return;
        e.preventDefault();
        const at = document.activeElement instanceof HTMLElement ? list.indexOf(document.activeElement) : -1;
        list[move(at, list.length)]?.focus();
      };
      menu.addEventListener('keydown', onKeyDown);
      return () => menu.removeEventListener('keydown', onKeyDown);
    },
    [trigger],
  );
};
