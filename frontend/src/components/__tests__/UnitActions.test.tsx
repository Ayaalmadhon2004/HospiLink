import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import UnitActions from '../Dashboard/UnitActions';
import { apiGet, apiPut } from '../../services/api';
import type { DispatchUnit } from '../../utils/dispatchUnits';

vi.mock('../../services/api', () => ({ apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const unit: DispatchUnit = { id: 'u1', unitCode: 'AMB-1', unitType: 'BLS', status: 'OFF_DUTY', eta: null, crew: [], currentCall: null };

const openMenu = async () => {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <UnitActions unit={unit} />
    </QueryClientProvider>,
  );
  const trigger = screen.getByRole('button', { name: /AMB-1/ });
  trigger.focus();
  await user.keyboard('{Enter}');
  return { user, trigger, items: screen.getAllByRole('menuitem') };
};

describe('UnitActions keyboard', () => {
  beforeEach(() => {
    vi.mocked(apiGet).mockResolvedValue({ success: true, data: [] });
    vi.mocked(apiPut).mockResolvedValue({ success: true });
  });

  it('focuses the first item and moves with the arrow keys, wrapping at the ends', async () => {
    const { user, items } = await openMenu();
    expect(items[0]).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(items[1]).toHaveFocus();
    await user.keyboard('{Home}{ArrowUp}');
    expect(items[items.length - 1]).toHaveFocus();
  });

  it('closes on Escape and returns to the button', async () => {
    const { user, trigger } = await openMenu();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('keeps focus on the button after an item is chosen', async () => {
    const { user, trigger } = await openMenu();
    await user.keyboard('{Enter}');
    await vi.waitFor(() => expect(apiPut).toHaveBeenCalled());
    await vi.waitFor(() => expect(trigger).toHaveFocus());
  });
});
