import { AlertTriangle, ArrowLeft, Home } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../contexts/LanguageContext';

interface NotFoundViewProps {
  mode?: 'not-found' | 'error';
  title?: string;
  description?: string;
  onGoHome?: () => void;
}

export function NotFoundView({
  mode = 'not-found',
  title,
  description,
  onGoHome,
}: NotFoundViewProps) {
  const { t } = useI18n();
  const navigate = useNavigate();

  const isError = mode === 'error';
  const resolvedTitle = title ?? (isError ? t('notFound.errorTitle') : t('notFound.title'));
  const resolvedDesc = description ?? (isError ? t('notFound.errorDesc') : t('notFound.desc'));

  const handleGoHome = () => {
    if (onGoHome) {
      onGoHome();
      return;
    }
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-3xl bg-surface-container-lowest border border-outline-variant/45 p-8 sm:p-10 text-center shadow-xl">
        {isError ? (
          <div className="w-14 h-14 mx-auto mb-5 rounded-2xl flex items-center justify-center bg-error-container text-error">
            <AlertTriangle className="w-7 h-7" />
          </div>
        ) : (
          <img
            src="/not-found.png"
            alt={t('notFound.title')}
            className="w-28 h-28 mx-auto mb-5 rounded-full object-cover shadow-md"
          />
        )}

        {!isError && (
          <div className="inline-flex items-center px-3 py-1 rounded-full bg-surface-container-high text-on-surface-variant text-xs font-extrabold tracking-widest uppercase mb-3">
            {t('notFound.code')}
          </div>
        )}

        <h1 className="text-xl sm:text-2xl font-extrabold text-on-surface">
          {resolvedTitle}
        </h1>

        <p className="mt-2.5 text-sm text-on-surface-variant leading-relaxed">
          {resolvedDesc}
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-xl border border-outline-variant/60 bg-surface text-on-surface text-xs font-bold hover:bg-surface-container transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('notFound.goBack')}
          </button>
          <button
            type="button"
            onClick={handleGoHome}
            className="inline-flex items-center justify-center gap-2 px-5 h-10 rounded-xl bg-primary text-white text-xs font-bold hover:opacity-95 transition-opacity cursor-pointer"
          >
            <Home className="w-4 h-4" />
            {t('notFound.goHome')}
          </button>
        </div>
      </div>
    </div>
  );
}
