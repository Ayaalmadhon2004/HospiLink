import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '../../i18n';
import { ReportsSection } from '../PatientDetail/ReportsSection';
import { api } from '../../services/api';
import type { PatientReport } from '../../types/patient';

const report: PatientReport = { id: 'r1', fileName: 'scan.pdf', fileType: 'application/pdf', fileUrl: '/api/patients/reports/r1/file', createdAt: '2026-01-01T00:00:00Z' };

const view = (onOpenError = vi.fn()) => {
  render(<ReportsSection reports={[report]} loading={false} failed={false} onOpenError={onOpenError} />);
  fireEvent.click(screen.getByRole('button', { name: /scan\.pdf/ }));
  return onOpenError;
};

const fakeTab = () => ({ opener: window as Window | null, close: vi.fn(), location: { replace: vi.fn() } });

describe('ReportsSection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('a failed load is not shown as "no reports"', () => {
    render(<ReportsSection reports={[]} loading={false} failed onOpenError={() => {}} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the reports.');
    expect(screen.queryByText(/no reports/i)).not.toBeInTheDocument();
  });

  it('opens the tab during the click and fills it once the file arrives', async () => {
    const tab = fakeTab();
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    URL.createObjectURL = vi.fn().mockReturnValue('blob:report');
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: new Blob() });

    view();

    expect(open).toHaveBeenCalledWith('', '_blank'); // before the request resolves
    expect(tab.opener).toBeNull();
    await waitFor(() => expect(tab.location.replace).toHaveBeenCalledWith('blob:report'));
    expect(get).toHaveBeenCalled();
  });

  it('closes the empty tab and reports the error when the file cannot be fetched', async () => {
    const tab = fakeTab();
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    vi.spyOn(api, 'get').mockRejectedValue(new Error('nope'));

    const onOpenError = view();

    await waitFor(() => expect(onOpenError).toHaveBeenCalled());
    expect(tab.close).toHaveBeenCalled();
  });

  it('downloads the file when the browser refuses any new tab', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    URL.createObjectURL = vi.fn().mockReturnValue('blob:report');
    vi.spyOn(api, 'get').mockResolvedValue({ data: new Blob() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    view();

    await waitFor(() => expect(click).toHaveBeenCalled());
  });
});
