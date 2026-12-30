import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Activity } from 'lucide-react';
import { getVitals } from '../../services/vitalsService';
import { formatDate, formatTime } from '../../utils/datetime';

/** The patient's newest reading, with the way into the vitals monitor. */
export const LatestVitals = ({ patientId }: { patientId: string }) => {
  const { t } = useTranslation();
  const { data, isPending, isError } = useQuery({
    queryKey: ['vitals', 'latest', patientId],
    queryFn: async () => (await getVitals({ patientId, limit: 1 })).data?.[0] ?? null,
  });

  const rows: ReadonlyArray<[string, string | number | null | undefined, string]> = data
    ? [
        [t('vitals.heartRate'), data.heartRate, t('vitals.units.bpm')],
        [t('vitals.bloodPressure'), data.systolicBP && data.diastolicBP ? `${data.systolicBP}/${data.diastolicBP}` : null, t('vitals.units.mmHg')],
        [t('vitals.spO2'), data.spO2, '%'],
        [t('vitals.temperature'), data.temperature, '°C'],
        [t('vitals.respiratoryRate'), data.respiratoryRate, t('vitals.units.perMin')],
      ]
    : [];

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
          <dl className="space-y-1 text-sm">
            {rows.filter(([, value]) => value !== null && value !== undefined).map(([label, value, unit]) => (
              <div key={label} className="flex justify-between">
                <dt className="text-clinic-text/70">{label}</dt>
                <dd className="font-medium text-clinic-text">{value} <span className="text-clinic-text/70">{unit}</span></dd>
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
