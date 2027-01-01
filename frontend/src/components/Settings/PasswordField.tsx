import { Field } from './SettingsParts';
import { INPUT_CLASS } from './settingsStyles';

interface Props {
  id: string;
  label: string;
  value: string;
  autoComplete: 'current-password' | 'new-password';
  maxLength: number;
  hint?: string;
  error?: string;
  onChange: (value: string) => void;
}

export const PasswordField = ({ id, label, value, autoComplete, maxLength, hint, error, onChange }: Props) => {
  const noteId = `${id}-note`;
  const note = error ?? hint;
  return (
    <Field label={label} htmlFor={id}>
      <input
        id={id}
        type="password"
        required
        value={value}
        autoComplete={autoComplete}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? noteId : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={INPUT_CLASS}
      />
      {note && (
        <p id={noteId} role={error ? 'alert' : undefined} className={`mt-1 text-xs ${error ? 'text-red-700' : 'text-gray-600'}`}>
          {note}
        </p>
      )}
    </Field>
  );
};
