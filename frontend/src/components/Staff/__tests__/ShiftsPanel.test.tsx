import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryWrapper } from '../../../test/QueryWrapper';
import { ShiftsPanel } from '../ShiftsPanel';
import { shiftTimes, shiftFormValues } from '../shiftForm';
import { createShift, getShifts, updateShift } from '../../../services/staffService';
import { ApiError } from '../../../services/apiError';
import type { Shift } from '../../../types/staff';

const auth = vi.hoisted(() => ({ role: 'ADMIN' }));
vi.mock('../../../services/staffService', () => ({ getShifts: vi.fn(), createShift: vi.fn(), updateShift: vi.fn(), deleteShift: vi.fn() }));
vi.mock('../../../hooks/useAuthPermissions', async () => {
  const { hasPermission } = await import('../../../configs/permissions');
  return { useAuthPermissions: () => ({ can: (p: Parameters<typeof hasPermission>[1]) => hasPermission(auth.role, p) }) };
});

const staff = [
  { id: 's1', name: 'Nour Aziz', email: 'n@h.com', role: 'Nurse', department: 'ICU', isActive: true },
  { id: 's2', name: 'Former Person', email: 'f@h.com', role: 'Nurse', department: 'ICU', isActive: false },
];
// 22:00 - 06:00 in Gaza (UTC+2)
const night: Shift = {
  id: 'sh1', staffId: 's1', type: 'NIGHT', department: 'ICU', notes: null,
  startTime: '2027-01-01T20:00:00.000Z', endTime: '2027-01-02T04:00:00.000Z', staff: { id: 's1', name: 'Nour Aziz' },
};
const renderPanel = () =>
  render(<ShiftsPanel staff={staff} department="" today="2027-01-01" timeZone="Asia/Gaza" />, { wrapper: QueryWrapper });

describe('shift times', () => {
  it('reads the fields as hospital time and accepts a shift that crosses midnight', () => {
    const values = { staffId: 's1', type: 'NIGHT', department: 'ICU', start: '2027-01-01T22:00', end: '2027-01-02T06:00' };
    expect(shiftTimes(values, null, 'Asia/Gaza')).toEqual({ startTime: night.startTime, endTime: night.endTime, endsAfterStart: true });
  });

  it('leaves untouched times out of an edit', () => {
    const times = shiftTimes({ ...shiftFormValues(night, 'Asia/Gaza'), notes: 'x' }, night, 'Asia/Gaza');
    expect(times).toEqual({ startTime: undefined, endTime: undefined, endsAfterStart: true });
  });
});

describe('ShiftsPanel', () => {
  beforeEach(() => {
    auth.role = 'ADMIN';
    vi.mocked(getShifts).mockReset().mockResolvedValue({ data: [night] } as never);
    vi.mocked(createShift).mockReset().mockResolvedValue({} as never);
    vi.mocked(updateShift).mockReset().mockResolvedValue({} as never);
  });

  it('lists the day in hospital time and offers only active staff for a new shift', async () => {
    const user = userEvent.setup();
    renderPanel();
    expect(await screen.findByText('10:00 PM')).toBeInTheDocument();
    expect(getShifts).toHaveBeenCalledWith({ date: '2027-01-01', department: undefined });
    await user.click(screen.getByRole('button', { name: 'Add shift' }));
    expect(screen.getByRole('option', { name: 'Nour Aziz (Nurse)' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Former Person/ })).not.toBeInTheDocument();
  });

  it('shows the overlap refusal in the form', async () => {
    const user = userEvent.setup();
    vi.mocked(createShift).mockRejectedValue(new ApiError('This staff member already has a shift at that time.', { code: 'SHIFT_OVERLAP', status: 409 }));
    renderPanel();
    await user.click(await screen.findByRole('button', { name: 'Add shift' }));
    await user.selectOptions(screen.getByLabelText(/Staff member/), 's1');
    await user.selectOptions(screen.getByLabelText(/Shift type/), 'DAY');
    await user.selectOptions(screen.getByLabelText(/Department/), 'ICU');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add shift' }));
    expect(await screen.findByText('This staff member already has a shift at that time.')).toBeInTheDocument();
    expect(createShift).toHaveBeenCalledWith(expect.objectContaining({ staffId: 's1', startTime: '2027-01-01T06:00:00.000Z', endTime: '2027-01-01T14:00:00.000Z' }));
  });

  it('saves a note edit without resending the times', async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole('button', { name: 'Edit shift of Nour Aziz' }));
    await user.type(screen.getByLabelText(/Notes/), 'cover');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(updateShift).toHaveBeenCalledWith('sh1', expect.objectContaining({ notes: 'cover', startTime: undefined, endTime: undefined })));
  });

  it.each([['DOCTOR', 1, 0], ['NURSE', 0, 0]])('gives %s only the actions the API allows', async (role, edits, deletes) => {
    auth.role = role;
    renderPanel();
    await screen.findByText('Nour Aziz');
    expect(screen.queryAllByRole('button', { name: /Edit shift/ })).toHaveLength(edits);
    expect(screen.queryAllByRole('button', { name: /Delete shift/ })).toHaveLength(deletes);
  });
});
