import type { EffectiveThreshold, ThresholdLimits, VitalType } from '../types/vitals';

/** `unchecked`: there is no rule to judge the value by, so it must not be presented as normal. */
export type VitalStatus = 'critical' | 'abnormal' | 'normal' | 'unchecked';

export const VITAL_TYPES: readonly VitalType[] = ['HEART_RATE', 'BP_SYSTOLIC', 'BP_DIASTOLIC', 'SPO2', 'TEMPERATURE', 'RESPIRATORY_RATE'];

const SEVERITY: Readonly<Record<VitalStatus, number>> = { normal: 0, unchecked: 1, abnormal: 2, critical: 3 };

// Same reading of temperatures as the API: above 50 it is °F, and only the built-in defaults are converted from it.
export const isFahrenheit = (value: number): boolean => value > 50;
const toCelsius = (value: number): number => (isFahrenheit(value) ? ((value - 32) * 5) / 9 : value);

const below = (value: number, limit: number | null): boolean => limit !== null && value < limit;
const above = (value: number, limit: number | null): boolean => limit !== null && value > limit;

/**
 * Status of one measured value under the effective rules of the patient's department (same limits as the alerts).
 * `alertType` is what the API stored for the reading: the value that raised it stays critical even if limits changed since.
 */
export const vitalStatus = (
  type: VitalType,
  value: number,
  rules: readonly EffectiveThreshold[] | undefined,
  alertType?: string | null,
): VitalStatus => {
  if (alertType === `${type}_LOW` || alertType === `${type}_HIGH`) return 'critical';
  const rule = rules?.find((r) => r.vitalType === type);
  if (!rule || [rule.minNormal, rule.maxNormal, rule.minCritical, rule.maxCritical].every((limit) => limit === null)) return 'unchecked';
  const judged = type === 'TEMPERATURE' && rule.source === 'default' ? toCelsius(value) : value;
  if (below(judged, rule.minCritical) || above(judged, rule.maxCritical)) return 'critical';
  if (below(judged, rule.minNormal) || above(judged, rule.maxNormal)) return 'abnormal';
  return 'normal';
};

/** The most serious of several statuses (blood pressure is two values in one tile). */
export const worstStatus = (statuses: readonly VitalStatus[]): VitalStatus =>
  statuses.reduce<VitalStatus>((worst, status) => (SEVERITY[status] > SEVERITY[worst] ? status : worst), 'normal');

/** "60 – 100", "≥ 95", "≤ 5", or null when neither limit is set. */
export const formatRange = (min: number | null, max: number | null): string | null => {
  if (min !== null && max !== null) return `${min} – ${max}`;
  if (min !== null) return `≥ ${min}`;
  return max !== null ? `≤ ${max}` : null;
};

export const limitsAreOrdered = (v: ThresholdLimits): boolean =>
  [v.minCritical, v.minNormal, v.maxNormal, v.maxCritical]
    .filter((n): n is number => n !== null)
    .every((n, i, set) => i === 0 || n >= set[i - 1]!);
