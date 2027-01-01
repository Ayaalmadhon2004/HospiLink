import { useTranslation } from 'react-i18next';

/** Says why values are shown as "not checked": silence would read as "normal". */
export const RangesNotice = ({ failed, onRetry }: { failed: boolean; onRetry: () => void }) => {
  const { t } = useTranslation();
  return (
    <div role={failed ? 'alert' : 'status'} className="mb-3 flex flex-wrap items-center gap-2 text-sm text-amber-800">
      <span>{t(failed ? 'vitals.ranges.unavailable' : 'vitals.ranges.checking')}</span>
      {failed && (
        <button type="button" onClick={onRetry} className="underline font-medium">
          {t('vitals.ranges.retry')}
        </button>
      )}
    </div>
  );
};
