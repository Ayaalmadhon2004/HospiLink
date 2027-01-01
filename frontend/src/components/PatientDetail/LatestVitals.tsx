import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Activity } from 'lucide-react';
import { getVitals } from '../../services/vitalsService';
import { formatDate, formatTime } from '../../utils/datetime';
import { useThresholds } from '../../hooks/useThresholds';
import { RangesNotice } from '../Vitals/RangesNotice';
import { readingTiles } from '../Vitals/readingTiles';
import { STATUS_TEXT } from '../Vitals/statusStyles';

/** The patient's newest reading, with the way into the vitals monitor. */
export const LatestVitals = ({ patientId, department }: { patientId: string; department: string }) => {
  const { t } = useTranslation();
  const { data, isPending, isError } = useQuery({
    queryKey: ['vitals', 'latest', patientId],
    queryFn: async () => (await getVitals({ patientId, limit: 1 })).data?.[0] ?? null,
  });

  const { rules, failed, retry } = useThresholds([department]);
  const departmentRules = rules.get(department);
  const tiles = data ? readingTiles(data, departmentRules, data.alertType) : [];

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
      <h2 className="text-lg font-bold text-hospital-navy mb-4 flex items-center gap-2">
        <Activity size={20} className="text-purple-500" aria-hidden="true" />
        {t('patientDetail.vitals')}
      </h2>
      {isPending ? (
        <p className="text-clinic-text/70 text-sm" role="status">{t('common.loading')}</p>
      ) : isError ? (
        <p className="text-red-600 text-sm" role="alert">{t('patientDetail.vitalsError')}</p>
      ) : data ? (
        <>
          {data.isCritical && <p className="text-red-700 text-sm font-semibold mb-2">{t('vitals.critical')}</p>}
          {!departmentRules && <RangesNotice failed={failed} onRetry={retry} />}
          <dl className="space-y-1 text-sm">
            {tiles.map((tile) => tile.value !== null && tile.status && (
              <div key={tile.id} className="flex justify-between gap-2" data-status={tile.status}>
                <dt className="text-clinic-text/70">{t(tile.labelKey)}</dt>
                <dd className={`font-medium ${STATUS_TEXT[tile.status]}`}>
                  {tile.status !== 'normal' && <span className="text-xs me-2">{t(`vitals.status.${tile.status}`)}</span>}
                  <span dir="ltr">{tile.value}</span> <span className="text-clinic-text/70">{tile.unitKey ? t(tile.unitKey) : tile.unit}</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-clinic-text/70 mt-2">
            <time dateTime={data.recordedAt}>{formatDate(data.recordedAt)} {formatTime(data.recordedAt, { timeStyle: 'short' })}</time>
          </p>
        </>
      ) : (
        <p className="text-clinic-text/70 text-sm">{t('vitals.page.empty')}</p>
      )}
      <Link to={`/vitals?patient=${patientId}`} className="inline-block mt-3 text-sm text-medical-teal font-medium hover:underline">
        {t('patientDetail.openVitals')}
      </Link>
    </section>
  );
};
