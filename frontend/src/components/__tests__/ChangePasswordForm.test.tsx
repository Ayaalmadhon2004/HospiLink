import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChangePasswordForm } from '../Settings/ChangePasswordForm';
import { changePassword } from '../../services/authService';
import { ApiError } from '../../services/apiError';
import { toast } from 'sonner';

vi.mock('../../services/authService', () => ({ changePassword: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const submit = async (current: string, next: string, confirm: string) => {
  const user = userEvent.setup();
  render(<ChangePasswordForm email="a@b.c" />);
  await user.type(screen.getByLabelText('Current password'), current);
  await user.type(screen.getByLabelText('New password'), next);
  await user.type(screen.getByLabelText('Confirm password'), confirm);
  await user.click(screen.getByRole('button', { name: 'Change password' }));
};

describe('ChangePasswordForm', () => {
  beforeEach(() => {
    vi.mocked(changePassword).mockReset().mockResolvedValue({ success: true });
    vi.mocked(toast.success).mockReset();
  });

  it('sends the current and new password, then clears the form', async () => {
    await submit('old-password', 'new-password-1', 'new-password-1');
    expect(changePassword).toHaveBeenCalledWith('old-password', 'new-password-1');
    expect(toast.success).toHaveBeenCalled();
    expect(screen.getByLabelText('Current password')).toHaveValue('');
  });

  it.each([
    ['short', 'short', 'New password', 'Password must be at least 8 characters'],
    ['new-password-1', 'new-password-2', 'Confirm password', 'Passwords do not match'],
  ])('refuses %s / %s without calling the server', async (next, confirm, label, message) => {
    await submit('old-password', next, confirm);
    expect(changePassword).not.toHaveBeenCalled();
    expect(screen.getByLabelText(label)).toHaveAccessibleDescription(message);
    expect(screen.getByLabelText(label)).toBeInvalid();
  });

  it('marks the current password when the server rejects it and keeps what was typed', async () => {
    vi.mocked(changePassword).mockRejectedValue(new ApiError('Current password is incorrect.', { code: 'INCORRECT_PASSWORD', status: 400 }));
    await submit('wrong-password', 'new-password-1', 'new-password-1');
    expect(screen.getByLabelText('Current password')).toHaveAccessibleDescription('Current password is incorrect.');
    expect(screen.getByLabelText('New password')).toHaveValue('new-password-1');
  });
});
