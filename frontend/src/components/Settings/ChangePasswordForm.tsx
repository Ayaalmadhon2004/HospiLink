import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { changePassword } from '../../services/authService';
import { getErrorCode, getErrorMessage } from '../../types/api';
import { PasswordField } from './PasswordField';
import { FIELD_GRID } from './settingsStyles';

// The same limits as signup and password reset (validators/auth.validator.ts).
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;
const WRONG_CURRENT = 'INCORRECT_PASSWORD';

const EMPTY = { current: '', next: '', confirm: '' };
type Values = typeof EMPTY;
type Problem = { field: keyof Values | 'form'; message: string };

/** Change your own password. This device stays signed in; every other session is signed out by the server. */
export const ChangePasswordForm = ({ email }: { email: string }) => {
  const { t } = useTranslation();
  const uid = useId();
  const [values, setValues] = useState<Values>(EMPTY);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [saving, setSaving] = useState(false);

  const check = (): Problem | null => {
    if (values.next.length < PASSWORD_MIN_LENGTH) return { field: 'next', message: t('auth.passwordTooShort') };
    if (values.next !== values.confirm) return { field: 'confirm', message: t('auth.passwordsMismatch') };
    return null;
  };

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const invalid = check();
    setProblem(invalid);
    if (invalid) return;
    setSaving(true);
    try {
      await changePassword(values.current, values.next);
      setValues(EMPTY);
      toast.success(t('settings.password.saved'));
    } catch (err: unknown) {
      const field = getErrorCode(err) === WRONG_CURRENT ? 'current' : 'form';
      setProblem({ field, message: getErrorMessage(err, t('errors.unexpectedError')) });
    } finally {
      setSaving(false);
    }
  };

  const bind = (field: keyof Values) => ({
    id: `${uid}-${field}`,
    value: values[field],
    error: problem?.field === field ? problem.message : undefined,
    onChange: (value: string) => {
      setValues((previous) => ({ ...previous, [field]: value }));
      setProblem(null);
    },
  });

  return (
    <form onSubmit={(e) => void handleSubmit(e)} noValidate aria-labelledby={`${uid}-title`} className="space-y-3">
      <div>
        <h3 id={`${uid}-title`} className="font-medium text-gray-800">{t('settings.password.title')}</h3>
        <p className="text-sm text-gray-600">{t('settings.password.description')}</p>
      </div>
      {/* Lets a password manager file the new password under the right account. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <div className={FIELD_GRID}>
        <PasswordField label={t('settings.password.current')} autoComplete="current-password" maxLength={PASSWORD_MAX_LENGTH} {...bind('current')} />
        <PasswordField label={t('auth.newPassword')} autoComplete="new-password" maxLength={PASSWORD_MAX_LENGTH} hint={t('auth.passwordHint')} {...bind('next')} />
        <PasswordField label={t('auth.confirmPassword')} autoComplete="new-password" maxLength={PASSWORD_MAX_LENGTH} {...bind('confirm')} />
      </div>
      {problem?.field === 'form' && <p role="alert" className="text-sm text-red-700">{problem.message}</p>}
      <button
        type="submit"
        disabled={saving || !values.current || !values.next || !values.confirm}
        className="px-6 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50 transition"
      >
        {saving ? t('common.saving') : t('settings.password.submit')}
      </button>
    </form>
  );
};
