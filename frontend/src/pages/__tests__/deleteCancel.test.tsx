import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '../../i18n';
import { IncidentsPage } from '../IncidentsPage';

const deleteIncident = vi.fn();
vi.mock('../../services/incidentsService', () => ({
  getIncidents: vi.fn().mockResolvedValue({
    data: [{ id: 'i1', code: 'INC-0091', title: 'Fire', type: 'FIRE', severity: 'LOW', status: 'ACTIVE', location: 'Bay', teams: 0, progress: 0, createdAt: new Date().toISOString() }],
  }),
  deleteIncident: (id: string) => deleteIncident(id),
  updateIncidentStatus: vi.fn(),
}));
vi.mock('../../hooks/useIncidentsSocket', () => ({ useIncidentsSocket: () => ({ latestUpdate: null, isConnected: true }) }));
vi.mock('../../hooks/useAuthPermissions', () => ({ useAuthPermissions: () => ({ can: () => true }) }));

describe('delete confirmation', () => {
  it('closes without deleting when Cancel is pressed', async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <IncidentsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await user.click(await screen.findByRole('button', { name: /delete/i }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(deleteIncident).not.toHaveBeenCalled();
  });
});
