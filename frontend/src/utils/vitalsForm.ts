import type { EffectiveThreshold, RecordVitalsInput, VitalType } from '../types/vitals';
import { formatRange } from './vitalThresholds';

export type Metric = 'heartRate' | 'systolicBP' | 'diastolicBP' | 'spO2' | 'temperature' | 'respiratoryRate';
export type Reading = Omit<RecordVitalsInput, 'patientId'>;

export interface MetricField {
  name: Metric;
  id: string;
  labelKey: string;
  /** Rule whose normal range is shown next to the label. */
  vitalType: VitalType;
  unit?: string;
  min: number;
  max: number;
  step?: number;
  placeholder: string;
  decimal?: boolean;
}

export const METRIC_FIELDS: readonly MetricField[] = [
  { name: 'heartRate', id: 'heart-rate', labelKey: 'vitals.heartRate', vitalType: 'HEART_RATE', min: 0, max: 300, placeholder: '72' },
  { name: 'systolicBP', id: 'systolic-bp', labelKey: 'vitals.page.systolic', vitalType: 'BP_SYSTOLIC', min: 0, max: 300, placeholder: '120' },
  { name: 'diastolicBP', id: 'diastolic-bp', labelKey: 'vitals.page.diastolic', vitalType: 'BP_DIASTOLIC', min: 0, max: 200, placeholder: '80' },
  { name: 'spO2', id: 'spo2', labelKey: 'vitals.spO2', vitalType: 'SPO2', unit: '%', min: 0, max: 100, step: 0.1, placeholder: '98', decimal: true },
  { name: 'temperature', id: 'temperature', labelKey: 'vitals.temperature', vitalType: 'TEMPERATURE', unit: '°C', min: 30, max: 45, step: 0.1, placeholder: '36.5', decimal: true },
  { name: 'respiratoryRate', id: 'respiratory-rate', labelKey: 'vitals.respiratoryRate', vitalType: 'RESPIRATORY_RATE', min: 0, max: 60, placeholder: '16' },
];

/** "(%, ≥ 95)": the unit and the department's normal range; no range while the rules are unknown. */
export const fieldHint = (field: MetricField, rules: readonly EffectiveThreshold[] | undefined): string => {
  const rule = rules?.find((r) => r.vitalType === field.vitalType);
  const parts = [field.unit, rule ? formatRange(rule.minNormal, rule.maxNormal) : null].filter(Boolean);
  return parts.length ? `(${parts.join(', ')})` : '';
};

export type FormValues = Record<Metric | 'notes', string>;

export const EMPTY_FORM: FormValues = {
  heartRate: '',
  systolicBP: '',
  diastolicBP: '',
  spO2: '',
  temperature: '',
  respiratoryRate: '',
  notes: '',
};

/** Only the measured (non-empty) metrics are sent. */
export const toReading = (values: FormValues): Reading => {
  const reading: Reading = {};
  for (const field of METRIC_FIELDS) {
    const raw = values[field.name];
    if (raw) reading[field.name] = field.decimal ? parseFloat(raw) : parseInt(raw, 10);
  }
  if (values.notes) reading.notes = values.notes;
  return reading;
};
