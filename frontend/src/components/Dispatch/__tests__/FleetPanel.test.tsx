import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryWrapper } from '../../../test/QueryWrapper';
import { FleetPanel } from '../FleetPanel';
import { createUnit, getFleet } from '../../../services/dispatchService';
import { getStaff } from '../../../services/staffService';

const auth = vi.hoisted(() => ({ role: 'ADMIN' }));
vi.mock('../../../services/dispatchService', () => ({ getFleet: vi.fn(), createUnit: vi.fn(), updateUnit: vi.fn(), deleteUnit: vi.fn() }));
vi.mock('../../../services/staffService', () => ({ getStaff: vi.fn() }));
vi.mock('../../../hooks/useAuthPermissions', async () => {
  const { hasPermission } = await import('../../../configs/permissions');
  return { useAuthPermissions: () => ({ can: (p: Parameters<typeof hasPermission>[1]) => hasPermission(auth.role, p) }) };
});

const units = [
  { id: 'u1', unitCode: 'AMB-1', unitType: 'AMBULANCE', status: 'EN_ROUTE', department: 'ER', lat: 31.5, lng: 34.466, crew: [], currentCall: { id: 'c1', type: 'Fall', location: 'Home', priority: 'LOW' as const } },
  { id: 'u2', unitCode: 'AMB-2', unitType: 'AMBULANCE', status: 'OFF_DUTY', department: 'Emergency', crew: [] },
];

describe('FleetPanel', () => {
  beforeEach(() => {
    auth.role = 'ADMIN';
    vi.mocked(getFleet).mockReset().mockResolvedValue(units);
    vi.mocked(createUnit).mockReset().mockResolvedValue({} as never);
    vi.mocked(getStaff).mockReset().mockResolvedValue({ data: [{ id: 's1', name: 'Nour Aziz', isActive: true }] } as never);
  });

  it('lists off-duty units with a way back, positions as text, and no delete for a unit on a call', async () => {
    render(<FleetPanel />, { wrapper: QueryWrapper });
    expect(await screen.findByText('31.50000, 34.46600')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete AMB-1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete AMB-2' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Actions for AMB-2' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Actions for AMB-1' })).not.toBeInTheDocument();
  });

  it('lets an admin add a unit with its crew', async () => {
    const user = userEvent.setup();
    render(<FleetPanel />, { wrapper: QueryWrapper });
    await user.click(await screen.findByRole('button', { name: 'Add unit' }));
    await user.type(screen.getByLabelText(/Unit code/), 'AMB-3');
    await user.selectOptions(screen.getByLabelText(/Unit type/), 'AMBULANCE');
    await user.click(await screen.findByRole('checkbox', { name: 'Nour Aziz' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add unit' }));
    await waitFor(() => expect(createUnit).toHaveBeenCalledWith({ unitCode: 'AMB-3', unitType: 'AMBULANCE', department: 'Emergency', crewIds: ['s1'] }));
  });

  it('gives a dispatcher no staff list, no crew and no delete', async () => {
    auth.role = 'DISPATCHER';
    const user = userEvent.setup();
    render(<FleetPanel />, { wrapper: QueryWrapper });
    await user.click(await screen.findByRole('button', { name: 'Add unit' }));
    expect(screen.queryByRole('group', { name: 'Crew' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument();
    expect(getStaff).not.toHaveBeenCalled();
  });
});
