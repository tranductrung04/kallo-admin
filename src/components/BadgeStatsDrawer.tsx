import React, { useEffect, useState } from 'react';
import { BarChart3, Calendar, Search, Users, X } from 'lucide-react';
import { kalloApi } from '../api/client';
import { getBadgeIconPresetByRuleType } from '../constants/badgeIcons';
import { useI18n } from '../contexts/LanguageContext';
import { AdminBadgeRecipient, AdminBadgeStats, BadgeItem } from '../types/kallo';
import { formatDisplayError } from '../utils/errorMessage';
import { translateDomainLabel } from '../utils/i18n';
import { AppIcon } from './AppIcon';
import { RightSideDrawer } from './RightSideDrawer';
import { TablePagination } from './TablePagination';

interface BadgeStatsDrawerProps {
  badge: BadgeItem | null;
  open: boolean;
  onClose: () => void;
  onOpenUserDetail?: (userId: string) => void;
  onNotify?: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

function formatDateTime(iso: string | undefined, locale: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export const BadgeStatsDrawer: React.FC<BadgeStatsDrawerProps> = ({
  badge,
  open,
  onClose,
  onOpenUserDetail,
  onNotify,
}) => {
  const { lang, numberLocale, t } = useI18n();
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [stats, setStats] = useState<AdminBadgeStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [recipients, setRecipients] = useState<AdminBadgeRecipient[]>([]);
  const [recipientsTotal, setRecipientsTotal] = useState(0);
  const [recipientsLoading, setRecipientsLoading] = useState(false);
  const [recipientsError, setRecipientsError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !badge) return;
    setDays(30);
    setSearch('');
    setFromDate('');
    setToDate('');
    setPage(1);
  }, [open, badge?.id]);

  useEffect(() => {
    if (!open || !badge) return;
    let cancelled = false;
    setStatsLoading(true);
    setStatsError(null);
    kalloApi
      .getBadgeStats(badge.id, days)
      .then((res) => {
        if (!cancelled) {
          setStats(res);
          setStatsLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = formatDisplayError(err, t);
          setStatsError(msg);
          setStatsLoading(false);
          onNotify?.('error', t('toast.apiError'), msg);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, badge?.id, days, t, onNotify]);

  const invalidDateRange = Boolean(fromDate && toDate && fromDate > toDate);

  useEffect(() => {
    if (!open || !badge) return;
    if (invalidDateRange) {
      setRecipientsError(t('badgeStats.invalidDateRange'));
      return;
    }
    let cancelled = false;
    setRecipientsLoading(true);
    setRecipientsError(null);
    const timer = window.setTimeout(() => {
      kalloApi
        .listBadgeRecipients(badge.id, {
          q: search.trim() || undefined,
          from: fromDate || undefined,
          to: toDate || undefined,
          page,
          size: pageSize,
        })
        .then((res) => {
          if (!cancelled) {
            setRecipients(res.items);
            setRecipientsTotal(res.total);
            setRecipientsLoading(false);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            const msg = formatDisplayError(err, t);
            setRecipientsError(msg);
            setRecipientsLoading(false);
          }
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, badge?.id, search, fromDate, toDate, page, pageSize, invalidDateRange, t]);

  const preset = getBadgeIconPresetByRuleType(badge?.ruleType);
  const earnedByDay = stats?.earnedByDay ?? [];
  const maxDayCount = Math.max(1, ...earnedByDay.map((d) => d.count));
  const hasFilters = Boolean(search.trim() || fromDate || toDate);

  return (
    <RightSideDrawer
      open={open && Boolean(badge)}
      onClose={onClose}
      widthClass="max-w-[700px]"
      title={t('badgeStats.title')}
      subtitle={
        badge ? (
          <div className="flex items-center gap-2 mt-1">
            <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${preset.bg} ${preset.color}`}>
              <AppIcon name={preset.key} className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs font-bold text-on-surface-variant">
              {badge.name} · {translateDomainLabel(badge.ruleLabel, lang)} ({badge.threshold.toLocaleString(numberLocale)})
            </span>
          </div>
        ) : undefined
      }
    >
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Period Filter + KPI Summary */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-on-surface">
              <BarChart3 className="w-4 h-4 text-primary dark:text-primary-fixed-dim" />
              <span>{t('badgeStats.dailyTrendTitle')}</span>
            </div>
            <div className="inline-flex p-0.5 rounded-xl bg-surface-container border border-outline-variant/40 text-xs font-bold">
              {([7, 30, 90] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    days === d
                      ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {d === 7
                    ? t('badgeStats.period7d')
                    : d === 30
                      ? t('badgeStats.period30d')
                      : t('badgeStats.period90d')}
                </button>
              ))}
            </div>
          </div>

          {statsError ? (
            <div className="rounded-xl border border-error/40 bg-error-container/50 p-4 text-xs font-semibold text-on-error-container">
              {statsError}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-surface-container-low border border-outline-variant/35 p-3.5">
                  <p className="text-[11px] font-bold text-on-surface-variant">{t('badgeStats.kpiEarnedTotal')}</p>
                  <p className="text-xl font-extrabold text-on-surface mt-1 tabular-nums">
                    {statsLoading ? '…' : (stats?.earnedCount ?? 0).toLocaleString(numberLocale)}
                  </p>
                </div>
                <div className="rounded-xl bg-surface-container-low border border-outline-variant/35 p-3.5">
                  <p className="text-[11px] font-bold text-on-surface-variant">{t('badgeStats.kpiEarnedPeriod')}</p>
                  <p className="text-xl font-extrabold text-primary dark:text-primary-fixed-dim mt-1 tabular-nums">
                    {statsLoading ? '…' : (stats?.earnedInPeriod ?? 0).toLocaleString(numberLocale)}
                  </p>
                </div>
                <div className="rounded-xl bg-surface-container-low border border-outline-variant/35 p-3.5">
                  <p className="text-[11px] font-bold text-on-surface-variant">{t('badgeStats.kpiHolderRate')}</p>
                  <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                    {statsLoading ? '…' : `${((stats?.holderRate ?? 0) * 100).toFixed(1)}%`}
                  </p>
                  <p className="text-[10.5px] text-on-surface-variant mt-0.5 tabular-nums">
                    {t('badgeStats.kpiActiveUsersSub', {
                      count: (stats?.activeUsers ?? 0).toLocaleString(numberLocale),
                    })}
                  </p>
                </div>
                <div className="rounded-xl bg-surface-container-low border border-outline-variant/35 p-3.5">
                  <p className="text-[11px] font-bold text-on-surface-variant">{t('badgeStats.kpiPointsAwarded')}</p>
                  <p className="text-xl font-extrabold text-amber-700 dark:text-amber-300 mt-1 tabular-nums">
                    {statsLoading ? '…' : `+${(stats?.pointsAwarded ?? 0).toLocaleString(numberLocale)}`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-on-surface-variant px-1">
                <span>
                  {t('badgeStats.firstEarned')}:{' '}
                  <strong className="text-on-surface">{formatDateTime(stats?.firstEarnedAt, numberLocale)}</strong>
                </span>
                <span>
                  {t('badgeStats.lastEarned')}:{' '}
                  <strong className="text-on-surface">{formatDateTime(stats?.lastEarnedAt, numberLocale)}</strong>
                </span>
              </div>

              {/* Daily Trend Mini Bar Chart */}
              <div className="rounded-xl border border-outline-variant/35 bg-surface-container-low/50 p-3.5">
                {earnedByDay.length === 0 ? (
                  <p className="text-xs text-center text-on-surface-variant py-6">
                    {statsLoading ? '…' : t('badgeStats.dailyTrendEmpty')}
                  </p>
                ) : (
                  <div className="h-24 flex items-end gap-1">
                    {earnedByDay.map((pt) => {
                      const heightPct = pt.count <= 0 ? 6 : Math.max(14, Math.round((pt.count / maxDayCount) * 100));
                      return (
                        <div
                          key={pt.date}
                          title={`${pt.date}: ${pt.count}`}
                          className="flex-1 h-full flex items-end group"
                        >
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full rounded-t transition-colors ${
                              pt.count > 0
                                ? 'bg-primary group-hover:bg-primary-container'
                                : 'bg-outline-variant/40'
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Recipients List */}
        <div className="space-y-3 border-t border-outline-variant/30 pt-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-on-surface">
              <Users className="w-4 h-4 text-primary dark:text-primary-fixed-dim" />
              <span>{t('badgeStats.recipientsTitle')}</span>
              <span className="px-2 py-0.5 rounded-full bg-surface-container text-[11px] font-bold text-on-surface-variant tabular-nums">
                {recipientsTotal.toLocaleString(numberLocale)}
              </span>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setFromDate('');
                  setToDate('');
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-primary dark:text-primary-fixed-dim hover:underline"
              >
                <X className="w-3.5 h-3.5" />
                {t('badgeStats.clearFilters')}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="relative sm:col-span-6">
              <Search className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                maxLength={100}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t('badgeStats.recipientsSearchPlaceholder')}
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-outline-variant/60 text-xs focus:outline-none focus:border-primary"
              />
            </div>
            <div className="relative sm:col-span-3">
              <Calendar className="w-3.5 h-3.5 text-outline absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                aria-label={t('badgeStats.dateFrom')}
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="w-full h-9 pl-8 pr-2 rounded-xl border border-outline-variant/60 text-xs focus:outline-none focus:border-primary"
              />
            </div>
            <div className="relative sm:col-span-3">
              <Calendar className="w-3.5 h-3.5 text-outline absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                aria-label={t('badgeStats.dateTo')}
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="w-full h-9 pl-8 pr-2 rounded-xl border border-outline-variant/60 text-xs focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {recipientsError && (
            <div className="rounded-xl border border-error/40 bg-error-container/50 p-3 text-xs font-semibold text-on-error-container">
              {recipientsError}
            </div>
          )}

          <div className="rounded-xl border border-outline-variant/35 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                    <th className="py-2.5 px-4 w-14 text-center">{t('common.colIndex')}</th>
                    <th className="py-2.5 px-4">{t('badgeStats.colRecipient')}</th>
                    <th className="py-2.5 px-4 text-right">{t('badgeStats.colEarnedAt')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/25 text-xs">
                  {recipientsLoading ? (
                    <tr>
                      <td colSpan={3} className="py-6 text-center text-on-surface-variant font-semibold">
                        Loading...
                      </td>
                    </tr>
                  ) : recipients.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-6 text-center text-on-surface-variant">
                        {t('badgeStats.recipientsEmpty')}
                      </td>
                    </tr>
                  ) : (
                    recipients.map((r, idx) => (
                      <tr
                        key={`${r.userId}-${r.earnedAt}`}
                        onClick={
                          onOpenUserDetail
                            ? () => {
                                onClose();
                                onOpenUserDetail(r.userId);
                              }
                            : undefined
                        }
                        className={onOpenUserDetail ? 'hover:bg-surface-container-low/70 cursor-pointer' : ''}
                      >
                        <td className="py-2.5 px-4 text-center font-bold text-xs text-outline tabular-nums whitespace-nowrap">
                          {(page - 1) * pageSize + idx + 1}
                        </td>
                        <td className="py-2.5 px-4">
                          <p className="font-bold text-on-surface">{r.displayName || '—'}</p>
                          <p className="text-[11px] text-on-surface-variant">{r.email}</p>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[11px] text-on-surface-variant whitespace-nowrap">
                          {formatDateTime(r.earnedAt, numberLocale)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <TablePagination
              totalItems={recipientsTotal}
              page={page}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
              pageSizeOptions={[10, 20, 50]}
              itemLabel={t('badgeStats.itemRecipients')}
            />
          </div>
        </div>
      </div>
    </RightSideDrawer>
  );
};
