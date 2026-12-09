import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellOff,
  BellPlus,
  CalendarClock,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Loader2,
  MailCheck,
  Megaphone,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import { kalloApi } from '../api/client';
import {
  NotificationCampaignDetailDrawer,
  renderCampaignStatusBadge,
} from '../components/NotificationCampaignDetailDrawer';
import { NotificationTemplatesPanel } from '../components/NotificationTemplatesPanel';
import { TablePagination } from '../components/TablePagination';
import { ToastMessage } from '../components/Toast';
import { useI18n } from '../contexts/LanguageContext';
import {
  AdminNotificationAudienceOptions,
  AdminNotificationTemplate,
  PushCampaignItem,
  PushCampaignStatus,
} from '../types/kallo';
import { formatDisplayError } from '../utils/errorMessage';
import { formatShortId } from '../utils/formatId';
import {
  buildVnInstantIso,
  formatDateTimeVn,
  parseInstantToVnDateTime,
  validateAdminReason,
} from '../utils/notificationHelpers';

interface NotificationsViewProps {
  audienceOptions: AdminNotificationAudienceOptions | null;
  templates: AdminNotificationTemplate[];
  onCreateCampaign: (opts?: { templateId?: string; cloneFrom?: PushCampaignItem }) => void;
  onEditCampaign: (campaign: PushCampaignItem) => void;
  onRefreshTemplates: () => void;
  onNotify: (type: ToastMessage['type'], title: string, description?: string) => void;
}

type MainTab = 'campaigns' | 'templates';
type StatusTab = 'ALL' | PushCampaignStatus;

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  audienceOptions,
  templates,
  onCreateCampaign,
  onEditCampaign,
  onRefreshTemplates,
  onNotify,
}) => {
  const { lang, numberLocale, t } = useI18n();

  const [mainTab, setMainTab] = useState<MainTab>('campaigns');
  const [templateCreateSignal, setTemplateCreateSignal] = useState(0);

  // Campaign list & server filters
  const [campaigns, setCampaigns] = useState<PushCampaignItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [statusTab, setStatusTab] = useState<StatusTab>('ALL');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [templateFilter, setTemplateFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sort, setSort] = useState('createdAt,desc');
  const [loading, setLoading] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const fetchSeqRef = useRef(0);

  const [openMenu, setOpenMenu] = useState<{
    item: PushCampaignItem;
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);
  const [detailTarget, setDetailTarget] = useState<PushCampaignItem | null>(null);

  // Action Modals
  const [sendModalCampaign, setSendModalCampaign] = useState<PushCampaignItem | null>(null);
  const [sendReason, setSendReason] = useState('');
  const [sendConfirmLarge, setSendConfirmLarge] = useState(false);

  const [scheduleModalCampaign, setScheduleModalCampaign] = useState<PushCampaignItem | null>(null);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('18:30');
  const [scheduleReason, setScheduleReason] = useState('');

  const [cancelModalCampaign, setCancelModalCampaign] = useState<PushCampaignItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const [submittingAction, setSubmittingAction] = useState(false);

  const broadcastEnabled = audienceOptions?.broadcastEnabled ?? true;
  const largeThreshold = audienceOptions?.largeAudienceConfirmationThreshold ?? 500;

  useEffect(() => {
    if (!openMenu) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    const handleResize = () => {
      setOpenMenu(null);
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [openMenu]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const invalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const fetchCampaigns = useCallback(async () => {
    if (invalidDateRange) return;
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    try {
      const res = await kalloApi.listCampaigns({
        q: debouncedSearch || undefined,
        status: statusTab,
        templateId: templateFilter || undefined,
        from: dateFrom || undefined,
        to: dateTo || undefined,
        sort,
        page,
        size: pageSize,
      });
      if (seq !== fetchSeqRef.current) return;
      setCampaigns(res.items);
      setTotal(res.total);
      setHasLoadedOnce(true);
    } catch (err) {
      if (seq !== fetchSeqRef.current) return;
      onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [
    invalidDateRange,
    debouncedSearch,
    statusTab,
    templateFilter,
    dateFrom,
    dateTo,
    sort,
    page,
    pageSize,
    onNotify,
    t,
  ]);

  useEffect(() => {
    if (mainTab === 'campaigns') {
      void fetchCampaigns();
    }
  }, [mainTab, fetchCampaigns]);

  const stats = useMemo(() => {
    const completed = campaigns.filter((c) => c.status === 'COMPLETED').length;
    const deliveredSum = campaigns.reduce((acc, c) => acc + c.deliveredInApp, 0);
    const activeQueue = campaigns.filter(
      (c) => c.status === 'SCHEDULED' || c.status === 'PROCESSING'
    ).length;
    const failedCount = campaigns.filter(
      (c) => c.status === 'FAILED' || c.status === 'PARTIAL_FAILED'
    ).length;
    return {
      total,
      completed,
      deliveredSum,
      activeQueue,
      failedCount,
    };
  }, [campaigns, total]);

  const templateMap = useMemo(() => {
    const map = new Map<string, AdminNotificationTemplate>();
    templates.forEach((tpl) => map.set(tpl.id, tpl));
    return map;
  }, [templates]);

  const handleExportCsv = () => {
    const header =
      lang === 'en'
        ? 'ID,Name,Title (VI),Status,Audience Scope,Estimated Users,Targeted Users,Delivered In-App,Push Dispatched,Failed Count,Created At\n'
        : 'ID,Tên chiến dịch,Tiêu đề (VI),Trạng thái,Phạm vi,Ước tính,Mục tiêu,Đã gửi In-App,Push đã gửi,Lỗi,Thời gian tạo\n';
    const body = campaigns
      .map(
        (c) =>
          `"${c.id}","${c.name.replace(/"/g, '""')}","${c.titleVi.replace(/"/g, '""')}","${c.status}","${c.audienceFilter.scope ?? 'ALL'}",${c.estimatedUsers},${c.targetedUsers},${c.deliveredInApp},${c.pushDispatched},${c.failedCount},"${c.createdAt}"`
      )
      .join('\n');
    const blob = new Blob(['\ufeff' + header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kallo-notification-campaigns.csv';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', t('notif.exportTitle'), t('notif.exportDesc', { count: campaigns.length }));
  };

  const openSendModal = (campaign: PushCampaignItem) => {
    setSendModalCampaign(campaign);
    setSendReason('');
    setSendConfirmLarge(false);
  };

  const openScheduleModal = (campaign: PushCampaignItem) => {
    const existingVn = parseInstantToVnDateTime(campaign.scheduledAt);
    const fallbackVn = parseInstantToVnDateTime(new Date(Date.now() + 60 * 60 * 1000).toISOString());
    setScheduleModalCampaign(campaign);
    setScheduleDate(existingVn?.date ?? fallbackVn?.date ?? new Date().toISOString().slice(0, 10));
    setScheduleTime(existingVn?.time ?? fallbackVn?.time ?? '18:30');
    setScheduleReason('');
  };

  const openCancelModal = (campaign: PushCampaignItem) => {
    setCancelModalCampaign(campaign);
    setCancelReason('');
  };

  const handleSendNowSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sendModalCampaign) return;
    if (validateAdminReason(sendReason)) {
      onNotify('error', t('notif.errReasonTitle'), t('notif.errReasonDesc'));
      return;
    }
    const needsConfirm = sendModalCampaign.estimatedUsers >= largeThreshold;
    if (needsConfirm && !sendConfirmLarge) {
      onNotify('error', t('notif.errLargeConfirmTitle'), t('notif.errLargeConfirmDesc'));
      return;
    }

    setSubmittingAction(true);
    try {
      await kalloApi.sendCampaignNow(sendModalCampaign.id, {
        version: sendModalCampaign.version,
        confirmLargeAudience: needsConfirm ? sendConfirmLarge : undefined,
        reason: sendReason.trim(),
      });
      onNotify('success', t('toast.pushSentQueued'), sendModalCampaign.name);
      setSendModalCampaign(null);
      setDetailTarget(null);
      await fetchCampaigns();
    } catch (err) {
      onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleModalCampaign) return;
    if (validateAdminReason(scheduleReason)) {
      onNotify('error', t('notif.errReasonTitle'), t('notif.errReasonDesc'));
      return;
    }
    const iso = buildVnInstantIso(scheduleDate, scheduleTime);
    if (!iso || Date.parse(iso) <= Date.now()) {
      onNotify('error', t('notif.errScheduleTimeTitle'), t('notif.errScheduleTimeDesc'));
      return;
    }

    setSubmittingAction(true);
    try {
      const res = await kalloApi.scheduleCampaign(scheduleModalCampaign.id, {
        version: scheduleModalCampaign.version,
        scheduledAt: iso,
        reason: scheduleReason.trim(),
      });
      onNotify(
        'success',
        t('toast.pushScheduled', { time: formatDateTimeVn(res.item.scheduledAt, lang) }),
        res.item.name
      );
      setScheduleModalCampaign(null);
      setDetailTarget(null);
      await fetchCampaigns();
    } catch (err) {
      onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelModalCampaign) return;
    if (validateAdminReason(cancelReason)) {
      onNotify('error', t('notif.errReasonTitle'), t('notif.errReasonDesc'));
      return;
    }

    setSubmittingAction(true);
    try {
      await kalloApi.cancelCampaign(cancelModalCampaign.id, {
        version: cancelModalCampaign.version,
        reason: cancelReason.trim(),
      });
      onNotify('warning', t('toast.pushCancelled'), cancelModalCampaign.name);
      setCancelModalCampaign(null);
      setDetailTarget(null);
      await fetchCampaigns();
    } catch (err) {
      onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
    } finally {
      setSubmittingAction(false);
    }
  };

  const goalLabel = (goal: string) => {
    if (goal === 'LOSE_WEIGHT') return t('notif.goalLoseWeight');
    if (goal === 'MAINTAIN_WEIGHT') return t('notif.goalMaintainWeight');
    if (goal === 'GAIN_WEIGHT') return t('notif.goalGainWeight');
    return goal;
  };

  const statusTabs: { id: StatusTab; label: string }[] = [
    { id: 'ALL', label: t('notif.tabAll') },
    { id: 'DRAFT', label: t('notif.statusDraft') },
    { id: 'SCHEDULED', label: t('notif.statusScheduled') },
    { id: 'PROCESSING', label: t('notif.statusProcessing') },
    { id: 'COMPLETED', label: t('notif.statusCompleted') },
    { id: 'PARTIAL_FAILED', label: t('notif.statusPartialFailed') },
    { id: 'FAILED', label: t('notif.statusFailed') },
    { id: 'CANCELLED', label: t('notif.statusCancelled') },
  ];

  const hasActiveFilters =
    statusTab !== 'ALL' ||
    search.trim() !== '' ||
    templateFilter !== '' ||
    dateFrom !== '' ||
    dateTo !== '';

  return (
    <div className="flex flex-col gap-3 lg:h-full lg:min-h-0" onClick={() => setOpenMenu(null)}>
      {/* Header */}
      <div className="shrink-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-on-surface tracking-tight">
            {t('notif.title')}
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5">{t('notif.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Sub-navigation Tabs */}
          <div className="inline-flex rounded-xl bg-surface-container p-1 border border-outline-variant/40">
            <button
              type="button"
              onClick={() => setMainTab('campaigns')}
              className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                mainTab === 'campaigns'
                  ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              {t('notif.mainTabCampaigns')}
            </button>
            <button
              type="button"
              onClick={() => setMainTab('templates')}
              className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                mainTab === 'templates'
                  ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              {t('notif.mainTabTemplates')}
            </button>
          </div>

          {mainTab === 'campaigns' && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="h-9 px-3.5 rounded-xl border border-outline-variant/60 bg-surface-container-lowest hover:bg-surface-container-low text-xs font-bold text-on-surface flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-[17px] h-[17px] text-on-surface-variant" />
              {t('common.exportReport')}
            </button>
          )}

          {mainTab === 'campaigns' ? (
            <button
              type="button"
              onClick={() => onCreateCampaign()}
              className="h-9 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-md shadow-primary/20 hover:opacity-95 flex items-center gap-2 transition-all cursor-pointer"
            >
              <BellPlus className="w-[17px] h-[17px]" />
              {t('notif.createBtn')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setTemplateCreateSignal((n) => n + 1)}
              className="h-9 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-md shadow-primary/20 hover:opacity-95 flex items-center gap-2 transition-all cursor-pointer"
            >
              <Plus className="w-[17px] h-[17px]" />
              {t('notifTpl.createBtn')}
            </button>
          )}
        </div>
      </div>

      {/* Broadcast Disabled Banner */}
      {audienceOptions && !audienceOptions.broadcastEnabled && (
        <div className="shrink-0 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-4 py-2 flex items-center gap-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="font-semibold">{t('notif.broadcastDisabledBanner')}</span>
        </div>
      )}

      {mainTab === 'templates' ? (
        <NotificationTemplatesPanel
          onUseTemplate={(tpl) => onCreateCampaign({ templateId: tpl.id })}
          onTemplatesChanged={onRefreshTemplates}
          onNotify={onNotify}
          openCreateSignal={templateCreateSignal}
        />
      ) : (
        <>
          {/* 4 Real KPI Cards */}
          <div className="shrink-0 grid grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-on-surface-variant">{t('notif.kpiTotal')}</span>
                <span className="w-8 h-8 rounded-xl bg-primary-fixed text-primary dark:text-primary-fixed-dim flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </span>
              </div>
              <p className="text-xl font-extrabold text-on-surface mt-1 tabular-nums">
                {stats.total.toLocaleString(numberLocale)}
              </p>
              <p className="text-[11px] font-semibold text-on-surface-variant mt-0.5">
                {t('notif.kpiTotalRealSub')}
              </p>
            </div>

            <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-on-surface-variant">{t('notif.kpiSent')}</span>
                <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 flex items-center justify-center">
                  <MailCheck className="w-4 h-4" />
                </span>
              </div>
              <p className="text-xl font-extrabold text-on-surface mt-1 tabular-nums">{stats.completed}</p>
              <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                {t('notif.kpiDeliveredSub', {
                  count: stats.deliveredSum.toLocaleString(numberLocale),
                })}
              </p>
            </div>

            <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-on-surface-variant">{t('notif.kpiScheduled')}</span>
                <span className="w-8 h-8 rounded-xl bg-tertiary-fixed text-tertiary flex items-center justify-center">
                  <CalendarClock className="w-4 h-4" />
                </span>
              </div>
              <p className="text-xl font-extrabold text-on-surface mt-1 tabular-nums">{stats.activeQueue}</p>
              <p className="text-[11px] font-semibold text-tertiary mt-0.5">{t('notif.kpiScheduledSub')}</p>
            </div>

            <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-on-surface-variant">{t('notif.kpiFailed')}</span>
                <span className="w-8 h-8 rounded-xl bg-error-container text-on-error-container flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </span>
              </div>
              <p className="text-xl font-extrabold text-on-surface mt-1 tabular-nums">{stats.failedCount}</p>
              <p className="text-[11px] font-semibold text-on-surface-variant mt-0.5">{t('notif.kpiFailedSub')}</p>
            </div>
          </div>

          {/* Main Campaigns Card */}
          <div className="flex-1 min-h-0 flex flex-col rounded-2xl bg-surface-container-lowest border border-outline-variant/35 shadow-xs overflow-hidden">
            {/* Status Tabs */}
            <div className="shrink-0 px-4 pt-1.5 border-b border-outline-variant/30 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 overflow-x-auto">
                {statusTabs.map((tab) => {
                  const active = statusTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setStatusTab(tab.id);
                        setPage(1);
                      }}
                      className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'border-primary text-primary dark:text-primary-fixed-dim'
                          : 'border-transparent text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-semibold text-on-surface-variant pb-1.5 tabular-nums">
                {t('notif.showingCampaigns', { count: total })}
              </span>
            </div>

            {/* Filter Bar */}
            <div className="shrink-0 px-4 py-2.5 bg-surface-container-low/60 border-b border-outline-variant/25 space-y-2">
              <div className="flex flex-col xl:flex-row gap-2.5">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-[18px] h-[18px] text-outline absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t('notif.searchPlaceholder')}
                    className="w-full h-9 pl-9.5 pr-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={templateFilter}
                    aria-label={t('notif.filterTemplate')}
                    onChange={(e) => {
                      setTemplateFilter(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold text-on-surface focus:outline-none focus:border-primary max-w-[210px]"
                  >
                    <option value="">{t('notif.filterAllTemplates')}</option>
                    {templates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.code} — {tpl.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="date"
                    value={dateFrom}
                    aria-label={t('badgeStats.dateFrom')}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold text-on-surface"
                  />
                  <span className="text-xs text-outline">→</span>
                  <input
                    type="date"
                    value={dateTo}
                    aria-label={t('badgeStats.dateTo')}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold text-on-surface"
                  />

                  <select
                    value={sort}
                    aria-label={t('notif.sortLabel')}
                    onChange={(e) => {
                      setSort(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold text-on-surface focus:outline-none focus:border-primary"
                  >
                    <option value="createdAt,desc">{t('notif.sortCreatedDesc')}</option>
                    <option value="scheduledAt,asc">{t('notif.sortScheduledAsc')}</option>
                    <option value="completedAt,desc">{t('notif.sortCompletedDesc')}</option>
                    <option value="name,asc">{t('notif.sortNameAsc')}</option>
                  </select>

                  <button
                    type="button"
                    disabled={!hasActiveFilters}
                    onClick={() => {
                      setStatusTab('ALL');
                      setSearch('');
                      setDebouncedSearch('');
                      setTemplateFilter('');
                      setDateFrom('');
                      setDateTo('');
                      setPage(1);
                    }}
                    className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 hover:bg-surface-container text-xs font-bold text-on-surface-variant cursor-pointer disabled:opacity-40 disabled:pointer-events-none transition-opacity"
                  >
                    {t('badgeStats.clearFilters')}
                  </button>

                  <button
                    type="button"
                    onClick={() => void fetchCampaigns()}
                    className="h-9 w-9 rounded-xl bg-surface-container-lowest border border-outline-variant/50 hover:bg-surface-container flex items-center justify-center text-on-surface-variant cursor-pointer"
                    title={t('notif.refreshTitle')}
                    aria-label={t('notif.refreshTitle')}
                  >
                    <RefreshCw className={`w-[17px] h-[17px] ${loading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {invalidDateRange && (
                <p className="text-xs font-semibold text-error dark:text-red-400">
                  {t('badgeStats.invalidDateRange')}
                </p>
              )}
            </div>

            {/* Table */}
            <div
              className="relative flex-1 min-h-0 overflow-auto"
              onScroll={() => {
                if (openMenu) setOpenMenu(null);
              }}
            >
              {loading && hasLoadedOnce && (
                <div className="sticky top-0 inset-x-0 h-0.5 bg-primary/70 animate-pulse z-20 pointer-events-none" />
              )}
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-surface-container-low">
                  <tr className="bg-surface-container-low border-b border-outline-variant/30 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                    <th className="py-2.5 px-4 w-14 text-center">{t('common.colIndex')}</th>
                    <th className="py-2.5 px-4">{t('notif.colContent')}</th>
                    <th className="py-2.5 px-4">{t('notif.colAudience')}</th>
                    <th className="py-2.5 px-4">{t('notif.colSendTime')}</th>
                    <th className="py-2.5 px-4 text-right">{t('notif.colDelivery')}</th>
                    <th className="py-2.5 px-4">{t('common.status')}</th>
                    <th className="py-2.5 px-5 text-right">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y divide-outline-variant/25 text-xs transition-opacity duration-150 ${
                    loading && hasLoadedOnce ? 'opacity-60' : 'opacity-100'
                  }`}
                >
                  {loading && !hasLoadedOnce && campaigns.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center text-on-surface-variant">
                        <div className="h-40 flex flex-col items-center justify-center gap-2">
                          <Loader2 className="w-6 h-6 animate-spin text-primary" />
                          <span>{t('notif.loading')}</span>
                        </div>
                      </td>
                    </tr>
                  ) : campaigns.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center text-on-surface-variant">
                        <div className="h-40 flex flex-col items-center justify-center gap-2">
                          <BellOff className="w-9 h-9 text-outline" />
                          <span>{t('notif.empty')}</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    campaigns.map((item, idx) => {
                      const isEditable = item.status === 'DRAFT' || item.status === 'SCHEDULED';
                      const linkedTemplate = item.templateId ? templateMap.get(item.templateId) : undefined;
                      const primaryTimestamp =
                        item.status === 'SCHEDULED'
                          ? item.scheduledAt
                          : item.completedAt ?? item.startedAt ?? item.createdAt;
                      const timeHint =
                        item.status === 'SCHEDULED'
                          ? t('notif.timeScheduled')
                          : item.completedAt
                            ? t('notif.timeCompleted')
                            : item.startedAt
                              ? t('notif.timeStarted')
                              : t('notif.timeCreated');

                      return (
                        <tr
                          key={item.id}
                          onClick={() => setDetailTarget(item)}
                          className="hover:bg-surface-container-low/50 transition-colors cursor-pointer"
                        >
                          <td className="py-2.5 px-4 text-center font-bold text-xs text-outline tabular-nums whitespace-nowrap">
                            {(page - 1) * pageSize + idx + 1}
                          </td>
                          <td className="py-2.5 px-4 max-w-md">
                            <div className="flex items-start gap-3">
                              <div className="w-9 h-9 rounded-xl bg-primary-fixed text-primary dark:text-primary-fixed-dim flex items-center justify-center shrink-0 mt-0.5">
                                <Megaphone className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className="text-[10px] font-mono font-bold text-outline"
                                    title={item.id}
                                  >
                                    {formatShortId(item.id)}
                                  </span>
                                  {linkedTemplate && (
                                    <span className="px-1.5 py-0.5 rounded bg-surface-container text-[10px] font-mono font-bold text-primary dark:text-primary-fixed-dim">
                                      {linkedTemplate.code}
                                    </span>
                                  )}
                                </div>
                                <p className="font-bold text-[13px] text-on-surface leading-snug mt-0.5">
                                  {item.name}
                                </p>
                                <p className="text-[11.5px] text-on-surface-variant mt-0.5 line-clamp-1">
                                  {item.titleVi} — {item.bodyVi}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-2.5 px-4">
                            {item.audienceFilter.scope === 'ALL' ? (
                              <span className="inline-flex px-2.5 py-1 rounded-lg bg-secondary-fixed text-on-secondary-fixed text-[11px] font-semibold">
                                {t('notif.audAll')}
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1 max-w-[220px]">
                                {item.audienceFilter.platforms.map((p) => (
                                  <span
                                    key={p}
                                    className="px-2 py-0.5 rounded bg-primary-fixed text-primary dark:text-primary-fixed-dim text-[10.5px] font-bold"
                                  >
                                    {p}
                                  </span>
                                ))}
                                {item.audienceFilter.goals.map((g) => (
                                  <span
                                    key={g}
                                    className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-[10.5px] font-bold"
                                  >
                                    {goalLabel(g)}
                                  </span>
                                ))}
                                {item.audienceFilter.appVersions.map((v) => (
                                  <span
                                    key={v}
                                    className="px-2 py-0.5 rounded bg-surface-container-high text-on-surface text-[10.5px] font-mono font-bold"
                                  >
                                    v{v}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>

                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <p className="font-semibold text-on-surface tabular-nums">
                              {formatDateTimeVn(primaryTimestamp, lang)}
                            </p>
                            <p className="text-[11px] text-on-surface-variant mt-0.5">{timeHint}</p>
                          </td>

                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <p className="font-extrabold text-on-surface tabular-nums">
                              {(item.targetedUsers > 0 ? item.targetedUsers : item.estimatedUsers).toLocaleString(
                                numberLocale
                              )}{' '}
                              <span className="text-[11px] font-semibold text-on-surface-variant">
                                {t('notif.usersUnit')}
                              </span>
                            </p>
                            <p className="text-[11px] text-on-surface-variant mt-0.5 tabular-nums">
                              In-App: {item.deliveredInApp.toLocaleString(numberLocale)} · Push:{' '}
                              {item.pushDispatched.toLocaleString(numberLocale)}
                              {item.failedCount > 0 && (
                                <span className="text-error dark:text-red-400 font-bold">
                                  {' '}
                                  · {t('notif.failedInline', { count: item.failedCount })}
                                </span>
                              )}
                            </p>
                          </td>

                          <td className="py-2.5 px-4 whitespace-nowrap">
                            {renderCampaignStatusBadge(item.status, t)}
                          </td>

                          <td
                            className="py-2.5 px-5 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1.5">
                              {isEditable && (
                                <button
                                  type="button"
                                  disabled={!broadcastEnabled}
                                  onClick={() => openSendModal(item)}
                                  className="px-2.5 py-1.5 rounded-lg bg-primary-fixed/60 hover:bg-primary-fixed text-primary dark:text-primary-fixed-dim text-[11px] font-bold transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                  {t('notif.sendNowBtn')}
                                </button>
                              )}

                              <button
                                type="button"
                                onMouseDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (openMenu?.item.id === item.id) {
                                    setOpenMenu(null);
                                    return;
                                  }
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  const openUpward = window.innerHeight - rect.bottom < 220;
                                  setOpenMenu({
                                    item,
                                    top: openUpward ? undefined : rect.bottom + 4,
                                    bottom: openUpward ? window.innerHeight - rect.top + 4 : undefined,
                                    right: Math.max(8, window.innerWidth - rect.right),
                                  });
                                }}
                                className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant cursor-pointer"
                                aria-label={t('notif.actionMenuAria')}
                              >
                                <MoreHorizontal className="w-[18px] h-[18px]" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <TablePagination
              totalItems={total}
              page={page}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              pageSizeOptions={[5, 10, 20, 50]}
              itemLabel={t('notif.itemLabel')}
            />
          </div>

          {openMenu && (
            <div
              ref={actionMenuRef}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{
                top: openMenu.top,
                bottom: openMenu.bottom,
                right: openMenu.right,
              }}
              className="fixed w-48 rounded-xl bg-surface-container-lowest border border-outline-variant/50 shadow-xl z-40 p-1.5 text-left"
            >
              <button
                type="button"
                onClick={() => {
                  const target = openMenu.item;
                  setOpenMenu(null);
                  setDetailTarget(target);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                <Eye className="w-4 h-4 text-primary dark:text-primary-fixed-dim" />
                {t('common.viewDetails')}
              </button>

              {(openMenu.item.status === 'DRAFT' || openMenu.item.status === 'SCHEDULED') && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const target = openMenu.item;
                      setOpenMenu(null);
                      onEditCampaign(target);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-on-surface hover:bg-surface-container-low cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4 text-on-surface-variant" />
                    {t('common.edit')}
                  </button>
                  <button
                    type="button"
                    disabled={!broadcastEnabled}
                    onClick={() => {
                      const target = openMenu.item;
                      setOpenMenu(null);
                      openScheduleModal(target);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-on-surface hover:bg-surface-container-low disabled:opacity-50 cursor-pointer"
                  >
                    <CalendarClock className="w-4 h-4 text-tertiary" />
                    {openMenu.item.status === 'SCHEDULED'
                      ? t('notif.reschedule')
                      : t('notif.scheduleBtn')}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  const target = openMenu.item;
                  setOpenMenu(null);
                  onCreateCampaign({ cloneFrom: target });
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                <Copy className="w-4 h-4 text-on-surface-variant" />
                {t('notif.menuClone')}
              </button>

              {(openMenu.item.status === 'DRAFT' || openMenu.item.status === 'SCHEDULED') && (
                <button
                  type="button"
                  onClick={() => {
                    const target = openMenu.item;
                    setOpenMenu(null);
                    openCancelModal(target);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-error dark:text-red-400 hover:bg-error-container/50 cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  {t('notif.cancelCampaign')}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* Campaign Detail Drawer */}
      <NotificationCampaignDetailDrawer
        campaignId={detailTarget?.id ?? null}
        initialCampaign={detailTarget}
        broadcastEnabled={broadcastEnabled}
        onClose={() => setDetailTarget(null)}
        onEdit={(c) => {
          setDetailTarget(null);
          onEditCampaign(c);
        }}
        onClone={(c) => {
          setDetailTarget(null);
          onCreateCampaign({ cloneFrom: c });
        }}
        onRequestSendNow={(c) => openSendModal(c)}
        onRequestSchedule={(c) => openScheduleModal(c)}
        onRequestCancel={(c) => openCancelModal(c)}
      />

      {/* Send Now Modal */}
      {sendModalCampaign && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => setSendModalCampaign(null)}
        >
          <form
            onSubmit={handleSendNowSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-outline-variant/30 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-on-surface">{t('notif.sendModalTitle')}</h3>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setSendModalCampaign(null)}
                className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="rounded-xl bg-surface-container-low p-3.5 space-y-1">
                <p className="font-bold text-on-surface">{sendModalCampaign.name}</p>
                <p className="text-on-surface-variant">
                  {t('notif.sendModalEstimate', {
                    count: sendModalCampaign.estimatedUsers.toLocaleString(numberLocale),
                  })}
                </p>
              </div>

              {sendModalCampaign.estimatedUsers >= largeThreshold && (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendConfirmLarge}
                    onChange={(e) => setSendConfirmLarge(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-primary"
                  />
                  <span className="text-amber-900 dark:text-amber-200 font-semibold leading-relaxed">
                    {t('notif.largeAudienceConfirm', {
                      count: sendModalCampaign.estimatedUsers.toLocaleString(numberLocale),
                      threshold: largeThreshold.toLocaleString(numberLocale),
                    })}
                  </span>
                </label>
              )}

              <div>
                <label className="block font-bold text-on-surface mb-1">
                  {t('notif.reasonLabel')} <span className="text-error">*</span>
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={sendReason}
                  onChange={(e) => setSendReason(e.target.value)}
                  placeholder={t('notif.reasonPlaceholder')}
                  className="w-full p-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs focus:outline-none focus:border-primary"
                />
                <p className="text-[10.5px] text-on-surface-variant mt-1">{t('notif.reasonHint')}</p>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-surface-container-low border-t border-outline-variant/30 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSendModalCampaign(null)}
                className="h-9 px-4 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={submittingAction}
                className="h-9 px-4 rounded-xl bg-primary text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {submittingAction ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{t('notif.sendNowBtn')}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Schedule / Reschedule Modal */}
      {scheduleModalCampaign && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => setScheduleModalCampaign(null)}
        >
          <form
            onSubmit={handleScheduleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-outline-variant/30 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-on-surface">{t('notif.scheduleModalTitle')}</h3>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setScheduleModalCampaign(null)}
                className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="font-bold text-on-surface">{scheduleModalCampaign.name}</p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">
                    {t('notifCreate.sendDate')}
                  </label>
                  <input
                    type="date"
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">
                    {t('notifCreate.sendTime')}
                  </label>
                  <input
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-on-surface mb-1">
                  {t('notif.reasonLabel')} <span className="text-error">*</span>
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={scheduleReason}
                  onChange={(e) => setScheduleReason(e.target.value)}
                  placeholder={t('notif.reasonPlaceholder')}
                  className="w-full p-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs focus:outline-none focus:border-primary"
                />
                <p className="text-[10.5px] text-on-surface-variant mt-1">{t('notif.reasonHint')}</p>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-surface-container-low border-t border-outline-variant/30 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setScheduleModalCampaign(null)}
                className="h-9 px-4 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={submittingAction}
                className="h-9 px-4 rounded-xl bg-primary text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {submittingAction ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>{t('notif.confirmScheduleBtn')}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cancel Campaign Modal */}
      {cancelModalCampaign && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => setCancelModalCampaign(null)}
        >
          <form
            onSubmit={handleCancelSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-outline-variant/30 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-on-surface">{t('notif.cancelModalTitle')}</h3>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setCancelModalCampaign(null)}
                className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-on-surface-variant">
                {t('notif.cancelModalDesc', { name: cancelModalCampaign.name })}
              </p>
              <div>
                <label className="block font-bold text-on-surface mb-1">
                  {t('notif.reasonLabel')} <span className="text-error">*</span>
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder={t('notif.reasonPlaceholder')}
                  className="w-full p-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs focus:outline-none focus:border-primary"
                />
                <p className="text-[10.5px] text-on-surface-variant mt-1">{t('notif.reasonHint')}</p>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-surface-container-low border-t border-outline-variant/30 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelModalCampaign(null)}
                className="h-9 px-4 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={submittingAction}
                className="h-9 px-4 rounded-xl bg-error text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {submittingAction && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{t('notif.cancelCampaign')}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
