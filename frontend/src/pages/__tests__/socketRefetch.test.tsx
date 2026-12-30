import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '../../i18n';
import { StaffDirectoryPage } from '../StaffDirectoryPage';

const getStaff = vi.fn().mockResolvedValue({ data: [] });
vi.mock('../../services/staffService', () => ({
  getStaff: (...args: unknown[]) => getStaff(...args),
  getShiftTimeline: vi.fn().mockResolvedValue({ data: {} }),
  deleteStaff: vi.fn(),
  createStaff: vi.fn(),
  updateStaff: vi.fn(),
}));
vi.mock('../../hooks/useAuthPermissions', () => ({ useAuthPermissions: () => ({ can: () => true }) }));
// The real hook returns a new object on every render; only a real shift event may trigger a refetch.
vi.mock('socket.io-client', () => ({ io: () => ({ on: vi.fn(), emit: vi.fn(), disconnect: vi.fn() }) }));
vi.mock('../../config/env', () => ({ SOCKET_URL: 'http://test', API_URL: 'http://test/api' }));

describe('StaffDirectoryPage live updates', () => {
  it('does not refetch in a loop when no shift event arrived', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <StaffDirectoryPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByText(/no staff/i);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(getStaff).toHaveBeenCalledTimes(1);
  });
});
