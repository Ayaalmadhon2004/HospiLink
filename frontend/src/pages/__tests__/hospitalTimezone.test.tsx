import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../../i18n';
import { HospitalTimezone } from '../../components/Settings/HospitalTimezone';

const apiPut = vi.fn().mockResolvedValue({ success: true });
vi.mock('../../services/api', () => ({ apiPut: (...args: unknown[]) => apiPut(...args) }));

describe('HospitalTimezone', () => {
  it('saves the chosen zone for the hospital and reloads the settings', async () => {
    const onSaved = vi.fn();
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <HospitalTimezone timezone="UTC" onSaved={onSaved} />
      </QueryClientProvider>,
    );
    await user.selectOptions(screen.getByLabelText('Hospital time zone'), 'Asia/Gaza');
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(apiPut).toHaveBeenCalledWith('/settings/hospital', { timezone: 'Asia/Gaza' });
  });
});
