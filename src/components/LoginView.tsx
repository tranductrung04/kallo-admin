import React, { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Moon,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react';
import { AuthUserProfile, kalloApi } from '../api/client';
import { KALLO_ASSETS } from '../constants/assets';
import { useI18n } from '../contexts/LanguageContext';
import { formatDisplayError } from '../utils/errorMessage';
import { ThemeMode } from '../utils/theme';
import { LanguageToggle } from './LanguageToggle';
import { SafeImage } from './SafeImage';

interface LoginViewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onLoginSuccess: (token: string, user: AuthUserProfile, refreshToken?: string) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ theme, onToggleTheme, onLoginSuccess, onNotify }) => {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);

  const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);

  const formatApiError = (err: unknown): string => formatDisplayError(err, t, { isLogin: true });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();

    if (!trimmed || !password.trim()) {
      setErrorMessage(t('login.errMissing'));
      return;
    }

    if (!isValidEmail(trimmed)) {
      setErrorMessage(t('login.errInvalidEmail'));
      return;
    }

    if (password.length < 8) {
      setErrorMessage(t('login.errShortPassword'));
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);
    try {
      const res = await kalloApi.login({ email: trimmed, password });
      onNotify('success', t('login.successTitle'), t('login.successDesc'));
      onLoginSuccess(res.token, res.user, res.refreshToken);
    } catch (err) {
      setErrorMessage(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = resetEmail.trim();
    if (!trimmed) {
      setResetError(t('login.errMissing'));
      return;
    }
    if (!isValidEmail(trimmed)) {
      setResetError(t('login.errInvalidEmail'));
      return;
    }
    setResetError(null);
    try {
      await kalloApi.forgotPassword(trimmed);
      onNotify('info', t('login.resetSentTitle'), t('login.resetSentDesc', { email: trimmed }));
      setForgotOpen(false);
      setResetEmail('');
    } catch (err) {
      const msg = formatDisplayError(err, t);
      setResetError(msg);
      onNotify('error', t('toast.apiError'), msg);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface antialiased selection:bg-primary/10 selection:text-primary relative overflow-x-hidden">
      {/* Subtle Ambient Glow Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[680px] h-[340px] bg-primary/10 rounded-full blur-3xl opacity-60" />
        <div className="absolute -bottom-24 left-1/2 -translate-x-1/2 w-[540px] h-[280px] bg-secondary-container/40 rounded-full blur-3xl opacity-50" />
      </div>

      <div className="fixed top-5 right-5 z-20 flex items-center gap-2">
        <LanguageToggle size="md" />
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
          title={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
          className="w-10 h-10 rounded-xl border border-outline-variant/60 bg-surface-container-lowest/90 hover:bg-surface-container-low text-on-surface-variant hover:text-on-surface flex items-center justify-center shadow-sm transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-[18px] h-[18px] text-amber-400" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>
      </div>

      <main className="relative z-10 min-h-screen w-full flex flex-col justify-center items-center px-4 py-12">
        {/* Centered Login Card */}
        <div className="w-full max-w-[440px] bg-surface-container-lowest rounded-3xl p-8 sm:p-10 shadow-sm hover:shadow-md transition-shadow duration-300 border border-outline-variant/50">
          {/* Brand & Logo */}
          <div className="flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-sm shadow-primary/20 flex items-center justify-center mb-4 transition-transform hover:scale-105 duration-200">
              <SafeImage
                src={KALLO_ASSETS.logo}
                alt="Kallo Admin"
                className="w-full h-full object-cover"
                fallbackIcon="nutrition"
                fallbackClassName="bg-primary text-white"
              />
            </div>
            <div className="flex items-center gap-1.5 justify-center">
              <span className="text-xs font-bold uppercase tracking-wider text-primary dark:text-primary-fixed-dim">
                {t('brand.systemLabel')}
              </span>
            </div>
          </div>

          {/* Header Title & Subtitle */}
          <div className="mt-6 mb-7 text-center">
            <h2 className="text-base font-semibold text-on-surface">{t('login.title')}</h2>
            <p className="mt-1 text-xs sm:text-sm text-outline leading-relaxed">{t('login.subtitle')}</p>
          </div>

          {errorMessage && (
            <div
              id="error-banner"
              role="alert"
              className="mb-5 flex items-start gap-3 rounded-xl bg-error-container border border-error/25 px-4 py-3 text-on-error-container"
            >
              <ShieldAlert className="w-5 h-5 text-error shrink-0 mt-0.5" />
              <div className="flex-1 text-[13px] font-medium leading-snug">{errorMessage}</div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-on-error-container/70 hover:text-on-error-container cursor-pointer"
                aria-label={t('login.closeAlert')}
              >
                <X className="w-[18px] h-[18px]" />
              </button>
            </div>
          )}

          {/* Form Section */}
          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            {/* Email Field */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-on-surface" htmlFor="admin-email">
                {t('login.emailLabel')} <span className="text-error dark:text-red-400">*</span>
              </label>
              <div className="relative flex items-center">
                <Mail className="w-[18px] h-[18px] text-outline absolute left-3.5 pointer-events-none" />
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="admin@example.com"
                  className="w-full h-11 pl-10 pr-3.5 bg-surface hover:bg-surface-container-low focus:bg-surface-container-low text-on-surface text-sm rounded-xl border border-outline-variant/60 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-on-surface" htmlFor="admin-password">
                {t('login.passwordLabel')} <span className="text-error dark:text-red-400">*</span>
              </label>
              <div className="relative flex items-center">
                <Lock className="w-[18px] h-[18px] text-outline absolute left-3.5 pointer-events-none" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="••••••••••••"
                  className="w-full h-11 pl-10 pr-10 bg-surface hover:bg-surface-container-low focus:bg-surface-container-low text-on-surface text-sm rounded-xl border border-outline-variant/60 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
                  className="absolute right-3 text-outline hover:text-on-surface transition-colors p-1 cursor-pointer"
                >
                  {showPassword ? <Eye className="w-[18px] h-[18px]" /> : <EyeOff className="w-[18px] h-[18px]" />}
                </button>
              </div>
            </div>

            {/* Forgot Password */}
            <div className="flex items-center justify-end pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setResetEmail(email);
                  setResetError(null);
                  setForgotOpen(true);
                }}
                className="text-primary dark:text-primary-fixed-dim font-semibold hover:underline cursor-pointer"
              >
                {t('login.forgotPassword')}
              </button>
            </div>

            {/* Submit Button */}
            <div className="pt-3">
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-primary-container hover:bg-primary active:scale-[0.99] text-white font-semibold text-sm shadow-sm hover:shadow transition-all duration-150 flex items-center justify-center gap-2 disabled:opacity-75 disabled:cursor-wait cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-[18px] h-[18px] animate-spin" />
                    <span>{t('login.submitting')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('login.submit')}</span>
                    <ArrowRight className="w-[18px] h-[18px]" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </main>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 dark:bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest border border-outline-variant/40 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-extrabold text-on-surface">{t('login.resetTitle')}</h3>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="p-1 rounded-lg text-on-surface-variant hover:bg-surface-container cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[13px] text-on-surface-variant leading-relaxed mb-4">
              {t('login.resetDesc')}
            </p>
            <form onSubmit={handleResetSubmit} noValidate className="space-y-4">
              {resetError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl bg-error-container border border-error/25 px-3.5 py-2.5 text-on-error-container text-xs font-medium"
                >
                  <ShieldAlert className="w-4 h-4 text-error shrink-0 mt-0.5" />
                  <span className="flex-1 leading-snug">{resetError}</span>
                </div>
              )}
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => {
                  setResetEmail(e.target.value);
                  if (resetError) setResetError(null);
                }}
                placeholder="admin@kallo.vn"
                className="w-full h-11 px-3.5 rounded-xl border border-outline-variant text-sm focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
              />
              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setResetError(null);
                    setForgotOpen(false);
                  }}
                  className="px-4 h-10 rounded-xl border border-outline-variant text-sm font-semibold text-on-surface-variant hover:bg-surface-container cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 h-10 rounded-xl bg-primary text-white text-sm font-bold hover:opacity-95 cursor-pointer"
                >
                  {t('login.resetSubmit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
