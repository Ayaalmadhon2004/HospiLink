import { apiDelete, apiGet, apiPost, apiPut } from './api';
import type { ApiResponse } from '../types/api';
import type { DispatchUnit } from '../utils/dispatchUnits';

export interface UnitInput {
  unitCode: string;
  unitType: string;
  department: string;
  /** Replaces the whole crew; left out, the crew is not touched. */
  crewIds?: string[];
}

/** Every unit of the hospital, off-duty ones included (`/units/active` leaves those out). */
export const getFleet = async (): Promise<DispatchUnit[]> => (await apiGet<ApiResponse<DispatchUnit[]>>('/dispatch/units'))?.data ?? [];

export const createUnit = (body: UnitInput) => apiPost('/dispatch/units', body);
export const updateUnit = (id: string, body: UnitInput) => apiPut(`/dispatch/units/${id}`, body);
export const deleteUnit = (id: string) => apiDelete(`/dispatch/units/${id}`);
