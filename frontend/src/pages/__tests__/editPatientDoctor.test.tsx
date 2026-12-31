import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../../i18n';
import { EditPatientPage } from '../EditPatientPage';
import { getPatientById, updatePatient } from '../../services/patientService';

vi.mock('../../services/patientService', () => ({ getPatientById: vi.fn(), updatePatient: vi.fn() }));
vi.mock('../../services/staffService', () => ({ getStaff: vi.fn().mockResolvedValue({ data: [{ id: 'd2', name: 'Dr. Other', role: 'Surgeon' }] }) }));
vi.mock('../../hooks/useAuthPermissions', () => ({ useAuthPermissions: () => ({ can: () => true }) }));

const PATIENT = { id: 'p1', name: 'Sami', age: 40, gender: 'MALE', department: 'ICU', diagnosis: 'x', status: 'STABLE', doctorId: 'd1' };
const load = (extra: object) =>
  vi.mocked(getPatientById).mockResolvedValue({ success: true, data: { ...PATIENT, ...extra } } as unknown as Awaited<ReturnType<typeof getPatientById>>);

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/patients/p1/edit']}>
      <Routes>
        <Route path="/patients/:id/edit" element={<EditPatientPage />} />
        <Route path="/patients/:id" element={<p>saved</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe('attending physician on the edit page', () => {
  beforeEach(() => vi.mocked(updatePatient).mockReset().mockResolvedValue({}));

  it('shows the assigned person even when the physician list does not contain them', async () => {
    load({ doctor: { id: 'd1', name: 'Dr. Assigned' } });
    renderPage();
    await screen.findByRole('option', { name: 'Dr. Assigned' });
    expect(screen.getByLabelText(/physician/i)).toHaveValue('d1');
  });

  it('saving keeps the physician when the API does not send the doctor relation', async () => {
    load({});
    renderPage();
    await screen.findByDisplayValue('Sami');
    await userEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(updatePatient).toHaveBeenCalledWith('p1', expect.objectContaining({ doctorId: 'd1' })));
  });
});
