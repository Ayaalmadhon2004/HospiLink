import { useEffect } from 'react';

/** Names the browser tab after the screen, for screens outside the layout that sets it itself. */
export const useDocumentTitle = (title: string | undefined): void => {
  useEffect(() => {
    if (title) document.title = `${title} | HospiLink`;
  }, [title]);
};
