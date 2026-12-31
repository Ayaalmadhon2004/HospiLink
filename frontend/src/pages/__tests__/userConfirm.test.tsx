import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '../../i18n';
import { UsersPage } from '../UsersPage';

const perform = vi.fn();
vi.mock('../../contexts/authContext', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));
vi.mock('../../hooks/useUserManagement', () => ({
  useUserManagement: () => ({
    users: { data: [{ id: 'u1', name: 'Omar', email: 'o@h.com', role: 'NURSE', department: 'ICU', accountStatus: 'ACTIVE' }] },
    perform,
    busyId: null,
  }),
}));

describe('UsersPage deactivation', () => {
  it('asks before deactivating and does nothing on Cancel', async () => {
    const user = userEvent.setup();
    render(<UsersPage />);
    await user.click(screen.getByRole('button', { name: 'Deactivate' }));
    expect(perform).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Deactivate' }));
    await user.click(screen.getAllByRole('button', { name: 'Deactivate' })[1]);
    expect(perform).toHaveBeenCalledWith({ type: 'deactivate', id: 'u1' });
  });
});
