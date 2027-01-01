import type { VitalStatus } from '../../utils/vitalThresholds';

export const STATUS_TILE: Readonly<Record<VitalStatus, string>> = {
  critical: 'bg-red-50 ring-1 ring-red-200',
  abnormal: 'bg-amber-50 ring-1 ring-amber-300',
  normal: 'bg-slate-50',
  unchecked: 'bg-white border border-dashed border-slate-400',
};

export const STATUS_TEXT: Readonly<Record<VitalStatus, string>> = {
  critical: 'text-red-700',
  abnormal: 'text-amber-800',
  normal: 'text-hospital-navy',
  unchecked: 'text-hospital-navy',
};
