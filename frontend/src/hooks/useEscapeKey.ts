import { useEffect } from 'react';

/** Calls `onEscape` for Escape pressed anywhere, so a dialog closes even before focus moved into it. */
export const useEscapeKey = (onEscape: () => void) => {
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onEscape();
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [onEscape]);
};
