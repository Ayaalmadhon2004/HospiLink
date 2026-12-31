import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

/** A wrong or outdated address says so instead of silently landing somewhere else. */
export const NotFoundPage = () => {
  const { t } = useTranslation();
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold text-gray-900">{t('notFound.title')}</h1>
      <p className="text-gray-600">{t('notFound.text')}</p>
      <Link to="/dashboard" className="text-teal-700 font-medium hover:underline">{t('sidebar.tabs.Overview')}</Link>
    </div>
  );
};
