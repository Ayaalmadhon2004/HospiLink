import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import '../../i18n';
import { useInvoice } from '../useInvoice';

vi.mock('../../services/billingService', () => ({
  billingKeys: { list: ['list'], one: (id: string) => ['one', id] },
  getInvoice: vi.fn().mockResolvedValue({ id: 'i1' }),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe('useInvoice.run', () => {
  it('ignores a second change while the first is in flight and never rejects', async () => {
    const { result } = renderHook(() => useInvoice('i1'), { wrapper });
    const action = vi.fn().mockResolvedValue(undefined);
    let results: boolean[] = [];
    await act(async () => {
      results = await Promise.all([result.current.run(action), result.current.run(action)]);
    });
    expect(action).toHaveBeenCalledTimes(1);
    expect(results).toEqual([true, false]);

    let refused = true;
    await act(async () => {
      refused = await result.current.run(() => Promise.reject(new Error('no')));
    });
    expect(refused).toBe(false);
  });
});
