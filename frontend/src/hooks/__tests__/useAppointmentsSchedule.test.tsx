import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import '../../i18n';
import { apiGet } from '../../services/api';
import { useAppointmentsSchedule } from '../useAppointmentsSchedule';

vi.mock('../../services/api', () => ({ apiGet: vi.fn() }));
// The real hook returns a fresh object on every render.
vi.mock('../useAppointmentsSocket', () => ({
  useAppointmentsSocket: () => ({ latestUpdate: null, isConnected: false }),
}));

describe('useAppointmentsSchedule', () => {
  it('a failed load stays failed instead of refetching forever', async () => {
    vi.mocked(apiGet).mockRejectedValue(new Error('down'));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useAppointmentsSchedule(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    await new Promise((r) => setTimeout(r, 100));
    expect(result.current.isError).toBe(true);
    expect(apiGet).toHaveBeenCalledTimes(2); // today + upcoming, once
  });
});
