import { useTranslation } from 'react-i18next';
import { FormModal } from '../Form';
import { thresholdFields, type ThresholdFormValues } from '../../configs/entityConfigs';
import { saveThreshold } from '../../services/vitalsService';
import { ApiError } from '../../services/apiError';
import { limitsAreOrdered } from '../../utils/vitalThresholds';
import { VITAL_META } from './thresholdMeta';
import type { EffectiveThreshold } from '../../types/vitals';

interface ThresholdFormProps {
  department: string;
  rule: EffectiveThreshold;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}

/** Override of one rule for one department. Starts from the limits in force; an emptied box removes that limit. */
export const ThresholdForm = ({ department, rule, onClose, onSaved }: ThresholdFormProps) => {
  const { t } = useTranslation();

  const save = async (values: ThresholdFormValues) => {
    const limits = {
      minCritical: values.minCritical ?? null,
      minNormal: values.minNormal ?? null,
      maxNormal: values.maxNormal ?? null,
      maxCritical: values.maxCritical ?? null,
    };
    if (!limitsAreOrdered(limits)) throw new ApiError(t('vitals.thresholds.order'));
    await saveThreshold({ department, vitalType: rule.vitalType, ...limits, alertEnabled: !!values.alertEnabled });
    await onSaved();
  };

  return (
    <FormModal<ThresholdFormValues>
      isOpen
      onClose={onClose}
      title={t('vitals.thresholds.editTitle', {
        vital: t(VITAL_META[rule.vitalType].labelKey),
        department: t(`departments.${department}`, { defaultValue: department }),
      })}
      titleIsComplete
      subtitle="vitals.thresholds.editHint"
      fields={thresholdFields}
      initialValues={{
        minCritical: rule.minCritical ?? undefined,
        minNormal: rule.minNormal ?? undefined,
        maxNormal: rule.maxNormal ?? undefined,
        maxCritical: rule.maxCritical ?? undefined,
        alertEnabled: rule.alertEnabled,
      }}
      onSubmit={save}
      submitLabel="common.save"
      mode="edit"
    />
  );
};
