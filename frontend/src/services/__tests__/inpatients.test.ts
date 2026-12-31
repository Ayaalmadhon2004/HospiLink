import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getInpatients } from '../patientService';
import { apiGetAll } from '../paginate';

vi.mock('../paginate', () => ({ apiGetAll: vi.fn() }));
const mocked = vi.mocked(apiGetAll);

describe('getInpatients', () => {
  beforeEach(() => mocked.mockReset());

  it('reads the patients in the hospital by status and never the discharged ones', async () => {
    mocked.mockImplementation((_url, params) => Promise.resolve({ success: true, data: [{ id: String(params?.status), admissionDate: params?.status === 'STABLE' ? '2026-02-01' : '2026-01-01' }] }));
    const patients = await getInpatients();
    expect(mocked.mock.calls.map(([, params]) => params?.status)).toEqual(['CRITICAL', 'OBSERVATION', 'STABLE']);
    expect(patients.map((p) => p.id)).toEqual(['STABLE', 'CRITICAL', 'OBSERVATION']); // newest admission first
  });

  it('fails as a whole when one status cannot be read, so nobody is silently missing', async () => {
    mocked.mockResolvedValueOnce({ success: true, data: [] }).mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce({ success: true, data: [] });
    await expect(getInpatients()).rejects.toThrow('down');
  });
});
