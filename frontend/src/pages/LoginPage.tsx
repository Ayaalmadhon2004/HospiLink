// frontend/src/pages/Auth/LoginPage.tsx
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { login, resendVerification, verifyTwoFactor } from '../services/authService';
import { getErrorCode, getErrorMessage } from '../types/api';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/authContext';
import { useTranslation } from 'react-i18next';
import { AuthShell } from '../components/AuthShell';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export const LoginPage = () => {
  const { t } = useTranslation();
  useDocumentTitle(t('auth.welcomeBack'));
  const { user } = useAuth();
  // Where PrivateRoute sent us from (a bookmarked or emailed page, or one the session expired on).
  const from = (useLocation().state as { from?: { pathname: string; search: string } } | null)?.from;
  const destination = from ? `${from.pathname}${from.search}` : '/dashboard';
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resent, setResent] = useState(false);
  // Set after a correct password when the account has 2FA; the token lives only in memory.
  const [challenge, setChallenge] = useState<string | null>(null);
  const [useRecovery, setUseRecovery] = useState(false);
  const [secondFactor, setSecondFactor] = useState('');
  const secondFactorRef = useRef<HTMLInputElement>(null);

  // Move focus to the code field when the 2FA step appears (instead of the autoFocus attribute).
  useEffect(() => {
    if (challenge) secondFactorRef.current?.focus();
  }, [challenge, useRecovery]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNeedsVerification(false);
    setResent(false);
    setLoading(true);

    try {
      const data = await login(formData);

      if (data.twoFactorRequired && data.challengeToken) {
        setChallenge(data.challengeToken);
      } else if (data.user) {
        // الجلسة بتنحفظ بكوكي httpOnly (ما في token بالـ localStorage)

        // ✅ توجيه للصفحة المطلوبة أو الـ Dashboard
        window.location.href = destination;
      } else {
        setError(data.message || t('auth.loginFailed'));
      }
    } catch (err: unknown) {
      if (getErrorCode(err) === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true);
        setError(t('auth.emailNotVerified'));
      } else {
        setError(getErrorMessage(err, '') || t('auth.loginFailedCheck'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSecondFactor = async (e: FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setError('');
    setLoading(true);
    try {
      const data = await verifyTwoFactor(challenge, useRecovery ? { recoveryCode: secondFactor } : { code: secondFactor });
      if (data.user) {
        window.location.href = destination;
      } else {
        setError(data.message || t('auth.loginFailed'));
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err, '') || t('auth.loginFailedCheck'));
    } finally {
      setLoading(false);
    }
  };

  const cancelSecondFactor = () => {
    setChallenge(null);
    setSecondFactor('');
    setUseRecovery(false);
    setError('');
  };

  const handleResend = async () => {
    try {
      await resendVerification(formData.email);
    } catch {
      // The endpoint always answers 200; a network failure just leaves the button available.
      return;
    }
    setResent(true);
  };

  // Someone who is already signed in (bookmark, Back button) goes straight to work.
  if (user) return <Navigate to={destination} replace />;

  return (
    <AuthShell>
        <h1 className="lg:sr-only text-lg font-bold text-gray-900 mb-6">HospiLink</h1>

        {challenge ? (
          <>
            <h2 className="text-2xl font-semibold text-gray-900 mb-1">{t('auth.twoFactorTitle')}</h2>
            <p className="text-gray-500 text-sm mb-6">
              {useRecovery ? t('auth.recoveryCodeHint') : t('auth.twoFactorSubtitle')}
            </p>
            {error && (
              <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg mb-4">
                {error}
              </div>
            )}
            <form onSubmit={handleSecondFactor} className="space-y-4">
              <div>
                <label htmlFor="second-factor" className="block text-sm font-medium text-gray-700 mb-1">
                  {useRecovery ? t('auth.recoveryCode') : t('auth.verificationCode')}
                </label>
                <input
                  id="second-factor"
                  ref={secondFactorRef}
                  value={secondFactor}
                  onChange={(e) => setSecondFactor(useRecovery ? e.target.value : e.target.value.replace(/\D/g, ''))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none tracking-widest"
                  inputMode={useRecovery ? 'text' : 'numeric'}
                  autoComplete="one-time-code"
                  maxLength={useRecovery ? 11 : 6}
                  dir="ltr"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-teal-700 text-white py-2.5 rounded-lg hover:bg-teal-800 transition disabled:opacity-50 disabled:cursor-not-allowed font-medium"
              >
                {loading ? t('auth.verifyingCode') : t('auth.verify')}
              </button>
              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  className="text-teal-700 font-medium hover:underline"
                  onClick={() => {
                    setUseRecovery(!useRecovery);
                    setSecondFactor('');
                    setError('');
                  }}
                >
                  {useRecovery ? t('auth.useAuthenticatorCode') : t('auth.useRecoveryCode')}
                </button>
                <button type="button" className="text-gray-600 hover:underline" onClick={cancelSecondFactor}>
                  {t('auth.cancelSignIn')}
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-semibold text-gray-900 mb-1">
              {t('auth.welcomeBack')}
            </h2>
            <p className="text-gray-500 text-sm mb-6">
              {t('auth.signInSubtitle')}
            </p>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg mb-4">
                {error}
                {needsVerification && (
                  <div className="mt-2">
                    {resent ? (
                      <span role="status">{t('auth.verificationResent')}</span>
                    ) : (
                      <button type="button" onClick={handleResend} className="underline font-medium">
                        {t('auth.resendVerification')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-gray-700 mb-1">
                  {t('auth.email')}
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  placeholder="doctor@hospital.com"
                  autoComplete="email"
                  required
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-gray-700 mb-1">
                  {t('auth.password')}
                </label>
                <input
                  id="login-password"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  autoComplete="current-password"
                  required
                />
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="remember-me" className="flex items-center gap-2 cursor-pointer">
                  <input
                    id="remember-me"
                    type="checkbox"
                    checked={formData.rememberMe}
                    onChange={(e) => setFormData({ ...formData, rememberMe: e.target.checked })}
                    className="rounded border-gray-300 text-teal-500 focus:ring-teal-500"
                  />
                  <span className="text-sm text-gray-600">{t('auth.rememberMe')}</span>
                </label>
                <Link to="/forgot-password" className="inline-block py-0.5 text-sm text-teal-700 font-medium hover:underline">
                  {t('auth.forgotPassword')}
                </Link>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-teal-700 text-white py-2.5 rounded-lg hover:bg-teal-800 transition disabled:opacity-50 disabled:cursor-not-allowed font-medium"
              >
                {loading ? t('auth.signingIn') : t('auth.signIn')}
              </button>

              <p className="text-center text-slate-600 mt-6 text-sm">
              {t('auth.noAccount')}{' '}
              <Link to="/signup" className="text-teal-700 font-medium hover:underline">{t('auth.signUp')}</Link>
            </p>
            </form>
          </>
        )}
    </AuthShell>
  );
};
