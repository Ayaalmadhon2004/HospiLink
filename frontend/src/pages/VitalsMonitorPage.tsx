import { PageSkeleton } from '../components/Skeleton';
import { ExportMenu } from '../components/Export/ExportMenu';
// pages/VitalsMonitorPage.tsx
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Activity, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { getErrorMessage } from '../types/api';
import type { RecordVitalsInput } from '../types/vitals';
import { VitalsCard } from '../components/Vitals/VitalsCard';
import { AlertsPanel } from '../components/Vitals/AlertsPanel';
import { PatientSelector } from '../components/Vitals/PatientSelector';
import { RecordVitalsForm } from '../components/Vitals/RecordVitalsForm';
import { VitalsCharts } from '../components/Vitals/VitalsCharts';
import { ThresholdsModal } from '../components/Vitals/ThresholdsModal';
import { useVitalsMonitor } from '../hooks/useVitalsMonitor';
import { ErrorBanner } from '../components/Dashboard/Overview/StatusBlocks';

export const VitalsMonitorPage = () => {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const selectedPatient = params.get('patient') ?? '';
  const setSelectedPatient = (id: string): void => setParams(id ? { patient: id } : {}, { replace: true });
  const [showForm, setShowForm] = useState(false);
  const [showThresholds, setShowThresholds] = useState(false);
  const { patients, patientsLoading, alerts, alertsFailed, alertsPending, history, refreshing, refresh, record } = useVitalsMonitor(selectedPatient);

  const latest = history[0];
  const department = patients.find((p) => p.id === selectedPatient)?.department ?? history.find((v) => v.patient?.department)?.patient?.department;

  const handleRefresh = async (): Promise<void> => {
    if (!(await refresh())) toast.error(t('vitals.page.patientsError'));
  };

  const handleSubmit = (reading: Omit<RecordVitalsInput, 'patientId'>): void => {
    record.mutate(
      { patientId: selectedPatient, ...reading },
      {
        onSuccess: () => {
          setShowForm(false);
          toast.success(t('vitals.page.recorded'));
        },
        onError: (err: unknown) => toast.error(getErrorMessage(err, '') || t('vitals.page.recordError')),
      },
    );
  };

  if (patientsLoading) {
    return <PageSkeleton label={t('vitals.page.loading')} />;
  }

  return (
    <div>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h1 className="lg:sr-only text-2xl font-bold text-hospital-navy flex items-center gap-2">
            <Activity size={28} className="text-medical-teal" aria-hidden="true" />
            {t('vitals.page.title')}
          </h1>
          <p className="text-clinic-text/70 text-sm">{t('vitals.page.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportMenu type="vitals" />
          <button
            type="button"
            onClick={() => setShowThresholds(true)}
            className="flex items-center gap-2 bg-white text-clinic-text px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition shadow-sm"
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            {t('vitals.thresholds.open')}
          </button>
          <button
            onClick={() => void handleRefresh()}
            className="flex items-center gap-2 bg-white text-clinic-text px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition shadow-sm"
            disabled={refreshing}
            aria-label={t('vitals.page.refreshLabel')}
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
            {t('staff.refresh')}
          </button>
        </div>
      </div>

      {showThresholds && (
        <ThresholdsModal initialDepartment={department} departments={patients.map((p) => p.department)} onClose={() => setShowThresholds(false)} />
      )}

      <div className="mb-6">
        {alertsFailed ? (
          <ErrorBanner message={t('vitals.alertsError')} onRetry={() => void handleRefresh()} />
        ) : (
          !alertsPending && <AlertsPanel alerts={alerts} />
        )}
      </div>

      <PatientSelector
        patients={patients}
        selectedId={selectedPatient}
        onSelect={setSelectedPatient}
        formOpen={showForm}
        onToggleForm={() => setShowForm((open) => !open)}
      />

      {showForm && selectedPatient && (
        <RecordVitalsForm submitting={record.isPending} department={department} onSubmit={handleSubmit} onCancel={() => setShowForm(false)} />
      )}

      {latest && (
        <div className="mb-6">
          <VitalsCard
            heartRate={latest.heartRate}
            systolicBP={latest.systolicBP}
            diastolicBP={latest.diastolicBP}
            spO2={latest.spO2}
            temperature={latest.temperature}
            respiratoryRate={latest.respiratoryRate}
            recordedAt={latest.recordedAt}
            isCritical={latest.isCritical}
            alertType={latest.alertType}
            department={department}
          />
        </div>
      )}

      {selectedPatient && history.length === 0 && !showForm && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center mb-6">
          <Activity size={48} className="text-clinic-text/20 mx-auto mb-3" aria-hidden="true" />
          <div className="text-clinic-text/70 font-medium">{t('vitals.page.empty')}</div>
          <button onClick={() => setShowForm(true)} className="mt-3 text-medical-teal hover:underline text-sm">
            {t('vitals.page.recordFirst')}
          </button>
        </div>
      )}

      {history.length > 1 && <VitalsCharts history={history} />}
    </div>
  );
};
