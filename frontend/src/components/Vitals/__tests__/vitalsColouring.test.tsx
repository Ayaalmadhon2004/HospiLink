import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VitalsCard } from '../VitalsCard';
import { AlertsPanel } from '../AlertsPanel';
import { RecordVitalsForm } from '../RecordVitalsForm';
import { vitalStatus } from '../../../utils/vitalThresholds';
import { getThresholds } from '../../../services/vitalsService';
import type { EffectiveThreshold, VitalType } from '../../../types/vitals';

vi.mock('../../../services/vitalsService', () => ({ getThresholds: vi.fn() }));

// Test fixtures, not clinical limits.
const rule = (vitalType: VitalType, limits: Partial<EffectiveThreshold> = {}): EffectiveThreshold => ({
  vitalType, minNormal: 60, maxNormal: 100, minCritical: 40, maxCritical: 130, alertEnabled: true, source: 'default', id: null, ...limits,
});

const wrap = (node: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{node}</QueryClientProvider>);
const statusOf = (label: RegExp) => screen.getByRole('listitem', { name: label }).getAttribute('data-status');

describe('vitalStatus', () => {
  const rules = [rule('HEART_RATE'), rule('SPO2', { minNormal: 95, maxNormal: null, minCritical: 90, maxCritical: null })];

  it('treats the limits themselves as inside the range, like the alerts do', () => {
    expect(vitalStatus('HEART_RATE', 100, rules)).toBe('normal');
    expect(vitalStatus('HEART_RATE', 101, rules)).toBe('abnormal');
    expect(vitalStatus('HEART_RATE', 130, rules)).toBe('abnormal');
    expect(vitalStatus('HEART_RATE', 131, rules)).toBe('critical');
    expect(vitalStatus('HEART_RATE', 0, rules)).toBe('critical');
  });

  it('never calls a value normal without a rule', () => {
    expect(vitalStatus('HEART_RATE', 72, undefined)).toBe('unchecked');
    expect(vitalStatus('RESPIRATORY_RATE', 16, rules)).toBe('unchecked');
    expect(vitalStatus('HEART_RATE', 72, [rule('HEART_RATE', { minNormal: null, maxNormal: null, minCritical: null, maxCritical: null })])).toBe('unchecked');
  });

  it('keeps the value that raised the stored alert critical', () => {
    expect(vitalStatus('HEART_RATE', 72, rules, 'HEART_RATE_HIGH')).toBe('critical');
  });

  it('converts Fahrenheit only for the built-in temperature rule', () => {
    const limits = { minNormal: 36.1, maxNormal: 37.8, minCritical: 35, maxCritical: 40 };
    expect(vitalStatus('TEMPERATURE', 98.6, [rule('TEMPERATURE', limits)])).toBe('normal');
    expect(vitalStatus('TEMPERATURE', 98.6, [rule('TEMPERATURE', { ...limits, source: 'custom' })])).toBe('critical');
  });
});

describe('VitalsCard colouring', () => {
  beforeEach(() => {
    vi.mocked(getThresholds).mockReset();
  });

  it("uses the department's own limits and judges a zero, a lone systolic and the diastolic", async () => {
    vi.mocked(getThresholds).mockResolvedValue({
      data: [rule('HEART_RATE', { maxNormal: 80, source: 'custom' }), rule('BP_SYSTOLIC', { minNormal: 90, maxNormal: 140 }), rule('BP_DIASTOLIC', { minNormal: 60, maxNormal: 90 }), rule('SPO2', { minNormal: 95, maxNormal: null })],
    });
    wrap(<VitalsCard department="ICU" heartRate={90} systolicBP={120} diastolicBP={100} spO2={0} />);

    await vi.waitFor(() => expect(statusOf(/Heart Rate: 90/)).toBe('abnormal'));
    expect(getThresholds).toHaveBeenCalledWith('ICU');
    expect(statusOf(/Blood Pressure: 120\/100/)).toBe('abnormal');
    expect(statusOf(/SpO/)).toBe('critical');
  });

  it('shows "not checked", never normal, when the limits cannot be loaded', async () => {
    vi.mocked(getThresholds).mockRejectedValue(new Error('down'));
    wrap(<VitalsCard department="ICU" heartRate={72} systolicBP={70} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('have not been checked');
    expect(statusOf(/Heart Rate: 72/)).toBe('unchecked');
    expect(statusOf(/Blood Pressure: 70\/—/)).toBe('unchecked');
  });
});

describe('AlertsPanel colouring', () => {
  it('shows the temperature that raised the alert and leaves in-range values uncoloured', async () => {
    vi.mocked(getThresholds).mockResolvedValue({ data: [rule('HEART_RATE'), rule('TEMPERATURE', { minNormal: 36.1, maxNormal: 37.8, minCritical: 35, maxCritical: 40 })] });
    wrap(<AlertsPanel alerts={[{ id: 'a1', alertType: 'TEMPERATURE_HIGH', recordedAt: '2026-01-01T10:00:00.000Z', patient: { name: 'Lina', patientCode: 'PT-2', department: 'ICU' }, heartRate: 72, temperature: 40.5 }]} />);

    expect(screen.getByText('40.5').closest('[data-status]')).toHaveAttribute('data-status', 'critical');
    expect(screen.getByText('40.5').closest('[data-status]')).toHaveTextContent('°C');
    await vi.waitFor(() => expect(screen.getByText('72').closest('[data-status]')).toHaveAttribute('data-status', 'normal'));
  });
});

describe('record form hints', () => {
  it("shows the department's normal range and nothing hardcoded", async () => {
    vi.mocked(getThresholds).mockResolvedValue({ data: [rule('HEART_RATE', { minNormal: 55, maxNormal: 90, source: 'custom' })] });
    wrap(<RecordVitalsForm department="ICU" submitting={false} onSubmit={vi.fn()} onCancel={vi.fn()} />);

    expect(await screen.findByText('(55 – 90)')).toBeInTheDocument();
    expect(screen.queryByText('(12-20)')).not.toBeInTheDocument();
  });
});
