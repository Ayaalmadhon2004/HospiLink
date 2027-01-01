import { useTranslation } from 'react-i18next';
import { FileText, Download } from 'lucide-react';
import { api } from '../../services/api';
import type { PatientReport } from '../../types/patient';
import { formatDate } from '../../utils/datetime';

const BLOB_LIFETIME_MS = 60_000;

const saveBlob = (blobUrl: string, fileName: string): void => {
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  link.click();
};

// /uploads is protected: fetch the file with auth (Bearer/cookie) and show it as a blob URL.
const openReportFile = async ({ fileUrl, fileName }: PatientReport): Promise<void> => {
  // Opened before the first await: a window opened after one is no longer "the click" and gets blocked.
  const tab = window.open('', '_blank');
  if (tab) tab.opener = null;
  try {
    // Trailing "/api" or "/api/" is dropped: "https://h/api" -> "https://h"; "https://h/apis" is unchanged.
    // https://regex101.com/?flavor=javascript&regex=%5C%2Fapi%5C%2F%3F%24&flags=gm&testString=https%3A%2F%2Fh%2Fapi%0Ahttps%3A%2F%2Fh%2Fapi%2F%0Ahttps%3A%2F%2Fh%2Fapis
    const base = String(api.defaults.baseURL ?? '').replace(/\/api\/?$/, '');
    const res = await api.get(`${base}${fileUrl}`, { responseType: 'blob' });
    const blobUrl = URL.createObjectURL(res.data as Blob);
    if (tab) tab.location.replace(blobUrl);
    else saveBlob(blobUrl, fileName); // pop-ups blocked outright: hand the file over as a download
    setTimeout(() => URL.revokeObjectURL(blobUrl), BLOB_LIFETIME_MS);
  } catch (error: unknown) {
    tab?.close();
    throw error;
  }
};

interface Props {
  reports: PatientReport[];
  loading: boolean;
  failed: boolean;
  onOpenError: (message: string) => void;
}

export const ReportsSection = ({ reports, loading, failed, onOpenError }: Props) => {
  const { t } = useTranslation();
  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-6">
      <h2 className="text-lg font-bold text-hospital-navy mb-4 flex items-center gap-2">
        <FileText size={20} className="text-medical-teal" aria-hidden="true" />
        {t('patientDetail.reports', { count: reports.length })}
      </h2>

      {loading ? (
        <div className="text-clinic-text/70 text-sm">{t('patientDetail.loadingReports')}</div>
      ) : failed ? (
        <p role="alert" className="text-red-700 text-sm">{t('patientDetail.reportsError')}</p>
      ) : reports.length === 0 ? (
        <p className="text-clinic-text/70 text-sm">{t('patientDetail.noReports')}</p>
      ) : (
        <ul className="space-y-2" aria-label={t('patientDetail.reportsLabel')}>
          {reports.map((report) => (
            <li key={report.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition">
              <FileText size={16} className="text-medical-teal" aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-clinic-text truncate">{report.fileName}</p>
                <p className="text-xs text-clinic-text/70">
                  <time dateTime={report.createdAt}>
                    {formatDate(report.createdAt)}
                  </time>
                  {' • '}
                  {report.fileType.split('/')[1].toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => { openReportFile(report).catch(() => onOpenError(t('patientDetail.openReportError'))); }}
                className="text-medical-teal hover:underline text-sm flex items-center gap-1"
                aria-label={t('patientDetail.viewReport', { name: report.fileName })}
              >
                <Download size={14} aria-hidden="true" />
                {t('patientDetail.view')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
