import { useTranslation } from 'react-i18next';

export const ErrorBanner = ({ message, onRetry }: { message: string; onRetry: () => void }) => {
  const { t } = useTranslation();
  return (
    <div
      className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center justify-between"
      role="alert"
      aria-live="polite"
    >
      <span className="text-sm font-medium">{message}</span>
      <button
        onClick={onRetry}
        className="text-sm font-semibold underline hover:no-underline focus:outline-none focus:ring-2 focus:ring-red-500 rounded px-2"
        aria-label={t('dashboard.retryLabel')}
      >
        {t('common.retry')}
      </button>
    </div>
  );
};

export const EmptyState = ({ message }: { message: string }) => (
  <div className="text-center py-6 text-gray-500">
    <p className="text-sm">{message}</p>
  </div>
);
