import { isFahrenheit, vitalStatus, worstStatus, type VitalStatus } from '../../utils/vitalThresholds';
import type { EffectiveThreshold, Vitals, VitalType } from '../../types/vitals';

export type Readings = Partial<Pick<Vitals, 'heartRate' | 'systolicBP' | 'diastolicBP' | 'spO2' | 'temperature' | 'respiratoryRate'>>;

export interface ReadingTile {
  id: 'heartRate' | 'bloodPressure' | 'spO2' | 'temperature' | 'respiratoryRate';
  labelKey: string;
  value: string | number | null;
  /** Literal unit, or a translation key (`unitKey`). */
  unit?: string;
  unitKey?: string;
  status: VitalStatus | null;
}

/** The five tiles of a reading with their status under the department's rules. */
export const readingTiles = (
  readings: Readings,
  rules: readonly EffectiveThreshold[] | undefined,
  alertType?: string | null,
): ReadingTile[] => {
  const { heartRate, systolicBP, diastolicBP, spO2, temperature, respiratoryRate } = readings;
  const judge = (type: VitalType, value: number | null | undefined): VitalStatus | null =>
    typeof value === 'number' ? vitalStatus(type, value, rules, alertType) : null;
  const pressure = [judge('BP_SYSTOLIC', systolicBP), judge('BP_DIASTOLIC', diastolicBP)].filter((s): s is VitalStatus => s !== null);
  return [
    { id: 'heartRate', labelKey: 'vitals.heartRate', value: heartRate ?? null, unitKey: 'vitals.units.bpm', status: judge('HEART_RATE', heartRate) },
    {
      id: 'bloodPressure',
      labelKey: 'vitals.bloodPressure',
      // One measured half is still shown (and judged): a lone low systolic must not disappear.
      value: pressure.length ? `${systolicBP ?? '—'}/${diastolicBP ?? '—'}` : null,
      unitKey: 'vitals.units.mmHg',
      status: pressure.length ? worstStatus(pressure) : null,
    },
    { id: 'spO2', labelKey: 'vitals.spO2', value: spO2 ?? null, unit: '%', status: judge('SPO2', spO2) },
    {
      id: 'temperature',
      labelKey: 'vitals.temperature',
      value: temperature ?? null,
      unit: typeof temperature === 'number' && isFahrenheit(temperature) ? '°F' : '°C',
      status: judge('TEMPERATURE', temperature),
    },
    { id: 'respiratoryRate', labelKey: 'vitals.respiratoryRate', value: respiratoryRate ?? null, unitKey: 'vitals.units.perMin', status: judge('RESPIRATORY_RATE', respiratoryRate) },
  ];
};
