import { useTranslation } from 'react-i18next';
import { formatRange } from '../../utils/vitalThresholds';
import { VITAL_META } from './thresholdMeta';
import type { EffectiveThreshold } from '../../types/vitals';

interface ThresholdRowProps {
  rule: EffectiveThreshold;
  canEdit: boolean;
  onEdit: () => void;
  onReset: () => void;
}

const criticalText = ({ minCritical, maxCritical }: EffectiveThreshold): string | null => {
  const parts = [minCritical !== null ? `< ${minCritical}` : null, maxCritical !== null ? `> ${maxCritical}` : null].filter(Boolean);
  return parts.length ? parts.join(' , ') : null;
};

export const ThresholdRow = ({ rule, canEdit, onEdit, onReset }: ThresholdRowProps) => {
  const { t } = useTranslation();
  const meta = VITAL_META[rule.vitalType];
  const name = t(meta.labelKey);
  const none = t('vitals.thresholds.none');
  const ranges = [
    { labelKey: 'vitals.thresholds.normal', text: formatRange(rule.minNormal, rule.maxNormal) },
    { labelKey: 'vitals.thresholds.critical', text: criticalText(rule) },
  ];
  return (
    <li className="py-3 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="font-medium text-gray-900">
          {name} <span className="text-xs text-gray-500">{meta.unitKey ? t(meta.unitKey) : meta.unit}</span>
        </p>
        <dl className="text-sm text-gray-700">
          {ranges.map((range) => (
            <div key={range.labelKey} className="flex gap-2">
              <dt className="text-gray-500">{t(range.labelKey)}</dt>
              <dd dir={range.text ? 'ltr' : undefined}>{range.text ?? none}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-1 flex flex-wrap gap-2 text-xs">
          <span className={`px-2 py-0.5 rounded-md ${rule.source === 'custom' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-gray-700'}`}>
            {t(rule.source === 'custom' ? 'vitals.thresholds.custom' : 'vitals.thresholds.default')}
          </span>
          {!rule.alertEnabled && <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800">{t('vitals.thresholds.alertsOff')}</span>}
        </p>
      </div>
      {canEdit && (
        <div className="flex gap-4 text-sm">
          <button type="button" onClick={onEdit} aria-label={t('vitals.thresholds.editName', { name })} className="text-blue-700 underline">
            {t('vitals.thresholds.edit')}
          </button>
          {rule.source === 'custom' && (
            <button type="button" onClick={onReset} aria-label={t('vitals.thresholds.resetName', { name })} className="text-blue-700 underline">
              {t('vitals.thresholds.reset')}
            </button>
          )}
        </div>
      )}
    </li>
  );
};
