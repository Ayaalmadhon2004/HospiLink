import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '../../i18n';
import { ReportsSection } from '../PatientDetail/ReportsSection';

describe('ReportsSection', () => {
  it('a failed load is not shown as "no reports"', () => {
    render(<ReportsSection reports={[]} loading={false} failed onOpenError={() => {}} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the reports.');
    expect(screen.queryByText(/no reports/i)).not.toBeInTheDocument();
  });
});
