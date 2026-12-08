import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Copy,
  Edit3,
  Loader2,
  Send,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { kalloApi } from '../api/client';
import { KALLO_ASSETS } from '../constants/assets';
import { useI18n } from '../contexts/LanguageContext';
import { PushCampaignItem, PushCampaignStatus } from '../types/kallo';
import { formatDisplayError } from '../utils/errorMessage';
import { formatShortId } from '../utils/formatId';
import { formatDateTimeVn, renderNotificationTemplate } from '../utils/notificationHelpers';
import { RightSideDrawer } from './RightSideDrawer';
import { SafeImage } from './SafeImage';

interface NotificationCampaignDetailDrawerProps {
  campaignId: string | null;
  initialCampaign?: PushCampaignItem | null;
  broadcastEnabled?: boolean;
  onClose: () => void;
  onEdit: (campaign: PushCampaignItem) => void;
  onClone: (campaign: PushCampaignItem) => void;
  onRequestSendNow: (campaign: PushCampaignItem) => void;
  onRequestSchedule: (campaign: PushCampaignItem) => void;
  onRequestCancel: (campaign: PushCampaignItem) => void;
}

export function renderCampaignStatusBadge(
  status: PushCampaignStatus,
  t: ReturnType<typeof useI18n>['t']
): React.ReactNode {
  switch (status) {
    case 'COMPLETED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          {t('notif.statusCompleted')}
        </span>
      );
    case 'SCHEDULED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          {t('notif.statusScheduled')}
        </span>
      );
    case 'PROCESSING':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30">
          <Loader2 className="w-3 h-3 animate-spin" />
          {t('notif.statusProcessing')}
        </span>
      );
    case 'PARTIAL_FAILED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 text-orange-800 border border-orange-200/80 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30">
          <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
          {t('notif.statusPartialFailed')}
        </span>
      );
    case 'FAILED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-error-container text-on-error-container">
          <span className="w-1.5 h-1.5 rounded-full bg-error" />
          {t('notif.statusFailed')}
        </span>
      );
    case 'CANCELLED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-surface-container-high text-on-surface-variant border border-outline-variant/40">
          <span className="w-1.5 h-1.5 rounded-full bg-outline" />
          {t('notif.statusCancelled')}
        </span>
      );
    case 'DRAFT':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-surface-container text-on-surface-variant border border-outline-variant/40">
          <span className="w-1.5 h-1.5 rounded-full bg-outline" />
          {t('notif.statusDraft')}
        </span>
      );
  }
}

export const NotificationCampaignDetailDrawer: React.FC<NotificationCampaignDetailDrawerProps> = ({
  campaignId,
  initialCampaign,
  broadcastEnabled = true,
  onClose,
  onEdit,
  onClone,
  onRequestSendNow,
  onRequestSchedule,
  onRequestCancel,
}) => {
  const { lang, numberLocale, t } = useI18n();
  const [campaign, setCampaign] = useState<PushCampaignItem | null>(initialCampaign ?? null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [contentTab, setContentTab] = useState<'vi' | 'en' | 'push'>('vi');
  const [previewPlatform, setPreviewPlatform] = useState<'ios' | 'android'>('ios');
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    setCampaign(initialCampaign ?? null);
    setErrorMsg(null);
    setContentTab('vi');
    if (!campaignId) return;

    let cancelled = false;
    setLoading(true);
    kalloApi
      .getCampaign(campaignId)
      .then((res) => {
        if (!cancelled) {
          setCampaign(res.item);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(formatDisplayError(err, t));
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [campaignId, initialCampaign, t]);

  const active = campaign;
  const isEditable = active?.status === 'DRAFT' || active?.status === 'SCHEDULED';
  const readRatePct =
    active && active.deliveredInApp > 0 && active.liveReadCount !== null
      ? Math.min(100, Math.round((active.liveReadCount / active.deliveredInApp) * 100))
      : null;

  const previewTitle = active
    ? renderNotificationTemplate(
        previewPlatform === 'ios' || previewPlatform === 'android'
          ? (lang === 'en'
              ? active.pushTitleEn || active.titleEn || active.pushTitleVi || active.titleVi
              : active.pushTitleVi || active.titleVi)
          : active.titleVi,
        active.variables
      )
    : '';
  const previewBody = active
    ? renderNotificationTemplate(
        lang === 'en'
          ? active.pushBodyEn || active.bodyEn || active.pushBodyVi || active.bodyVi
          : active.pushBodyVi || active.bodyVi,
        active.variables
      )
    : '';

  const goalLabel = (goal: string) => {
    if (goal === 'LOSE_WEIGHT') return t('notif.goalLoseWeight');
    if (goal === 'MAINTAIN_WEIGHT') return t('notif.goalMaintainWeight');
    if (goal === 'GAIN_WEIGHT') return t('notif.goalGainWeight');
    return goal;
  };

  const handleCopyId = async () => {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(active.id);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <RightSideDrawer
      open={Boolean(campaignId)}
      onClose={onClose}
      title={active?.name || t('notif.detailTitle')}
      subtitle={
        active && (
          <div className="flex flex-wrap items-center gap-2 mt-1">
            {renderCampaignStatusBadge(active.status, t)}
            <button
              type="button"
              onClick={handleCopyId}
              title={active.id}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-container text-[11px] font-mono font-bold text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              <span>{formatShortId(active.id)}</span>
              {copiedId ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
            </button>
            <span className="px-2 py-0.5 rounded-md bg-surface-container text-[11px] font-mono font-semibold text-on-surface-variant">
              v{active.version}
            </span>
          </div>
        )
      }
      widthClass="max-w-[620px]"
    >
      <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
        {loading && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-primary-fixed/30 text-primary dark:text-primary-fixed-dim text-xs font-semibold">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{t('notif.detailRefreshing')}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-error-container/60 text-on-error-container px-4 py-3 text-xs font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {active && (
          <>
            {/* Failure Summary */}
            {active.failureSummary && (
              <div className="rounded-xl bg-error-container/70 border border-error/30 p-3.5 text-on-error-container space-y-1">
                <p className="font-extrabold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  {t('notif.detailFailureSummary')}
                </p>
                <p className="text-[11.5px] leading-relaxed">{active.failureSummary}</p>
              </div>
            )}

            {/* Delivery & Live Engagement Stats */}
            <div className="rounded-2xl bg-surface-container-low border border-outline-variant/35 p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-on-surface-variant">
                  {t('notif.detailDeliveryTitle')}
                </h3>
                {readRatePct !== null && (
                  <span className="text-xs font-extrabold text-primary dark:text-primary-fixed-dim tabular-nums">
                    {t('notif.detailReadRate', { rate: readRatePct })}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/30 p-2.5">
                  <p className="text-[10.5px] text-on-surface-variant">{t('notif.statEstimated')}</p>
                  <p className="text-base font-extrabold text-on-surface tabular-nums mt-0.5">
                    {active.estimatedUsers.toLocaleString(numberLocale)}
                  </p>
                </div>
                <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/30 p-2.5">
                  <p className="text-[10.5px] text-on-surface-variant">{t('notif.statTargeted')}</p>
                  <p className="text-base font-extrabold text-on-surface tabular-nums mt-0.5">
                    {active.targetedUsers.toLocaleString(numberLocale)}
                  </p>
                </div>
                <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/30 p-2.5">
                  <p className="text-[10.5px] text-on-surface-variant">{t('notif.statDeliveredInApp')}</p>
                  <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                    {active.deliveredInApp.toLocaleString(numberLocale)}
                  </p>
                </div>
                <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/30 p-2.5">
                  <p className="text-[10.5px] text-on-surface-variant">{t('notif.statPushDispatched')}</p>
                  <p className="text-base font-extrabold text-primary dark:text-primary-fixed-dim tabular-nums mt-0.5">
                    {active.pushDispatched.toLocaleString(numberLocale)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/30 p-2.5">
                  <p className="text-[10.5px] text-on-surface-variant">{t('notif.statLivePushed')}</p>
                  <p className="text-sm font-extrabold text-on-surface tabular-nums mt-0.5">
                    {active.livePushedCount !== null ? active.livePushedCount.toLocaleString(numberLocale) : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/30 p-2.5">
                  <p className="text-[10.5px] text-on-surface-variant">{t('notif.statLiveRead')}</p>
                  <p className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                    {active.liveReadCount !== null ? active.liveReadCount.toLocaleString(numberLocale) : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/30 p-2.5">
                  <p className="text-[10.5px] text-on-surface-variant">{t('notif.statLiveDeleted')}</p>
                  <p className="text-sm font-extrabold text-on-surface-variant tabular-nums mt-0.5">
                    {active.liveDeletedCount !== null ? active.liveDeletedCount.toLocaleString(numberLocale) : '—'}
                  </p>
                </div>
              </div>

              {readRatePct !== null && (
                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-surface-container-high overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-primary-container"
                      style={{ width: `${readRatePct}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 text-[11px] text-on-surface-variant pt-1">
                <span>
                  {t('notif.statSuppressed')}:{' '}
                  <strong className="text-on-surface tabular-nums">{active.suppressedCount}</strong>
                </span>
                <span>
                  {t('notif.statDuplicate')}:{' '}
                  <strong className="text-on-surface tabular-nums">{active.duplicateCount}</strong>
                </span>
                <span>
                  {t('notif.statFailed')}:{' '}
                  <strong className={active.failedCount > 0 ? 'text-error dark:text-red-400 tabular-nums' : 'text-on-surface tabular-nums'}>
                    {active.failedCount}
                  </strong>
                </span>
              </div>
            </div>

            {/* Audience Filter */}
            <div className="rounded-2xl bg-surface-container-low border border-outline-variant/35 p-4 space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-on-surface-variant">
                {t('notif.detailSegment')}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {active.audienceFilter.scope === 'ALL' ? (
                  <span className="px-2.5 py-1 rounded-lg bg-secondary-fixed text-on-secondary-fixed text-[11px] font-bold">
                    {t('notif.audAll')}
                  </span>
                ) : (
                  <>
                    {active.audienceFilter.platforms.map((p) => (
                      <span
                        key={p}
                        className="px-2.5 py-1 rounded-lg bg-primary-fixed text-primary dark:text-primary-fixed-dim text-[11px] font-bold"
                      >
                        {p}
                      </span>
                    ))}
                    {active.audienceFilter.goals.map((g) => (
                      <span
                        key={g}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-[11px] font-bold"
                      >
                        {goalLabel(g)}
                      </span>
                    ))}
                    {active.audienceFilter.appVersions.map((v) => (
                      <span
                        key={v}
                        className="px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface text-[11px] font-mono font-bold"
                      >
                        v{v}
                      </span>
                    ))}
                  </>
                )}
              </div>
            </div>

            {/* Content Tabs */}
            <div className="rounded-2xl bg-surface-container-low border border-outline-variant/35 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-on-surface-variant">
                  {t('notif.detailContentTitle')}
                </h3>
                <div className="inline-flex rounded-lg bg-surface-container p-0.5">
                  {(['vi', 'en', 'push'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setContentTab(tab)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                        contentTab === tab
                          ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {tab === 'vi' ? 'VI' : tab === 'en' ? 'EN' : 'Push'}
                    </button>
                  ))}
                </div>
              </div>

              {contentTab === 'vi' && (
                <div className="space-y-2">
                  <div>
                    <p className="text-[10.5px] font-bold uppercase text-outline">{t('notif.detailHeading')}</p>
                    <p className="text-sm font-extrabold text-on-surface mt-0.5">{active.titleVi}</p>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold uppercase text-outline">{t('notif.detailBody')}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed whitespace-pre-wrap">
                      {active.bodyVi}
                    </p>
                  </div>
                </div>
              )}

              {contentTab === 'en' && (
                <div className="space-y-2">
                  <div>
                    <p className="text-[10.5px] font-bold uppercase text-outline">{t('notif.detailHeading')}</p>
                    <p className="text-sm font-extrabold text-on-surface mt-0.5">{active.titleEn || '—'}</p>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold uppercase text-outline">{t('notif.detailBody')}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed whitespace-pre-wrap">
                      {active.bodyEn || '—'}
                    </p>
                  </div>
                </div>
              )}

              {contentTab === 'push' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase text-outline">Push Title (VI)</p>
                      <p className="font-bold text-on-surface mt-0.5">{active.pushTitleVi || '—'}</p>
                      <p className="text-[10.5px] font-bold uppercase text-outline mt-2">Push Body (VI)</p>
                      <p className="text-on-surface-variant mt-0.5 whitespace-pre-wrap">{active.pushBodyVi || '—'}</p>
                    </div>
                    <div>
                      <p className="text-[10.5px] font-bold uppercase text-outline">Push Title (EN)</p>
                      <p className="font-bold text-on-surface mt-0.5">{active.pushTitleEn || '—'}</p>
                      <p className="text-[10.5px] font-bold uppercase text-outline mt-2">Push Body (EN)</p>
                      <p className="text-on-surface-variant mt-0.5 whitespace-pre-wrap">{active.pushBodyEn || '—'}</p>
                    </div>
                  </div>
                </div>
              )}

              {active.deepLink && (
                <div className="pt-2 border-t border-outline-variant/25 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-on-surface-variant">Deep Link</span>
                  <span className="font-mono font-semibold text-primary dark:text-primary-fixed-dim truncate">
                    {active.deepLink}
                  </span>
                </div>
              )}

              {Object.keys(active.variables).length > 0 && (
                <div className="pt-2 border-t border-outline-variant/25 space-y-1.5">
                  <p className="text-[10.5px] font-bold uppercase text-outline">{t('notif.detailVariables')}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(active.variables).map(([k, v]) => (
                      <span
                        key={k}
                        className="px-2 py-1 rounded-lg bg-surface-container-lowest border border-outline-variant/35 text-[11px] font-mono"
                      >
                        <span className="text-primary dark:text-primary-fixed-dim font-bold">{k}</span>
                        <span className="text-outline mx-1">=</span>
                        <span className="text-on-surface">{v}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Inline Device Preview */}
            <div className="rounded-2xl bg-surface-container-low border border-outline-variant/35 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-on-surface">
                  <Smartphone className="w-4 h-4 text-primary dark:text-primary-fixed-dim" />
                  <span>{t('notif.previewWidgetTitle')}</span>
                </div>
                <div className="inline-flex rounded-lg bg-surface-container p-0.5">
                  <button
                    type="button"
                    onClick={() => setPreviewPlatform('ios')}
                    className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold cursor-pointer ${
                      previewPlatform === 'ios'
                        ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    iOS
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewPlatform('android')}
                    className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold cursor-pointer ${
                      previewPlatform === 'android'
                        ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    Android
                  </button>
                </div>
              </div>

              <div
                className={`rounded-2xl p-3.5 border ${
                  previewPlatform === 'ios'
                    ? 'bg-gradient-to-br from-[#23193b] to-[#3c236e] text-white border-white/10'
                    : 'bg-surface-container-lowest text-on-surface border-outline-variant/40'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] opacity-80 mb-1.5">
                  <span className="font-bold flex items-center gap-1.5">
                    <SafeImage
                      src={KALLO_ASSETS.logo}
                      alt="Kallo"
                      className="w-4 h-4 rounded-sm object-cover shrink-0"
                      fallbackText="K"
                      fallbackClassName="bg-primary text-white text-[9px]"
                    />
                    KALLO HEALTH • {previewPlatform === 'ios' ? 'iOS' : 'Android'}
                  </span>
                  <span>{t('notif.now')}</span>
                </div>
                <p className="text-xs font-bold leading-snug">{previewTitle}</p>
                <p className="text-[11px] opacity-85 mt-1 leading-relaxed">{previewBody}</p>
              </div>
            </div>

            {/* Timeline & Audit */}
            <div className="rounded-2xl bg-surface-container-low border border-outline-variant/35 p-4 space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-on-surface-variant">
                {t('notif.detailTimelineTitle')}
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10.5px] text-on-surface-variant">{t('notif.timeCreated')}</p>
                  <p className="font-semibold text-on-surface tabular-nums mt-0.5">
                    {formatDateTimeVn(active.createdAt, lang)}
                  </p>
                </div>
                {active.scheduledAt && (
                  <div>
                    <p className="text-[10.5px] text-on-surface-variant">{t('notif.timeScheduled')}</p>
                    <p className="font-semibold text-on-surface tabular-nums mt-0.5">
                      {formatDateTimeVn(active.scheduledAt, lang)}
                    </p>
                  </div>
                )}
                {active.startedAt && (
                  <div>
                    <p className="text-[10.5px] text-on-surface-variant">{t('notif.timeStarted')}</p>
                    <p className="font-semibold text-on-surface tabular-nums mt-0.5">
                      {formatDateTimeVn(active.startedAt, lang)}
                    </p>
                  </div>
                )}
                {active.completedAt && (
                  <div>
                    <p className="text-[10.5px] text-on-surface-variant">{t('notif.timeCompleted')}</p>
                    <p className="font-semibold text-on-surface tabular-nums mt-0.5">
                      {formatDateTimeVn(active.completedAt, lang)}
                    </p>
                  </div>
                )}
                {active.cancelledAt && (
                  <div>
                    <p className="text-[10.5px] text-on-surface-variant">{t('notif.timeCancelled')}</p>
                    <p className="font-semibold text-on-surface tabular-nums mt-0.5">
                      {formatDateTimeVn(active.cancelledAt, lang)}
                    </p>
                  </div>
                )}
              </div>

              {active.reason && (
                <div className="pt-2 border-t border-outline-variant/25">
                  <p className="text-[10.5px] text-on-surface-variant">{t('notif.detailReason')}</p>
                  <p className="font-medium text-on-surface mt-0.5">{active.reason}</p>
                </div>
              )}

              {active.cancelReason && (
                <div className="pt-2 border-t border-outline-variant/25">
                  <p className="text-[10.5px] text-error dark:text-red-400 font-bold">
                    {t('notif.detailCancelReason')}
                  </p>
                  <p className="font-medium text-on-surface mt-0.5">{active.cancelReason}</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Footer Actions */}
      {active && (
        <div className="px-6 py-4 bg-surface-container-low border-t border-outline-variant/35 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onClone(active)}
            className="h-9 px-3.5 rounded-xl border border-outline-variant/60 bg-surface-container-lowest hover:bg-surface-container text-xs font-bold text-on-surface flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            {t('notif.menuClone')}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {isEditable && (
              <>
                <button
                  type="button"
                  onClick={() => onRequestCancel(active)}
                  className="h-9 px-3.5 rounded-xl border border-error/40 text-error dark:text-red-400 hover:bg-error-container/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  {t('notif.cancelCampaign')}
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(active)}
                  className="h-9 px-3.5 rounded-xl border border-outline-variant/60 bg-surface-container-lowest hover:bg-surface-container text-xs font-bold text-on-surface flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {t('common.edit')}
                </button>
                <button
                  type="button"
                  disabled={!broadcastEnabled}
                  onClick={() => onRequestSchedule(active)}
                  className="h-9 px-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  {active.status === 'SCHEDULED' ? t('notif.reschedule') : t('notif.scheduleBtn')}
                </button>
                <button
                  type="button"
                  disabled={!broadcastEnabled}
                  onClick={() => onRequestSendNow(active)}
                  className="h-9 px-4 rounded-xl bg-primary text-white text-xs font-bold hover:opacity-95 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {t('notif.sendNowBtn')}
                </button>
              </>
            )}
            {!isEditable && (
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer"
              >
                {t('common.close')}
              </button>
            )}
          </div>
        </div>
      )}
    </RightSideDrawer>
  );
};
