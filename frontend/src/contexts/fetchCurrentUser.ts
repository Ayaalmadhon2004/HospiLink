import { apiGet } from '../services/api';
import { shouldRetry } from '../services/queryClient';
import type { AuthUser } from './authContext';

const RETRY_DELAY_MS = 1500;

/**
 * Who the session cookie belongs to, or null when there is no session. A server that is restarting or a dropped
 * connection is tried again, so it does not send a signed-in user to the login page.
 */
export const fetchCurrentUser = async (attempt = 0): Promise<AuthUser | null> => {
  try {
    const res = await apiGet<{ user?: AuthUser; data?: { user?: AuthUser } }>('/auth/me');
    return res.data?.user || res.user || null;
  } catch (error: unknown) {
    if (!shouldRetry(attempt, error)) return null;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * (attempt + 1)));
    return fetchCurrentUser(attempt + 1);
  }
};
