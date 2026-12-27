import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export const CrisisDispatchCard = () => {
  const { t } = useTranslation();
  return (
    <section className="bg-white border border-gray-200 rounded-lg p-6" aria-labelledby="crisis-dispatch-heading">
      <h2 id="crisis-dispatch-heading" className="text-base font-semibold text-gray-900 mb-2">{t('dashboard.crisisDispatch')}</h2>
      <p className="text-gray-500 text-sm mb-4">{t('dashboard.crisisDispatchText')}</p>
      <Link
        to="/dispatch"
        className="block w-full bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 text-white py-2 rounded-lg transition text-sm font-medium text-center"
        aria-label={t('dashboard.openDispatchLabel')}
      >
        {t('dashboard.openDispatch')}
      </Link>
    </section>
  );
};
