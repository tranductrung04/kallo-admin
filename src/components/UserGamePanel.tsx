import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Coins,
  Eye,
  Flame,
  History,
  PlusCircle,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { kalloApi } from '../api/client';
import { useI18n } from '../contexts/LanguageContext';
import {
  AdminGameAdjustmentItem,
  AdminPointTransaction,
  AdminStreakAdjustmentResult,
  AdminUserGameState,
  GameAdjustmentKind,
  StreakAdjustmentOp,
} from '../types/kallo';
import { formatDisplayError } from '../utils/errorMessage';
import { formatShortId } from '../utils/formatId';
import { TablePagination } from './TablePagination';
import { ToastMessage } from './Toast';

interface UserGamePanelProps {
  userId: string;
  userName: string;
  currentAdminId?: string;
  onPointsLoaded?: (allTimePoints: number) => void;
  onNotify: (type: ToastMessage['type'], title: string, description?: string) => void;
}

function generateClientRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isValidReason(reason: string): boolean {
  const trimmed = reason.trim();
  if (trimmed.length < 5 || trimmed.length > 500) return false;
  return new Set(Array.from(trimmed)).size > 1;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function countDaysInclusive(fromIso: string, toIso: string): number {
  if (!fromIso || !toIso) return 0;
  const start = new Date(`${fromIso}T00:00:00Z`).getTime();
  const end = new Date(`${toIso}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.floor((end - start) / 86_400_000) + 1;
}

function formatIsoDateTime(iso: string | undefined, locale: string): string {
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

function formatStateTransition(adj: AdminGameAdjustmentItem, numberLocale: string): string {
  const before = adj.beforeState;
  const after = adj.afterState;
  if (!before || !after) return '—';
  if (adj.kind === 'POINTS') {
    const b = Number(before.allTime ?? 0).toLocaleString(numberLocale);
    const a = Number(after.allTime ?? 0).toLocaleString(numberLocale);
    return `${b} → ${a}`;
  }
  const bCur = Number(before.current ?? 0);
  const aCur = Number(after.current ?? 0);
  const bLong = Number(before.longest ?? 0);
  const aLong = Number(after.longest ?? 0);
  return `${bCur}d (${bLong}d) → ${aCur}d (${aLong}d)`;
}

export const UserGamePanel: React.FC<UserGamePanelProps> = ({
  userId,
  userName,
  currentAdminId,
  onPointsLoaded,
  onNotify,
}) => {
  const { numberLocale, t } = useI18n();
  const [gameState, setGameState] = useState<AdminUserGameState | null>(null);
  const [loadingState, setLoadingState] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'transactions' | 'adjustments'>('transactions');

  const [txItems, setTxItems] = useState<AdminPointTransaction[]>([]);
  const [txTotal, setTxTotal] = useState(0);
  const [txPage, setTxPage] = useState(1);
  const [txPageSize, setTxPageSize] = useState(5);
  const [txLoading, setTxLoading] = useState(false);

  const [adjItems, setAdjItems] = useState<AdminGameAdjustmentItem[]>([]);
  const [adjTotal, setAdjTotal] = useState(0);
  const [adjPage, setAdjPage] = useState(1);
  const [adjPageSize, setAdjPageSize] = useState(5);
  const [adjLoading, setAdjLoading] = useState(false);

  // Points Modal State
  const [pointsModalOpen, setPointsModalOpen] = useState(false);
  const [pointsDelta, setPointsDelta] = useState<string>('50');
  const [pointsReason, setPointsReason] = useState('');
  const [pointsReqId, setPointsReqId] = useState<string>(generateClientRequestId);
  const [pointsSubmitting, setPointsSubmitting] = useState(false);

  // Streak Modal State
  const todayIso = useMemo(() => getLocalTodayIso(), []);
  const [streakModalOpen, setStreakModalOpen] = useState(false);
  const [streakOp, setStreakOp] = useState<StreakAdjustmentOp>('GRANT_DAYS');
  const [streakFrom, setStreakFrom] = useState<string>(todayIso);
  const [streakTo, setStreakTo] = useState<string>(todayIso);
  const [resetLongest, setResetLongest] = useState(false);
  const [streakReason, setStreakReason] = useState('');
  const [streakReqId, setStreakReqId] = useState<string>(generateClientRequestId);
  const [previewResult, setPreviewResult] = useState<AdminStreakAdjustmentResult | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [streakSubmitting, setStreakSubmitting] = useState(false);

  const isSelf = Boolean(currentAdminId && currentAdminId.toLowerCase() === userId.toLowerCase());

  const fetchGameState = useCallback(async () => {
    setLoadingState(true);
    setLoadError(null);
    try {
      const state = await kalloApi.getUserGameState(userId);
      setGameState(state);
      onPointsLoaded?.(state.points.allTime);
    } catch (err) {
      setLoadError(formatDisplayError(err, t));
    } finally {
      setLoadingState(false);
    }
  }, [userId, onPointsLoaded, t]);

  const fetchTransactions = useCallback(
    async (pageNum: number, size: number) => {
      setTxLoading(true);
      try {
        const res = await kalloApi.listUserPointTransactions(userId, pageNum, size);
        setTxItems(res.items);
        setTxTotal(res.total);
      } catch (err) {
        onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
      } finally {
        setTxLoading(false);
      }
    },
    [userId, onNotify, t]
  );

  const fetchAdjustments = useCallback(
    async (pageNum: number, size: number) => {
      setAdjLoading(true);
      try {
        const res = await kalloApi.listUserGameAdjustments(userId, pageNum, size);
        setAdjItems(res.items);
        setAdjTotal(res.total);
      } catch (err) {
        onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
      } finally {
        setAdjLoading(false);
      }
    },
    [userId, onNotify, t]
  );

  useEffect(() => {
    setTxPage(1);
    setAdjPage(1);
    void fetchGameState();
  }, [userId, fetchGameState]);

  useEffect(() => {
    void fetchTransactions(txPage, txPageSize);
  }, [fetchTransactions, txPage, txPageSize]);

  useEffect(() => {
    void fetchAdjustments(adjPage, adjPageSize);
  }, [fetchAdjustments, adjPage, adjPageSize]);

  const openPointsModal = () => {
    setPointsDelta('50');
    setPointsReason('');
    setPointsReqId(generateClientRequestId());
    setPointsModalOpen(true);
  };

  const openStreakModal = () => {
    setStreakOp('GRANT_DAYS');
    setStreakFrom(todayIso);
    setStreakTo(todayIso);
    setResetLongest(false);
    setStreakReason('');
    setPreviewResult(null);
    setStreakReqId(generateClientRequestId());
    setStreakModalOpen(true);
  };

  const parsedDelta = Number(pointsDelta);
  const isDeltaValid =
    pointsDelta.trim() !== '' &&
    Number.isInteger(parsedDelta) &&
    parsedDelta !== 0 &&
    Math.abs(parsedDelta) <= 10000;
  const currentAllTime = gameState?.points.allTime ?? 0;
  const projectedPoints = isDeltaValid ? currentAllTime + parsedDelta : currentAllTime;
  const wouldGoNegative = isDeltaValid && projectedPoints < 0;

  const handleAdjustPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDeltaValid || wouldGoNegative || !isValidReason(pointsReason) || pointsSubmitting) return;
    setPointsSubmitting(true);
    try {
      const res = await kalloApi.adjustUserPoints(userId, {
        clientRequestId: pointsReqId,
        delta: parsedDelta,
        reason: pointsReason.trim(),
      });
      setPointsModalOpen(false);
      const signed = res.delta > 0 ? `+${res.delta}` : String(res.delta);
      onNotify(
        'success',
        t('userGame.pointsAdjustedTitle'),
        `${t('userGame.pointsAdjustedDesc', {
          delta: signed,
          after: res.after.allTime.toLocaleString(numberLocale),
        })}${res.replayed ? ` ${t('userGame.pointsReplayedNote')}` : ''}`
      );
      await Promise.all([
        fetchGameState(),
        fetchTransactions(1, txPageSize),
        fetchAdjustments(1, adjPageSize),
      ]);
      setTxPage(1);
      setAdjPage(1);
    } catch (err) {
      onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
    } finally {
      setPointsSubmitting(false);
    }
  };

  const streakRangeDays = countDaysInclusive(streakFrom, streakTo);
  const isStreakRangeValid =
    Boolean(streakFrom && streakTo) &&
    streakFrom <= streakTo &&
    streakTo <= todayIso &&
    streakRangeDays >= 1 &&
    streakRangeDays <= 31;

  const handlePreviewStreak = async () => {
    if (!isStreakRangeValid || previewLoading) return;
    setPreviewLoading(true);
    try {
      const res = await kalloApi.previewUserStreak(userId, {
        op: streakOp,
        from: streakFrom,
        to: streakTo,
        resetLongest: streakOp === 'GRANT_DAYS' ? false : resetLongest,
      });
      setPreviewResult(res);
    } catch (err) {
      onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleApplyStreak = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !isStreakRangeValid ||
      !previewResult?.changed ||
      !isValidReason(streakReason) ||
      streakSubmitting
    ) {
      return;
    }
    setStreakSubmitting(true);
    try {
      const res = await kalloApi.adjustUserStreak(userId, {
        clientRequestId: streakReqId,
        op: streakOp,
        from: streakFrom,
        to: streakTo,
        resetLongest: streakOp === 'GRANT_DAYS' ? false : resetLongest,
        reason: streakReason.trim(),
      });
      setStreakModalOpen(false);
      const baseDesc = t('userGame.streakAdjustedDesc', {
        before: res.before.current,
        after: res.after.current,
        longest: res.after.longest,
      });
      const badgesDesc =
        res.badgesGranted.length > 0
          ? ` ${t('userGame.streakBadgesGrantedDesc', {
              badges: res.badgesGranted.map((b) => b.name).join(', '),
            })}`
          : '';
      onNotify('success', t('userGame.streakAdjustedTitle'), `${baseDesc}${badgesDesc}`);
      await Promise.all([
        fetchGameState(),
        fetchTransactions(1, txPageSize),
        fetchAdjustments(1, adjPageSize),
      ]);
      setTxPage(1);
      setAdjPage(1);
    } catch (err) {
      onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
    } finally {
      setStreakSubmitting(false);
    }
  };

  const kindLabel = (kind: GameAdjustmentKind) => {
    switch (kind) {
      case 'POINTS':
        return {
          label: t('userGame.kindPoints'),
          cls: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
        };
      case 'STREAK_GRANT':
        return {
          label: t('userGame.kindStreakGrant'),
          cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
        };
      case 'STREAK_REVOKE':
        return {
          label: t('userGame.kindStreakRevoke'),
          cls: 'bg-error-container text-on-error-container',
        };
      case 'STREAK_CLEAR':
        return {
          label: t('userGame.kindStreakClear'),
          cls: 'bg-primary-fixed text-primary dark:text-primary-fixed-dim',
        };
    }
  };

  return (
    <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6 space-y-5">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-[15.5px] font-extrabold text-on-surface flex items-center gap-2">
            <Trophy className="w-4.5 h-4.5 text-primary dark:text-primary-fixed-dim" />
            {t('userGame.title')}
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">{t('userGame.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isSelf || loadingState}
            title={isSelf ? t('userGame.selfAdjustDisabled') : undefined}
            onClick={openPointsModal}
            className="h-9 px-3.5 rounded-xl border border-outline-variant bg-surface-container-lowest text-xs font-bold text-on-surface hover:bg-surface-container-low disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Coins className="w-4 h-4 text-amber-600 dark:text-amber-300" />
            {t('userGame.adjustPointsBtn')}
          </button>
          <button
            type="button"
            disabled={isSelf || loadingState}
            title={isSelf ? t('userGame.selfAdjustDisabled') : undefined}
            onClick={openStreakModal}
            className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-xs hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Flame className="w-4 h-4" />
            {t('userGame.adjustStreakBtn')}
          </button>
        </div>
      </div>

      {isSelf && (
        <div className="rounded-xl border border-amber-300/60 bg-amber-50/70 dark:bg-amber-500/10 px-3.5 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
          {t('userGame.selfAdjustDisabled')}
        </div>
      )}

      {loadError ? (
        <div className="rounded-xl border border-error/40 bg-error-container/50 p-4 text-xs font-semibold text-on-error-container">
          {loadError}
        </div>
      ) : (
        <>
          {/* 4 Game State Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-xl bg-surface-container-low/65 border border-outline-variant/35 p-4">
              <div className="flex items-center justify-between text-xs font-bold text-on-surface-variant">
                <span>{t('userGame.kpiPoints')}</span>
                <Coins className="w-4 h-4 text-amber-600 dark:text-amber-300" />
              </div>
              <p className="text-xl font-extrabold text-on-surface mt-1.5 tabular-nums">
                {loadingState ? '…' : `${(gameState?.points.allTime ?? 0).toLocaleString(numberLocale)} ${t('common.pointsUnit')}`}
              </p>
            </div>

            <div className="rounded-xl bg-surface-container-low/65 border border-outline-variant/35 p-4">
              <div className="flex items-center justify-between text-xs font-bold text-on-surface-variant">
                <span>{t('userGame.kpiCurrentStreak')}</span>
                <Flame className="w-4 h-4 text-orange-500" />
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <p className="text-xl font-extrabold text-on-surface tabular-nums">
                  {loadingState
                    ? '…'
                    : `${gameState?.streak.current ?? 0} ${t('userGame.daysUnit')}`}
                </p>
                {!loadingState && gameState && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      gameState.streak.todayCompleted
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : gameState.streak.atRisk
                          ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                          : 'bg-surface-container text-outline'
                    }`}
                  >
                    {gameState.streak.todayCompleted
                      ? t('userGame.todayCompleted')
                      : gameState.streak.atRisk
                        ? t('userGame.atRisk')
                        : t('userGame.streakInactive')}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-on-surface-variant mt-1">
                {t('userGame.lastCompleted')}: {gameState?.streak.lastCompletedDate ?? '—'}
              </p>
            </div>

            <div className="rounded-xl bg-surface-container-low/65 border border-outline-variant/35 p-4">
              <div className="flex items-center justify-between text-xs font-bold text-on-surface-variant">
                <span>{t('userGame.kpiLongestStreak')}</span>
                <Sparkles className="w-4 h-4 text-primary dark:text-primary-fixed-dim" />
              </div>
              <p className="text-xl font-extrabold text-on-surface mt-1.5 tabular-nums">
                {loadingState
                  ? '…'
                  : `${gameState?.streak.longest ?? 0} ${t('userGame.daysUnit')}`}
              </p>
            </div>

            <div className="rounded-xl bg-surface-container-low/65 border border-outline-variant/35 p-4">
              <div className="flex items-center justify-between text-xs font-bold text-on-surface-variant">
                <span>{t('userGame.kpiBadgesEarned')}</span>
                <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <p className="text-xl font-extrabold text-on-surface mt-1.5 tabular-nums">
                {loadingState ? '…' : (gameState?.badgesEarned ?? 0).toLocaleString(numberLocale)}
              </p>
            </div>
          </div>

          {/* Active Streak Overrides */}
          {gameState && gameState.streak.overrides.length > 0 && (
            <div className="rounded-xl bg-surface-container-low/45 border border-outline-variant/30 px-4 py-3 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider mr-1">
                {t('userGame.overridesTitle')}:
              </span>
              {gameState.streak.overrides.map((ov) => (
                <span
                  key={`${ov.date}-${ov.kind}`}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                    ov.kind === 'GRANT'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'bg-error-container text-on-error-container'
                  }`}
                >
                  {ov.date} · {ov.kind === 'GRANT' ? t('userGame.overrideGrant') : t('userGame.overrideRevoke')}
                </span>
              ))}
            </div>
          )}

          {/* Tabbed History Tables */}
          <div className="space-y-3">
            <div className="inline-flex p-1 rounded-xl bg-surface-container border border-outline-variant/35 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveTab('transactions')}
                className={`px-3 py-1.5 rounded-lg transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'transactions'
                    ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                    : 'text-on-surface-variant'
                }`}
              >
                <Coins className="w-3.5 h-3.5" />
                {t('userGame.tabTransactions')} ({txTotal})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('adjustments')}
                className={`px-3 py-1.5 rounded-lg transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'adjustments'
                    ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                    : 'text-on-surface-variant'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                {t('userGame.tabAdjustments')} ({adjTotal})
              </button>
            </div>

            {activeTab === 'transactions' ? (
              <div className="rounded-xl border border-outline-variant/35 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                        <th className="py-2.5 px-4 w-14 text-center">{t('common.colIndex')}</th>
                        <th className="py-2.5 px-4">{t('userGame.colTime')}</th>
                        <th className="py-2.5 px-4">{t('userGame.colSource')}</th>
                        <th className="py-2.5 px-4">{t('userGame.colPoints')}</th>
                        <th className="py-2.5 px-4 text-right">{t('userGame.colSourceId')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/25 text-xs">
                      {txLoading ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-on-surface-variant font-semibold">
                            Loading...
                          </td>
                        </tr>
                      ) : txItems.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-on-surface-variant">
                            {t('userGame.emptyTransactions')}
                          </td>
                        </tr>
                      ) : (
                        txItems.map((tx, idx) => (
                          <tr key={tx.id} className="hover:bg-surface-container-low/50">
                            <td className="py-3 px-4 text-center font-bold text-xs text-outline tabular-nums whitespace-nowrap">
                              {(txPage - 1) * txPageSize + idx + 1}
                            </td>
                            <td className="py-3 px-4 font-mono text-on-surface-variant whitespace-nowrap">
                              {formatIsoDateTime(tx.occurredAt, numberLocale)}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                  tx.sourceType === 'BADGE'
                                    ? 'bg-primary-fixed text-primary dark:text-primary-fixed-dim'
                                    : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                                }`}
                              >
                                {tx.sourceType === 'BADGE'
                                  ? t('userGame.srcBadge')
                                  : t('userGame.srcAdminAdjustment')}
                              </span>
                            </td>
                            <td
                              className={`py-3 px-4 font-extrabold tabular-nums ${
                                tx.points >= 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-error dark:text-red-400'
                              }`}
                            >
                              {tx.points > 0 ? `+${tx.points}` : tx.points} {t('common.pointsUnit')}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-[11px] text-outline" title={tx.sourceId}>
                              {tx.sourceId ? formatShortId(tx.sourceId) : '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  totalItems={txTotal}
                  page={txPage}
                  pageSize={txPageSize}
                  onPageChange={setTxPage}
                  onPageSizeChange={(nextSize) => {
                    setTxPageSize(nextSize);
                    setTxPage(1);
                  }}
                  pageSizeOptions={[5, 10, 20]}
                  itemLabel={t('userGame.itemTransactions')}
                />
              </div>
            ) : (
              <div className="rounded-xl border border-outline-variant/35 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                        <th className="py-2.5 px-4 w-14 text-center">{t('common.colIndex')}</th>
                        <th className="py-2.5 px-4">{t('userGame.colTime')}</th>
                        <th className="py-2.5 px-4">{t('userGame.colKind')}</th>
                        <th className="py-2.5 px-4">{t('userGame.colChange')}</th>
                        <th className="py-2.5 px-4">{t('userGame.colStateTransition')}</th>
                        <th className="py-2.5 px-4">{t('userGame.colReason')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/25 text-xs">
                      {adjLoading ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-on-surface-variant font-semibold">
                            Loading...
                          </td>
                        </tr>
                      ) : adjItems.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-on-surface-variant">
                            {t('userGame.emptyAdjustments')}
                          </td>
                        </tr>
                      ) : (
                        adjItems.map((adj, idx) => {
                          const badge = kindLabel(adj.kind);
                          return (
                            <tr key={adj.id} className="hover:bg-surface-container-low/50">
                              <td className="py-3 px-4 text-center font-bold text-xs text-outline tabular-nums whitespace-nowrap">
                                {(adjPage - 1) * adjPageSize + idx + 1}
                              </td>
                              <td className="py-3 px-4 font-mono text-on-surface-variant whitespace-nowrap">
                                {formatIsoDateTime(adj.createdAt, numberLocale)}
                              </td>
                              <td className="py-3 px-4">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${badge.cls}`}>
                                  {badge.label}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-bold text-on-surface tabular-nums whitespace-nowrap">
                                {adj.kind === 'POINTS' && typeof adj.pointsDelta === 'number'
                                  ? `${adj.pointsDelta > 0 ? `+${adj.pointsDelta}` : adj.pointsDelta} ${t('common.pointsUnit')}`
                                  : adj.dateFrom && adj.dateTo
                                    ? (
                                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                                        <span>{adj.dateFrom} → {adj.dateTo}</span>
                                        {adj.resetLongest && (
                                          <span className="px-1.5 py-0.5 rounded bg-error-container text-on-error-container text-[10px] font-sans font-bold">
                                            {t('userGame.resetLongestTag')}
                                          </span>
                                        )}
                                      </span>
                                    )
                                    : '—'}
                              </td>
                              <td className="py-3 px-4 font-mono text-[11px] text-on-surface-variant whitespace-nowrap">
                                {formatStateTransition(adj, numberLocale)}
                              </td>
                              <td className="py-3 px-4 text-on-surface max-w-[260px] truncate" title={adj.reason}>
                                {adj.reason}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  totalItems={adjTotal}
                  page={adjPage}
                  pageSize={adjPageSize}
                  onPageChange={setAdjPage}
                  onPageSizeChange={(nextSize) => {
                    setAdjPageSize(nextSize);
                    setAdjPage(1);
                  }}
                  pageSizeOptions={[5, 10, 20]}
                  itemLabel={t('userGame.itemAdjustments')}
                />
              </div>
            )}
          </div>
        </>
      )}

      {/* Points Adjustment Modal */}
      {pointsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 dark:bg-black/75 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAdjustPoints}
            className="w-full max-w-[460px] rounded-2xl bg-surface-container-lowest border border-outline-variant/45 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 flex items-center justify-center shrink-0">
                <PlusCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-on-surface">{t('userGame.pointsModalTitle')}</h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {t('userGame.pointsModalSub', { name: userName })}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-on-surface mb-1">
                {t('userGame.deltaLabel')} <span className="text-error dark:text-red-400">*</span>
              </label>
              <input
                type="number"
                required
                min={-10000}
                max={10000}
                step={1}
                value={pointsDelta}
                onChange={(e) => {
                  setPointsDelta(e.target.value);
                  setPointsReqId(generateClientRequestId());
                }}
                className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm font-bold tabular-nums focus:outline-none focus:border-primary"
              />
              <p className="text-[11px] text-on-surface-variant mt-1">{t('userGame.deltaHint')}</p>
            </div>

            <div className="rounded-xl bg-surface-container-low border border-outline-variant/35 px-3.5 py-2.5 flex items-center justify-between text-xs font-bold">
              <span className="text-on-surface-variant">{t('userGame.pointsPreview')}</span>
              <span className={`tabular-nums ${wouldGoNegative ? 'text-error dark:text-red-400' : 'text-on-surface'}`}>
                {currentAllTime.toLocaleString(numberLocale)} → {projectedPoints.toLocaleString(numberLocale)} {t('common.pointsUnit')}
              </span>
            </div>

            {wouldGoNegative && (
              <div className="rounded-xl bg-error-container/60 border border-error/30 p-3 text-xs font-bold text-on-error-container flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{t('userGame.negativePointsWarn')}</span>
              </div>
            )}

            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <label className="text-on-surface">
                  {t('userGame.reasonLabel')} <span className="text-error dark:text-red-400">*</span>
                </label>
                <span className="text-outline tabular-nums">{pointsReason.trim().length}/500</span>
              </div>
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={500}
                value={pointsReason}
                onChange={(e) => {
                  setPointsReason(e.target.value);
                  setPointsReqId(generateClientRequestId());
                }}
                placeholder={t('userGame.reasonPlaceholder')}
                className="w-full p-3 rounded-xl border border-outline-variant text-xs focus:outline-none focus:border-primary"
              />
              <p className="text-[11px] text-on-surface-variant mt-1">{t('userGame.reasonHint')}</p>
            </div>

            <div className="pt-2 flex justify-end gap-2.5 border-t border-outline-variant/30">
              <button
                type="button"
                onClick={() => setPointsModalOpen(false)}
                className="px-4 h-9.5 rounded-xl border border-outline-variant text-xs font-bold text-on-surface-variant hover:bg-surface-container"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={!isDeltaValid || wouldGoNegative || !isValidReason(pointsReason) || pointsSubmitting}
                className="px-5 h-9.5 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {pointsSubmitting ? '…' : t('userGame.submitPoints')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Streak Adjustment Modal */}
      {streakModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 dark:bg-black/75 backdrop-blur-xs p-4">
          <form
            onSubmit={handleApplyStreak}
            className="w-full max-w-[520px] max-h-[92vh] overflow-y-auto rounded-2xl bg-surface-container-lowest border border-outline-variant/45 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300 flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-on-surface">{t('userGame.streakModalTitle')}</h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {t('userGame.streakModalSub', { name: userName })}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-on-surface mb-1">{t('userGame.opLabel')}</label>
              <select
                value={streakOp}
                onChange={(e) => {
                  const nextOp = e.target.value as StreakAdjustmentOp;
                  setStreakOp(nextOp);
                  if (nextOp === 'GRANT_DAYS') setResetLongest(false);
                  setPreviewResult(null);
                  setStreakReqId(generateClientRequestId());
                }}
                className="w-full h-10 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-xs font-bold text-on-surface"
              >
                <option value="GRANT_DAYS">{t('userGame.opGrant')}</option>
                <option value="REVOKE_DAYS">{t('userGame.opRevoke')}</option>
                <option value="CLEAR_OVERRIDES">{t('userGame.opClear')}</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1">{t('userGame.fromLabel')}</label>
                <input
                  type="date"
                  required
                  max={todayIso}
                  value={streakFrom}
                  onChange={(e) => {
                    setStreakFrom(e.target.value);
                    setPreviewResult(null);
                    setStreakReqId(generateClientRequestId());
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-outline-variant text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1">{t('userGame.toLabel')}</label>
                <input
                  type="date"
                  required
                  max={todayIso}
                  value={streakTo}
                  onChange={(e) => {
                    setStreakTo(e.target.value);
                    setPreviewResult(null);
                    setStreakReqId(generateClientRequestId());
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-outline-variant text-xs font-semibold"
                />
              </div>
            </div>
            <p className={`text-[11px] -mt-2 ${isStreakRangeValid ? 'text-on-surface-variant' : 'text-error dark:text-red-400 font-semibold'}`}>
              {t('userGame.rangeHint')}
            </p>

            <label className="flex items-start gap-2.5 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                disabled={streakOp === 'GRANT_DAYS'}
                checked={streakOp === 'GRANT_DAYS' ? false : resetLongest}
                onChange={(e) => {
                  setResetLongest(e.target.checked);
                  setPreviewResult(null);
                  setStreakReqId(generateClientRequestId());
                }}
                className="mt-0.5 accent-primary"
              />
              <span>
                <strong className="block text-on-surface">{t('userGame.resetLongestLabel')}</strong>
                <span className="text-[11px] text-on-surface-variant">{t('userGame.resetLongestHint')}</span>
              </span>
            </label>

            {/* Preview Box */}
            {previewResult && (
              <div className="rounded-xl border border-outline-variant/45 bg-surface-container-low/70 p-3.5 space-y-2 text-xs">
                <p className="font-extrabold text-on-surface">{t('userGame.previewTitle')}</p>
                {!previewResult.changed ? (
                  <p className="text-on-surface-variant font-semibold">{t('userGame.previewNoChange')}</p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-lg bg-surface-container-lowest border border-outline-variant/30 p-2.5">
                        <p className="text-[10.5px] font-bold text-on-surface-variant uppercase">{t('userGame.previewBefore')}</p>
                        <p className="font-extrabold text-on-surface mt-0.5 tabular-nums">
                          {previewResult.before.current} / {previewResult.before.longest} {t('userGame.daysUnit')}
                        </p>
                      </div>
                      <div className="rounded-lg bg-surface-container-lowest border border-primary/40 p-2.5">
                        <p className="text-[10.5px] font-bold text-primary dark:text-primary-fixed-dim uppercase">{t('userGame.previewAfter')}</p>
                        <p className="font-extrabold text-primary dark:text-primary-fixed-dim mt-0.5 tabular-nums">
                          {previewResult.after.current} / {previewResult.after.longest} {t('userGame.daysUnit')}
                        </p>
                      </div>
                    </div>
                    {previewResult.badgesWouldBeGranted.length > 0 && (
                      <div className="pt-1">
                        <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          {t('userGame.previewBadgesGrant')}:{' '}
                          {previewResult.badgesWouldBeGranted.map((b) => b.name).join(', ')}
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <label className="text-on-surface">
                  {t('userGame.reasonLabel')} <span className="text-error dark:text-red-400">*</span>
                </label>
                <span className="text-outline tabular-nums">{streakReason.trim().length}/500</span>
              </div>
              <textarea
                rows={2}
                required
                minLength={5}
                maxLength={500}
                value={streakReason}
                onChange={(e) => {
                  setStreakReason(e.target.value);
                  setStreakReqId(generateClientRequestId());
                }}
                placeholder={t('userGame.reasonPlaceholder')}
                className="w-full p-3 rounded-xl border border-outline-variant text-xs focus:outline-none focus:border-primary"
              />
              <p className="text-[11px] text-on-surface-variant mt-1">{t('userGame.reasonHint')}</p>
            </div>

            <div className="pt-2 flex flex-wrap justify-between gap-2.5 border-t border-outline-variant/30">
              <button
                type="button"
                disabled={!isStreakRangeValid || previewLoading}
                onClick={handlePreviewStreak}
                className="px-4 h-9.5 rounded-xl border border-primary/40 bg-primary-fixed/40 text-primary dark:text-primary-fixed-dim text-xs font-bold hover:bg-primary-fixed/70 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                {previewLoading ? '…' : t('userGame.previewBtn')}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStreakModalOpen(false)}
                  className="px-4 h-9.5 rounded-xl border border-outline-variant text-xs font-bold text-on-surface-variant hover:bg-surface-container"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={!previewResult?.changed || !isValidReason(streakReason) || streakSubmitting}
                  className="px-5 h-9.5 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {streakSubmitting ? '…' : t('userGame.applyStreakBtn')}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
