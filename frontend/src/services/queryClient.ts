import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './apiError';

// Screens are not all polled or socket-fed, so cached data is re-read when a page is opened again after this.
const STALE_TIME_MS = 10_000;
const MAX_RETRIES = 2;
const HTTP_SERVER_ERROR = 500;

/** Only failures that can pass by themselves (network, 5xx) are retried: a 403 or 404 answers the same again. */
export const shouldRetry = (failureCount: number, error: unknown): boolean => {
  const status = error instanceof ApiError ? error.status : undefined;
  return failureCount < MAX_RETRIES && (status === undefined || status >= HTTP_SERVER_ERROR);
};

export const createQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: { staleTime: STALE_TIME_MS, refetchOnWindowFocus: false, retry: shouldRetry },
    },
  });
