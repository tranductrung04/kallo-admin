import React from 'react';
import { AlertTriangle, Home, RotateCw } from 'lucide-react';
import { LANG_STORAGE_KEY, resolveInitialLocale, translate } from '../utils/i18n';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    window.location.assign('/dashboard');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let storedLang: string | null = null;
    try {
      storedLang = window.localStorage.getItem(LANG_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    const lang = resolveInitialLocale(storedLang);
    return (
      <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl bg-surface-container-lowest border border-outline-variant/45 p-8 text-center shadow-xl">
          <div className="w-12 h-12 mx-auto mb-4 rounded-2xl bg-error-container text-error flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-extrabold text-on-surface">
            {translate(lang, 'err.renderBoundaryTitle')}
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-on-surface-variant leading-relaxed">
            {translate(lang, 'err.renderBoundaryDesc')}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleGoHome}
              className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-xl border border-outline-variant/60 bg-surface text-on-surface text-xs font-bold hover:bg-surface-container transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              {translate(lang, 'notFound.goHome')}
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-5 h-10 rounded-xl bg-primary text-white text-xs font-bold hover:opacity-95 transition-opacity cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
              {translate(lang, 'err.reloadPage')}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
