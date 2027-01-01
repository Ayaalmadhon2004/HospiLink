import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { ConfirmModal } from '../ConfirmModal';
import { DEPARTMENTS } from '../../constants/hospital';
import { useAuthPermissions } from '../../hooks/useAuthPermissions';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import { THRESHOLDS_KEY, useThresholds } from '../../hooks/useThresholds';
import { getThresholdOverrides, resetThreshold } from '../../services/vitalsService';
import { getErrorMessage } from '../../types/api';
import { RangesNotice } from './RangesNotice';
import { ThresholdForm } from './ThresholdForm';
import { ThresholdRow } from './ThresholdRow';
import { VITAL_META } from './thresholdMeta';
import type { EffectiveThreshold } from '../../types/vitals';

const OVERRIDES_KEY = ['vitals', 'threshold-overrides'] as const;

interface ThresholdsModalProps {
  /** Department shown first (the selected patient's). */
  initialDepartment?: string;
  /** Departments in use, on top of the standard list (they are free text). */
  departments: readonly string[];
  onClose: () => void;
}

/** Alert limits per department: what is in force, overrides (DOCTOR / ADMIN) and back to the default. */
export const ThresholdsModal = ({ initialDepartment, departments, onClose }: ThresholdsModalProps) => {
  const { t } = useTranslation();
  const dialogRef = useDialogFocus(onClose);
  const queryClient = useQueryClient();
  const canEdit = useAuthPermissions().can('vitals:thresholds');
  const [department, setDepartment] = useState(initialDepartment || DEPARTMENTS[0]);
  const [editing, setEditing] = useState<EffectiveThreshold | null>(null);
  const [resetting, setResetting] = useState<EffectiveThreshold | null>(null);

  const { data: overridden = [] } = useQuery({
    queryKey: OVERRIDES_KEY,
    queryFn: async () => ((await getThresholdOverrides()).data ?? []).map((row) => row.department),
  });
  const { rules, failed, retry } = useThresholds([department]);
  const departmentRules = rules.get(department);
  const names = [...new Set([...DEPARTMENTS, ...departments, ...overridden, department].filter(Boolean))];
  const departmentName = (name: string) => t(`departments.${name}`, { defaultValue: name });

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: THRESHOLDS_KEY }),
      queryClient.invalidateQueries({ queryKey: OVERRIDES_KEY }),
    ]);

  const reset = async () => {
    if (!resetting?.id) return;
    try {
      await resetThreshold(resetting.id);
      await refresh();
      toast.success(t('vitals.thresholds.resetDone'));
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t('vitals.thresholds.resetFailed')));
    }
  };

  return (
    <div className="motion-overlay fixed inset-0 bg-hospital-navy/50 flex items-center justify-center z-50 p-4">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="thresholds-title" className="motion-panel bg-white rounded-xl p-6 w-full max-w-xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 mb-2">
          <h2 id="thresholds-title" className="text-lg font-bold">{t('vitals.thresholds.title')}</h2>
          <button type="button" onClick={onClose} aria-label={t('common.close')} className="p-1">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <p className="text-sm text-gray-500 mb-3">{t(canEdit ? 'vitals.thresholds.hint' : 'vitals.thresholds.readOnly')}</p>

        <label htmlFor="threshold-department" className="block text-sm font-medium mb-1">{t('vitals.thresholds.department')}</label>
        <select
          id="threshold-department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="w-full border border-slate-200 rounded-lg p-2 mb-3 bg-white"
        >
          {names.map((name) => (
            <option key={name} value={name}>{departmentName(name)}</option>
          ))}
        </select>

        {departmentRules ? (
          <ul className="divide-y divide-slate-100">
            {departmentRules.map((rule) => (
              <ThresholdRow key={rule.vitalType} rule={rule} canEdit={canEdit} onEdit={() => setEditing(rule)} onReset={() => setResetting(rule)} />
            ))}
          </ul>
        ) : (
          <RangesNotice failed={failed} onRetry={retry} />
        )}

        {editing && <ThresholdForm department={department} rule={editing} onClose={() => setEditing(null)} onSaved={refresh} />}
        {resetting && (
          <ConfirmModal
            isOpen
            tone="primary"
            onClose={() => setResetting(null)}
            onConfirm={reset}
            title={t('vitals.thresholds.resetTitle')}
            message={t('vitals.thresholds.resetMessage', { vital: t(VITAL_META[resetting.vitalType].labelKey), department: departmentName(department) })}
            confirmLabel={t('vitals.thresholds.reset')}
          />
        )}
      </div>
    </div>
  );
};
