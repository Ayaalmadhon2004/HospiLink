import { Heart, Wind, Thermometer, Droplets, Activity, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatTime } from '../../utils/datetime';
import { useThresholds } from '../../hooks/useThresholds';
import { RangesNotice } from './RangesNotice';
import { readingTiles, type ReadingTile, type Readings } from './readingTiles';
import { STATUS_TEXT, STATUS_TILE } from './statusStyles';

const TILE_ICONS: Readonly<Record<ReadingTile['id'], { icon: LucideIcon; color: string }>> = {
  heartRate: { icon: Heart, color: 'text-red-600' },
  bloodPressure: { icon: Activity, color: 'text-blue-500' },
  spO2: { icon: Droplets, color: 'text-cyan-500' },
  temperature: { icon: Thermometer, color: 'text-orange-500' },
  respiratoryRate: { icon: Wind, color: 'text-green-500' },
};

interface VitalsCardProps extends Readings {
  recordedAt?: string;
  isCritical?: boolean;
  alertType?: string | null;
  /** Patient's department: its effective thresholds colour the readings. */
  department?: string;
}

export const VitalsCard = ({ recordedAt, isCritical, alertType, department, ...readings }: VitalsCardProps) => {
  const { t } = useTranslation();
  const { rules, failed, retry } = useThresholds(department ? [department] : []);
  const departmentRules = department ? rules.get(department) : undefined;
  const tiles = readingTiles(readings, departmentRules, alertType);

  return (
    <section
      className={`bg-white rounded-2xl shadow-sm border p-6 ${isCritical ? 'border-red-300 ring-2 ring-red-100' : 'border-slate-200'}`}
      aria-label={t('vitals.currentSigns')}
    >
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-bold text-hospital-navy">{t('vitals.currentVitals')}</h3>
        <div className="flex items-center gap-2">
          {isCritical && (
            <span
              className="bg-red-100 text-red-800 px-3 py-1 rounded-md text-xs font-medium motion-alarm"
              role="alert"
              aria-live="assertive"
            >
              ⚠️ {t('vitals.critical')}
            </span>
          )}
          {recordedAt && (
            <time
              className="text-clinic-text/70 text-sm"
              dateTime={recordedAt}
            >
              {formatTime(recordedAt, { timeStyle: 'medium' })}
            </time>
          )}
        </div>
      </div>

      {!departmentRules && <RangesNotice failed={failed || !department} onRetry={retry} />}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4" role="list" aria-label={t('vitals.readings')}>
        {tiles.map((tile) => {
          const { icon: Icon, color } = TILE_ICONS[tile.id];
          const label = t(tile.labelKey);
          const unit = tile.unitKey ? t(tile.unitKey) : tile.unit;
          const flag = tile.status && tile.status !== 'normal' ? t(`vitals.status.${tile.status}`) : '';
          return (
            <div
              key={tile.id}
              className={`text-center p-4 rounded-xl transition-all ${STATUS_TILE[tile.status ?? 'normal']}`}
              role="listitem"
              data-status={tile.status ?? 'none'}
              aria-label={t('vitals.readingLabel', {
                label,
                value: tile.value ?? t('vitals.noData'),
                unit,
                critical: flag ? `, ${flag}` : '',
              })}
            >
              <div className={`${color} mb-2 flex justify-center`} aria-hidden="true">
                <Icon size={20} />
              </div>
              <div dir="ltr" className={`text-2xl font-bold ${STATUS_TEXT[tile.status ?? 'normal']}`}>{tile.value ?? '—'}</div>
              <div className="text-xs text-clinic-text/70 mt-1">{label}</div>
              <div dir="auto" className="text-xs text-clinic-text/70">{unit}</div>
              {flag && <div className={`text-xs font-semibold mt-1 ${STATUS_TEXT[tile.status ?? 'normal']}`}>{flag}</div>}
            </div>
          );
        })}
      </div>
    </section>
  );
};