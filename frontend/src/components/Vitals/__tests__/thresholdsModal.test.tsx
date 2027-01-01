import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThresholdsModal } from '../ThresholdsModal';
import { QueryWrapper } from '../../../test/QueryWrapper';
import { getThresholdOverrides, getThresholds, resetThreshold, saveThreshold } from '../../../services/vitalsService';
import type { EffectiveThreshold } from '../../../types/vitals';

const role = { canEdit: true };
vi.mock('../../../hooks/useAuthPermissions', () => ({ useAuthPermissions: () => ({ can: () => role.canEdit }) }));
vi.mock('../../../services/vitalsService', () => ({
  getThresholds: vi.fn(),
  getThresholdOverrides: vi.fn(),
  saveThreshold: vi.fn(),
  resetThreshold: vi.fn(),
}));

// Test fixtures, not clinical limits.
const RULES: EffectiveThreshold[] = [
  { vitalType: 'HEART_RATE', minNormal: 60, maxNormal: 100, minCritical: 40, maxCritical: 130, alertEnabled: true, source: 'default', id: null },
  { vitalType: 'SPO2', minNormal: 95, maxNormal: null, minCritical: 90, maxCritical: null, alertEnabled: false, source: 'custom', id: 'row-1' },
];

const open = () => render(<ThresholdsModal initialDepartment="ICU" departments={[]} onClose={vi.fn()} />, { wrapper: QueryWrapper });

describe('ThresholdsModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    role.canEdit = true;
    vi.mocked(getThresholds).mockResolvedValue({ data: RULES });
    vi.mocked(getThresholdOverrides).mockResolvedValue({ data: [{ department: 'ICU' }] });
    vi.mocked(saveThreshold).mockResolvedValue({ data: null });
    vi.mocked(resetThreshold).mockResolvedValue({ data: null });
  });

  it('shows what is in force and gives a nurse no way to change it', async () => {
    role.canEdit = false;
    open();
    expect(await screen.findByText('60 – 100')).toBeInTheDocument();
    expect(screen.getByText('Hospital override')).toBeInTheDocument();
    expect(screen.getByText('Alerts off')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit|Reset/ })).not.toBeInTheDocument();
  });

  it('saves an emptied box as "no limit" and refuses limits out of order', async () => {
    const user = userEvent.setup();
    open();
    await user.click(await screen.findByRole('button', { name: 'Edit Heart Rate limits' }));
    await user.clear(screen.getByLabelText('Normal from'));
    await user.type(screen.getByLabelText('Normal from'), '120');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/limits must go up/)).toBeInTheDocument();
    expect(saveThreshold).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Normal from'));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() =>
      expect(saveThreshold).toHaveBeenCalledWith({
        department: 'ICU', vitalType: 'HEART_RATE', minCritical: 40, minNormal: null, maxNormal: 100, maxCritical: 130, alertEnabled: true,
      }),
    );
  });

  it('resets an override only after confirming', async () => {
    const user = userEvent.setup();
    open();
    await user.click(await screen.findByRole('button', { name: /Reset SpO/ }));
    expect(resetThreshold).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Reset to default' }));
    await vi.waitFor(() => expect(resetThreshold).toHaveBeenCalledWith('row-1'));
  });
});
