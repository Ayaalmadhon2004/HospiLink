import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface Props {
  progress: number;
  disabled: boolean;
  onCommit: (value: number) => Promise<void>;
}

/** Triage progress control. The value follows the pointer locally and is saved once, when it is released. */
export const ProgressSlider = ({ progress, disabled, onCommit }: Props) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<number | null>(null);
  const value = draft ?? progress;
  // Disabling the input while saving blurs it, which must not save the same value a second time.
  const saving = useRef(false);

  const commit = async () => {
    if (draft === null || saving.current) return;
    saving.current = true;
    if (draft !== progress) await onCommit(draft);
    saving.current = false;
    setDraft(null);
  };

  return (
    <div className="mt-4 pt-4 border-t border-gray-100">
      <div className="flex items-center gap-3">
        <span className="text-xs text-gray-500">{t('incidents.updateProgress')}</span>
        <input
          aria-label={t('incidents.updateProgress')}
          type="range"
          min="0"
          max="100"
          value={value}
          onChange={(e) => setDraft(Number(e.target.value))}
          onPointerUp={() => void commit()}
          onKeyUp={() => void commit()}
          onBlur={() => void commit()}
          disabled={disabled}
          className="flex-1 h-6 py-2 bg-clip-content bg-gray-200 rounded-lg appearance-none cursor-pointer accent-hospital-navy"
        />
        <span className="text-xs font-medium text-gray-700 w-8">{value}%</span>
      </div>
    </div>
  );
};
