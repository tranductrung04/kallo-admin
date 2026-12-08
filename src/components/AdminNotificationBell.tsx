import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  BellOff,
  CheckCheck,
  ClipboardCheck,
  Droplets,
  Loader2,
  Megaphone,
  MessageSquare,
  RefreshCw,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';
import { NotificationItem, NotificationType, RouteId } from '../types/kallo';
import { formatRelativeTime } from '../utils/notificationHelpers';

interface AdminNotificationBellProps {
  notifications: NotificationItem[];
  unreadCount: number;
  nextCursor: string | null;
  loading: boolean;
  loadingMore: boolean;
  unreadOnly: boolean;
  onOpen: () => void;
  onRefresh: () => void;
  onFilterChange: (unreadOnly: boolean) => void;
  onLoadMore: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDelete: (id: string) => void;
  onNavigate: (route: RouteId) => void;
}

function getTypeVisual(type: NotificationType): {
  icon: React.ReactNode;
  bgCls: string;
  textCls: string;
} {
  switch (type) {
    case 'FOOD_SUBMISSION_APPROVED':
      return {
        icon: <ClipboardCheck className="w-4 h-4" />,
        bgCls: 'bg-emerald-50 dark:bg-emerald-500/15',
        textCls: 'text-emerald-600 dark:text-emerald-400',
      };
    case 'FOOD_SUBMISSION_REJECTED':
      return {
        icon: <ClipboardCheck className="w-4 h-4" />,
        bgCls: 'bg-error-container/70',
        textCls: 'text-error dark:text-red-400',
      };
    case 'BADGE_EARNED':
      return {
        icon: <Award className="w-4 h-4" />,
        bgCls: 'bg-amber-50 dark:bg-amber-500/15',
        textCls: 'text-amber-600 dark:text-amber-400',
      };
    case 'CALORIE_OVER':
      return {
        icon: <AlertTriangle className="w-4 h-4" />,
        bgCls: 'bg-error-container/70',
        textCls: 'text-error dark:text-red-400',
      };
    case 'WATER_REMINDER':
      return {
        icon: <Droplets className="w-4 h-4" />,
        bgCls: 'bg-sky-50 dark:bg-sky-500/15',
        textCls: 'text-sky-600 dark:text-sky-400',
      };
    case 'MEAL_REMINDER':
      return {
        icon: <Utensils className="w-4 h-4" />,
        bgCls: 'bg-tertiary-fixed/70',
        textCls: 'text-tertiary',
      };
    case 'FRIEND_REQUEST':
    case 'FRIEND_OVERTAKE':
      return {
        icon: <Users className="w-4 h-4" />,
        bgCls: 'bg-secondary-fixed',
        textCls: 'text-primary dark:text-primary-fixed-dim',
      };
    case 'CHAT_REPLY':
      return {
        icon: <MessageSquare className="w-4 h-4" />,
        bgCls: 'bg-primary-fixed/60',
        textCls: 'text-primary dark:text-primary-fixed-dim',
      };
    case 'SYSTEM':
    default:
      return {
        icon: <Megaphone className="w-4 h-4" />,
        bgCls: 'bg-primary-fixed/70',
        textCls: 'text-primary dark:text-primary-fixed-dim',
      };
  }
}

export const AdminNotificationBell: React.FC<AdminNotificationBellProps> = ({
  notifications,
  unreadCount,
  nextCursor,
  loading,
  loadingMore,
  unreadOnly,
  onOpen,
  onRefresh,
  onFilterChange,
  onLoadMore,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onNavigate,
}) => {
  const { lang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      onOpen();
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t('bell.buttonAria')}
        title={t('bell.buttonAria')}
        className="relative w-9 h-9 rounded-xl border border-outline-variant/50 bg-surface-container-low hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
      >
        <Bell className="w-[18px] h-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-error text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-xs">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t('bell.title')}
          className="absolute right-0 top-12 w-[380px] max-w-[92vw] rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-2xl z-40 overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-outline-variant/30 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-extrabold text-on-surface">{t('bell.title')}</h3>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[10px] font-extrabold tabular-nums">
                    {t('bell.unreadBadge', { count: unreadCount })}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={loading}
                  aria-label={t('bell.refreshAria')}
                  title={t('bell.refreshAria')}
                  className="w-7 h-7 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  disabled={unreadCount === 0}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-primary dark:text-primary-fixed-dim hover:bg-primary-fixed/30 disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>{t('bell.markAllRead')}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onFilterChange(false)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  !unreadOnly
                    ? 'bg-primary text-white shadow-xs'
                    : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t('bell.filterAll')}
              </button>
              <button
                type="button"
                onClick={() => onFilterChange(true)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  unreadOnly
                    ? 'bg-primary text-white shadow-xs'
                    : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t('bell.filterUnread')}
              </button>
            </div>
          </div>

          {/* Notification List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-outline-variant/25">
            {loading && notifications.length === 0 ? (
              <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-on-surface-variant">
                <Loader2 className="w-5 h-5 animate-spin text-primary dark:text-primary-fixed-dim" />
                <span>{t('bell.loading')}</span>
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-10 px-4 text-center text-on-surface-variant">
                <BellOff className="w-8 h-8 text-outline mx-auto mb-2" />
                <p className="text-xs font-semibold">
                  {unreadOnly ? t('bell.emptyUnread') : t('bell.empty')}
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const visual = getTypeVisual(item.type);
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (!item.read) {
                        onMarkRead(item.id);
                      }
                      if (item.targetRoute) {
                        onNavigate(item.targetRoute);
                        setOpen(false);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (!item.read) {
                          onMarkRead(item.id);
                        }
                        if (item.targetRoute) {
                          onNavigate(item.targetRoute);
                          setOpen(false);
                        }
                      }
                    }}
                    className={`group px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer hover:bg-surface-container-low/70 ${
                      !item.read ? 'bg-primary-fixed/15 dark:bg-primary-fixed/10' : ''
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl ${visual.bgCls} ${visual.textCls} flex items-center justify-center shrink-0 mt-0.5`}
                    >
                      {visual.icon}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-xs leading-snug ${
                            !item.read
                              ? 'font-extrabold text-on-surface'
                              : 'font-semibold text-on-surface-variant'
                          }`}
                        >
                          {item.title}
                        </p>
                        {!item.read && (
                          <span
                            className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1"
                            aria-label={t('bell.unreadDot')}
                          />
                        )}
                      </div>
                      <p className="text-[11.5px] text-on-surface-variant mt-0.5 line-clamp-2 leading-relaxed">
                        {item.message}
                      </p>
                      <p className="text-[10.5px] text-outline font-medium mt-1">
                        {formatRelativeTime(item.createdAt, lang)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(item.id);
                      }}
                      aria-label={t('bell.deleteAria')}
                      title={t('bell.deleteAria')}
                      className="w-7 h-7 rounded-lg opacity-70 group-hover:opacity-100 hover:bg-error-container/50 text-on-surface-variant hover:text-error dark:hover:text-red-400 flex items-center justify-center shrink-0 cursor-pointer transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 bg-surface-container-low/70 border-t border-outline-variant/30 flex items-center justify-between gap-2">
            {nextCursor ? (
              <button
                type="button"
                onClick={onLoadMore}
                disabled={loadingMore}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary dark:text-primary-fixed-dim hover:underline disabled:opacity-50 cursor-pointer"
              >
                {loadingMore && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>{t('bell.loadMore')}</span>
              </button>
            ) : (
              <span className="text-[11px] text-outline">
                {notifications.length > 0 ? t('bell.allLoaded') : ''}
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigate('notifications');
              }}
              className="text-[11px] font-bold text-on-surface hover:text-primary dark:hover:text-primary-fixed-dim cursor-pointer"
            >
              {t('bell.openCampaigns')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
