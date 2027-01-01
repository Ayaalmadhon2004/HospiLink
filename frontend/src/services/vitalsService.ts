// frontend/src/services/vitalsService.ts
import { apiDelete, apiGet, apiPost, apiPut } from './api';
import type { ApiResponse } from '../types/api';
import type { EffectiveThreshold, RecordVitalsInput, ThresholdLimits, VitalAlert, Vitals, VitalType } from '../types/vitals';

export const recordVitals = async (data: RecordVitalsInput) => {
  return apiPost<ApiResponse<Vitals>>('/vitals', data);
};

export const getVitals = async (params?: {
  patientId?: string;
  critical?: boolean;
  limit?: number;
}) => {
  return apiGet<ApiResponse<Vitals[]>>('/vitals', params);
};

export const getCriticalAlerts = async () => {
  return apiGet<ApiResponse<VitalAlert[]>>('/vitals/alerts');
};

export const getVitalsById = async (id: string) => {
  return apiGet<ApiResponse<Vitals>>(`/vitals/${id}`);
};

/** The six rules that apply to a department: hospital overrides completed with the built-in defaults. */
export const getThresholds = async (department: string) => {
  return apiGet<ApiResponse<EffectiveThreshold[]>>('/vitals/thresholds', { department });
};

/** Every override of the hospital (no defaults). */
export const getThresholdOverrides = async () => {
  return apiGet<ApiResponse<{ department: string }[]>>('/vitals/thresholds');
};

export const saveThreshold = async (data: ThresholdLimits & { department: string; vitalType: VitalType; alertEnabled: boolean }) => {
  return apiPut<ApiResponse>('/vitals/thresholds', data);
};

/** Removes an override; the built-in default applies again. */
export const resetThreshold = async (id: string) => {
  return apiDelete<ApiResponse>(`/vitals/thresholds/${id}`);
};
