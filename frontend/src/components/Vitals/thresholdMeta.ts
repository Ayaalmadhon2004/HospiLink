import type { VitalType } from '../../types/vitals';

export const VITAL_META: Readonly<Record<VitalType, { labelKey: string; unit?: string; unitKey?: string }>> = {
  HEART_RATE: { labelKey: 'vitals.heartRate', unitKey: 'vitals.units.bpm' },
  BP_SYSTOLIC: { labelKey: 'vitals.page.systolic', unitKey: 'vitals.units.mmHg' },
  BP_DIASTOLIC: { labelKey: 'vitals.page.diastolic', unitKey: 'vitals.units.mmHg' },
  SPO2: { labelKey: 'vitals.spO2', unit: '%' },
  TEMPERATURE: { labelKey: 'vitals.temperature', unit: '°C' },
  RESPIRATORY_RATE: { labelKey: 'vitals.respiratoryRate', unitKey: 'vitals.units.perMin' },
};
