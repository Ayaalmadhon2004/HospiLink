import { describe, it, expect } from 'vitest';
import { ApiError } from '../apiError';
import { shouldRetry } from '../queryClient';

describe('shouldRetry', () => {
  it.each([400, 401, 403, 404, 409, 429])('does not repeat a %i', (status) => {
    expect(shouldRetry(0, new ApiError('no', { status }))).toBe(false);
  });

  it('retries a server or network failure twice', () => {
    for (const error of [new ApiError('boom', { status: 503 }), new ApiError('offline'), new Error('offline')]) {
      expect(shouldRetry(0, error)).toBe(true);
      expect(shouldRetry(1, error)).toBe(true);
      expect(shouldRetry(2, error)).toBe(false);
    }
  });
});
