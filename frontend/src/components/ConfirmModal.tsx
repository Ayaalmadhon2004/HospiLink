// components/ConfirmModal.tsx
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Loader2, AlertTriangle } from 'lucide-react';
import type { ConfirmModalProps } from './Form/types';
import { useDialogFocus } from '../hooks/useDialogFocus';

export const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  confirmingLabel,
  cancelLabel,
  tone = 'danger',
}: ConfirmModalProps) => {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const titleId = useId();
  const dialogRef = useDialogFocus(confirming ? undefined : onClose);

  if (!isOpen) return null;

  const toneColors = {
    danger: 'bg-red-600 hover:bg-red-700 focus:ring-red-500',
    primary: 'bg-hospital-navy hover:bg-hospital-navy/90 focus:ring-hospital-navy',
    neutral: 'bg-teal-700 hover:bg-teal-800 focus:ring-teal-500',
  };

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      await onConfirm();
      onClose();
    } catch {
      // Errors are surfaced by the caller's onConfirm handler
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div
      className="motion-overlay fixed inset-0 bg-hospital-navy/50 flex items-center justify-center z-50 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !confirming) onClose();
      }}
    >
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className="motion-panel bg-white rounded-2xl w-full max-w-md shadow-xl p-6">
        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-xl ${tone === 'danger' ? 'bg-red-50' : 'bg-slate-50'}`}>
            <AlertTriangle
              size={24}
              className={tone === 'danger' ? 'text-red-600' : 'text-slate-600'}
            />
          </div>
          <div className="flex-1">
            <h3 id={titleId} className="text-lg font-bold text-hospital-navy">{title}</h3>
            <div className="text-sm text-clinic-text/70 mt-1">{message}</div>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-100 rounded-lg transition"
            disabled={confirming}
            aria-label={t('common.close')}
          >
            <X size={18} className="text-clinic-text/40" />
          </button>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 bg-slate-100 text-clinic-text px-4 py-2.5 rounded-xl hover:bg-slate-200 transition font-medium"
            disabled={confirming}
          >
            {cancelLabel ?? t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={confirming}
            className={`flex-1 text-white px-4 py-2.5 rounded-xl transition font-medium disabled:opacity-50 flex items-center justify-center gap-2 ${toneColors[tone]}`}
          >
            {confirming ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                {confirmingLabel ?? t('common.confirming')}
              </>
            ) : (
              (confirmLabel ?? t('common.confirm'))
            )}
          </button>
        </div>
      </div>
    </div>
  );
};