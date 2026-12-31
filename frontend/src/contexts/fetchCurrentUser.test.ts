import { describe, it, expect, vi, afterEach } from 'vitest';
import { apiGet } from '../services/api';
import { ApiError } from '../services/apiError';
import { fetchCurrentUser } from './fetchCurrentUser';

vi.mock('../services/api', () => ({ apiGet: vi.fn() }));

describe('fetchCurrentUser', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.mocked(apiGet).mockReset();
  });

  it('asks again after a server failure instead of reporting no session', async () => {
    vi.useFakeTimers();
    const user = { id: 'u1' };
    vi.mocked(apiGet).mockRejectedValueOnce(new ApiError('boot', { status: 503 })).mockResolvedValueOnce({ data: { user } });
    const result = fetchCurrentUser();
    await vi.runAllTimersAsync();
    await expect(result).resolves.toBe(user);
  });

  it('takes a 401 as the final answer', async () => {
    vi.mocked(apiGet).mockRejectedValue(new ApiError('no', { status: 401 }));
    await expect(fetchCurrentUser()).resolves.toBeNull();
    expect(apiGet).toHaveBeenCalledTimes(1);
  });
});
