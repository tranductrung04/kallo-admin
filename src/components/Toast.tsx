import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X, type LucideIcon } from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastStack: React.FC<ToastStackProps> = ({ toasts, onDismiss }) => {
  const { t } = useI18n();
  if (toasts.length === 0) return null;

  const styleMap: Record<ToastMessage['type'], { wrap: string; Icon: LucideIcon; iconColor: string }> = {
    success: {
      wrap: 'bg-surface-container-lowest border-emerald-200 dark:border-emerald-500/35 text-on-surface',
      Icon: CheckCircle2,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
    },
    error: {
      wrap: 'bg-surface-container-lowest border-error/30 dark:border-red-500/40 text-on-surface',
      Icon: AlertCircle,
      iconColor: 'text-error dark:text-red-400',
    },
    warning: {
      wrap: 'bg-surface-container-lowest border-amber-200 dark:border-amber-500/35 text-on-surface',
      Icon: AlertTriangle,
      iconColor: 'text-amber-600 dark:text-amber-400',
    },
    info: {
      wrap: 'bg-surface-container-lowest border-primary/25 dark:border-primary-fixed-dim/35 text-on-surface',
      Icon: Info,
      iconColor: 'text-primary dark:text-primary-fixed-dim',
    },
  };

  return (
    <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => {
        const st = styleMap[toast.type];
        const ToastIcon = st.Icon;
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-[0_12px_32px_rgba(28,26,36,0.12)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] transition-all ${st.wrap}`}
          >
            <ToastIcon className={`w-5 h-5 shrink-0 mt-0.5 ${st.iconColor}`} />
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-bold leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="text-[12px] text-on-surface-variant mt-0.5 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-on-surface-variant hover:text-on-surface p-0.5 rounded-lg transition-colors"
              aria-label={t('common.closeToast')}
            >
              <X className="w-[18px] h-[18px]" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
