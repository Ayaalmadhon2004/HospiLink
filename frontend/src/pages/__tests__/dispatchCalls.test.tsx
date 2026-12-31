import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../../i18n';
import PendingCalls from '../../components/Dashboard/PendingCalls';

const apiPost = vi.fn().mockResolvedValue({ success: true });
vi.mock('../../services/api', () => ({
  apiGet: vi.fn().mockResolvedValue({ data: [{ id: 'c1', type: 'Fall', location: 'Ward 2', priority: 'HIGH' }] }),
  apiPost: (...args: unknown[]) => apiPost(...args),
}));

describe('PendingCalls', () => {
  it('lists waiting calls, opens a new one and cancels one', async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PendingCalls />
      </QueryClientProvider>,
    );
    expect(await screen.findByText('Fall')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel call' }));
    expect(apiPost).toHaveBeenCalledWith('/dispatch/calls/c1/cancel');

    await user.click(screen.getByRole('button', { name: 'New call' }));
    await user.type(screen.getByLabelText(/call type/i), 'Cardiac arrest');
    await user.type(screen.getByLabelText(/location/i), 'Main gate');
    await user.click(screen.getByRole('button', { name: 'Create call' }));
    expect(apiPost).toHaveBeenCalledWith('/dispatch/calls', expect.objectContaining({ type: 'Cardiac arrest', location: 'Main gate', priority: 'MEDIUM' }));
  });
});
