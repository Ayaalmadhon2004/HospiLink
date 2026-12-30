// frontend/src/components/Vitals/AlertsPanel.tsx
import { AlertTriangle, Clock, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatTime } from '../../utils/datetime';
import type { VitalAlert } from '../../types/vitals';

interface AlertsPanelProps {
  alerts: readonly VitalAlert[];
}

const ALERT_COLORS: Record<string, string> = {
  HEART_RATE_HIGH: 'text-red-600',
  HEART_RATE_LOW: 'text-orange-600',
  BP_SYSTOLIC_HIGH: 'text-red-600',
  BP_SYSTOLIC_LOW: 'text-orange-600',
  SPO2_LOW: 'text-purple-600',
  TEMPERATURE_HIGH: 'text-red-600',
  TEMPERATURE_LOW: 'text-blue-600',
  default: 'text-red-600',
};

export const AlertsPanel = ({ alerts }: AlertsPanelProps) => {
  const { t } = useTranslation();
  // The API can send a critical reading without a type: show a neutral label, never the raw translation key.
  const alertLabel = (type: string | null | undefined) => t(`vitals.alertTypes.${type || 'UNSPECIFIED'}`, { defaultValue: type || t('vitals.alertTypes.UNSPECIFIED') });
  if (alerts.length === 0) {
    return (
      <div
        className="bg-green-50 border border-green-200 rounded-2xl p-6 text-center"
        role="status"
        aria-live="polite"
      >
        <div className="text-green-600 font-medium flex items-center justify-center gap-2">
          <span className="text-lg" aria-hidden="true">✅</span> {t('vitals.allNormal')}
        </div>
        <div className="text-green-500/60 text-sm mt-1">{t('vitals.noAlerts')}</div>
      </div>
    );
  }

  return (
    <section aria-label={t('vitals.criticalAlerts')} className="space-y-3">
      <h3 className="text-lg font-bold text-hospital-navy flex items-center gap-2">
        <AlertTriangle size={20} className="text-red-600" aria-hidden="true" />
        {t('vitals.criticalAlerts')}
        <span
          className="bg-red-100 text-red-600 px-2 py-0.5 rounded-md text-sm"
          aria-label={t('vitals.criticalAlertsCount', { count: alerts.length })}
        >
          {alerts.length}
        </span>
      </h3>

      <div className="grid gap-3" role="list" aria-label={t('vitals.alertList')}>
        {alerts.map((alert) => (
          <article
            key={alert.id}
            className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start justify-between hover:bg-red-100/50 transition"
            role="listitem"
            aria-label={t('vitals.alertFor', { alert: alertLabel(alert.alertType), name: alert.patient.name })}
          >
            <div className="flex-1 min-w-0 [overflow-wrap:anywhere]">
              <div className={`font-bold ${ALERT_COLORS[alert.alertType] || ALERT_COLORS.default}`}>
                {alertLabel(alert.alertType)}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-sm text-clinic-text/70 mt-1">
                <User size={14} aria-hidden="true" />
                <span>{alert.patient.name}</span>
                <span className="text-clinic-text/70" aria-hidden="true">•</span>
                <span className="font-mono text-xs">{alert.patient.patientCode}</span>
                <span className="text-clinic-text/70" aria-hidden="true">•</span>
                <span>{t(`departments.${alert.patient.department}`, { defaultValue: alert.patient.department })}</span>
              </div>

              <div className="flex gap-4 mt-2 text-xs" role="group" aria-label={t('vitals.readings')}>
                {alert.heartRate !== undefined && alert.heartRate !== null && (
                  <span className="bg-white/60 px-2 py-1 rounded-md">
                    {t('vitals.hrShort')}: <span className="font-bold text-red-600">{alert.heartRate}</span> {t('vitals.units.bpm')}
                  </span>
                )}
                {alert.systolicBP !== undefined && alert.systolicBP !== null && (
                  <span className="bg-white/60 px-2 py-1 rounded-md">
                    {t('vitals.bpShort')}: <span className="font-bold text-red-600">{alert.systolicBP}</span> {t('vitals.units.mmHg')}
                  </span>
                )}
                {alert.spO2 !== undefined && alert.spO2 !== null && (
                  <span dir="ltr" className="bg-white/60 px-2 py-1 rounded-md">
                    SpO₂: <span className="font-bold text-red-600">{alert.spO2}</span>%
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 text-xs text-red-400 whitespace-nowrap">
              <Clock size={14} aria-hidden="true" />
              <time dateTime={alert.recordedAt}>
                {formatTime(alert.recordedAt, { timeStyle: 'medium' })}
              </time>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};