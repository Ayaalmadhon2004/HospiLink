import { useCallback, useEffect, useRef } from 'react';

const FIELDS = 'input:not([type="hidden"]):not([type="file"]):not([disabled]), select:not([disabled]), textarea:not([disabled])';
const FOCUSABLE = `${FIELDS}, button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])`;

/** Open dialogs, newest last: only the top one answers Tab and Escape. */
const stack: HTMLElement[] = [];
/** Where focus was before it entered a dialog, for the case an `autoFocus` field took it first. */
let lastOutside: HTMLElement | null = null;
document.addEventListener('focusin', (e) => {
  if (e.target instanceof HTMLElement && !e.target.closest('[role="dialog"], [role="alertdialog"]')) lastOutside = e.target;
});

const focusable = (node: HTMLElement): HTMLElement[] =>
  [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.tabIndex !== -1 && !el.closest('[hidden], .sr-only, .hidden'));

const keepTabInside = (node: HTMLElement, e: KeyboardEvent): void => {
  const items = focusable(node);
  if (items.length === 0) return;
  const first = items[0]!;
  const last = items[items.length - 1]!;
  const outside = !node.contains(document.activeElement);
  if (e.shiftKey && (outside || document.activeElement === first)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (outside || document.activeElement === last)) {
    e.preventDefault();
    first.focus();
  }
};

/**
 * Keyboard behaviour of a modal dialog: moves focus in when it opens, keeps Tab inside, hands focus back to
 * the opener when it closes, and calls `onEscape` (leave it out when the dialog already listens for Escape).
 * Returns the ref for the dialog element.
 */
export const useDialogFocus = (onEscape?: () => void) => {
  const escape = useRef(onEscape);
  useEffect(() => {
    escape.current = onEscape;
  });

  return useCallback((node: HTMLElement | null) => {
    if (!node) return undefined;
    const active = document.activeElement;
    const opener = active instanceof HTMLElement && active !== document.body && !node.contains(active) ? active : lastOutside;
    stack.push(node);
    if (!node.contains(document.activeElement)) {
      (node.querySelector<HTMLElement>(FIELDS) ?? focusable(node)[0])?.focus();
    }
    const onKeyDown = (e: KeyboardEvent): void => {
      if (stack[stack.length - 1] !== node) return;
      if (e.key === 'Tab') keepTabInside(node, e);
      if (e.key === 'Escape' && !e.defaultPrevented && escape.current) {
        e.preventDefault();
        escape.current();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      stack.splice(stack.indexOf(node), 1);
      if (opener?.isConnected) opener.focus();
    };
  }, []);
};
