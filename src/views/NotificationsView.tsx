import React, { useMemo, useState } from 'react';
import { KALLO_ASSETS } from '../constants/assets';
import { PushCampaignItem, PushCampaignStatus } from '../types/kallo';
import { formatDisplayError } from '../utils/errorMessage';
import { SafeImage } from '../components/SafeImage';
import { ToastMessage } from '../components/Toast';
import { AppIcon } from '../components/AppIcon';
import {
  BellOff,
  BellPlus,
  CalendarClock,
  Copy,
  Download,
  Eye,
  Loader2,
  MailCheck,
  Megaphone,
  MoreHorizontal,
  MousePointerClick,
  Network,
  PieChart,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { TablePagination } from '../components/TablePagination';
import { useI18n } from '../contexts/LanguageContext';
import { translateDomainLabel } from '../utils/i18n';
import { formatShortId } from '../utils/formatId';

interface NotificationsViewProps {
  campaigns: PushCampaignItem[];
  onCreateNew: () => void;
  onCancelSchedule: (id: string) => void;
  onRetryFailed: (id: string) => void;
  onDuplicateCampaign: (campaign: PushCampaignItem) => void;
  onDeleteCampaign: (id: string) => void;
  onCheckGateway?: () => Promise<{ fcmMs: number; apnsMs: number }>;
  onNotify: (type: ToastMessage['type'], title: string, description?: string) => void;
}

type StatusTab = 'all' | 'sent' | 'scheduled' | 'failed';
type AudienceFilter = 'all_segments' | 'all' | 'vip' | 'diabetes' | 'bp' | 'inactive';
type DateRangeFilter = '30' | '7' | '90' | 'custom';

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  campaigns,
  onCreateNew,
  onCancelSchedule,
  onRetryFailed,
  onDuplicateCampaign,
  onDeleteCampaign,
  onCheckGateway,
  onNotify,
}) => {
  const { lang, numberLocale, t } = useI18n();
  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [search, setSearch] = useState('');
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>('all_segments');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('30');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [detailCampaign, setDetailCampaign] = useState<PushCampaignItem | null>(null);
  const [previewCampaignId, setPreviewCampaignId] = useState<string>(campaigns[0]?.id ?? '');
  const [previewPlatform, setPreviewPlatform] = useState<'ios' | 'android'>('ios');

  const [gatewayModalOpen, setGatewayModalOpen] = useState(false);
  const [fcmHighPriority, setFcmHighPriority] = useState(true);
  const [apnsProduction, setApnsProduction] = useState(true);
  const [batchThrottle, setBatchThrottle] = useState<'10k' | '15k' | '30k'>('15k');
  const [checkingGateway, setCheckingGateway] = useState(false);
  const [gatewayPingMs, setGatewayPingMs] = useState<{ fcm: number | null; apns: number | null }>({ fcm: null, apns: null });

  const stats = useMemo(() => {
    const sentList = campaigns.filter((c) => c.status === 'sent');
    const scheduledList = campaigns.filter((c) => c.status === 'scheduled');
    const failedList = campaigns.filter((c) => c.status === 'failed');
    const rated = sentList.filter((c) => typeof c.readRate === 'number');
    const avgCtr =
      rated.length > 0
        ? (rated.reduce((acc, c) => acc + (c.readRate ?? 0), 0) / rated.length).toFixed(1)
        : '0.0';
    return {
      total: campaigns.length,
      sent: sentList.length,
      scheduled: scheduledList.length,
      failed: failedList.length,
      avgCtr,
    };
  }, [campaigns]);

  const audienceDistribution = useMemo(() => {
    const total = campaigns.length;
    const allCount = campaigns.filter((c) => c.audienceKey === 'all').length;
    const healthCount = campaigns.filter((c) => c.audienceKey === 'diabetes' || c.audienceKey === 'bp').length;
    const vipCount = campaigns.filter((c) => c.audienceKey === 'vip').length;
    const pct = (count: number) => (total > 0 ? Math.round((count / total) * 100) : 0);
    return [
      { label: t('notif.audAll'), pct: pct(allCount), color: 'bg-primary', sub: t('notif.segAllSub') },
      { label: t('notif.segHealth'), pct: pct(healthCount), color: 'bg-tertiary-container', sub: t('notif.segHealthSub') },
      { label: t('notif.segVip'), pct: pct(vipCount), color: 'bg-emerald-500', sub: t('notif.segVipSub') },
    ];
  }, [campaigns, t]);

  const filteredCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusTab !== 'all' && c.status !== statusTab) return false;
      if (audienceFilter !== 'all_segments' && c.audienceKey !== audienceFilter) return false;
      if (
        q &&
        !c.title.toLowerCase().includes(q) &&
        !c.body.toLowerCase().includes(q) &&
        !c.id.toLowerCase().includes(q) &&
        !c.audienceLabel.toLowerCase().includes(q) &&
        !translateDomainLabel(c.audienceLabel, lang).toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [campaigns, statusTab, audienceFilter, search, lang]);

  const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedCampaigns = filteredCampaigns.slice((safePage - 1) * pageSize, safePage * pageSize);

  const previewCampaign = useMemo(
    () => campaigns.find((c) => c.id === previewCampaignId) ?? filteredCampaigns[0] ?? campaigns[0],
    [campaigns, previewCampaignId, filteredCampaigns]
  );

  const handleExportCsv = () => {
    const header =
      lang === 'en'
        ? 'ID,Title,Audience,Time,Recipients,Read Rate (%),Status\n'
        : 'ID,Tiêu đề,Đối tượng,Thời gian,Số thiết bị,Tỷ lệ đọc (%),Trạng thái\n';
    const body = filteredCampaigns
      .map(
        (c) =>
          `"${c.id}","${c.title.replace(/"/g, '""')}","${translateDomainLabel(c.audienceLabel, lang)}","${c.timeDisplay}",${c.recipientsCount},${c.readRate ?? ''},"${c.status}"`
      )
      .join('\n');
    const blob = new Blob(['\ufeff' + header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kallo-push-history.csv';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', t('notif.exportTitle'), t('notif.exportDesc', { count: filteredCampaigns.length }));
  };

  const handleCheckGateway = async () => {
    setCheckingGateway(true);
    try {
      const res = onCheckGateway
        ? await onCheckGateway()
        : { fcmMs: 36, apnsMs: 41 };
      setGatewayPingMs({ fcm: res.fcmMs, apns: res.apnsMs });
      onNotify(
        'success',
        t('notif.gatewayOkTitle'),
        `FCM Gateway: ${res.fcmMs}ms • APNs Production: ${res.apnsMs}ms`
      );
    } catch (err) {
      onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
    } finally {
      setCheckingGateway(false);
    }
  };

  const renderStatusPill = (status: PushCampaignStatus) => {
    if (status === 'sent') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          {t('notif.tabSent')}
        </span>
      );
    }
    if (status === 'scheduled') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          {t('notif.tabScheduled')}
        </span>
      );
    }
    if (status === 'failed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-error-container text-on-error-container">
          <span className="w-1.5 h-1.5 rounded-full bg-error" />
          {t('notif.statusFailed')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-surface-container-high text-on-surface-variant">
        <span className="w-1.5 h-1.5 rounded-full bg-outline" />
        {t('common.draft')}
      </span>
    );
  };

  const audienceLabelsMap: Record<AudienceFilter, string> = {
    all_segments: t('notif.audAllSegments'),
    all: t('notif.audAll'),
    vip: t('notif.audVip'),
    diabetes: t('notif.audDiabetes'),
    bp: t('notif.audBp'),
    inactive: t('notif.audInactive'),
  };

  const statusLabelsMap: Record<Exclude<StatusTab, 'all'>, string> = {
    sent: t('notif.tabSent'),
    scheduled: t('notif.tabScheduled'),
    failed: t('notif.tabFailed'),
  };

  const currentRateLabel =
    batchThrottle === '10k' ? t('notif.rate10k') : batchThrottle === '30k' ? t('notif.rate30k') : t('notif.rate15k');

  return (
    <div className="space-y-6" onClick={() => setOpenMenuId(null)}>
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">{t('notif.title')}</h1>
          <p className="text-sm text-on-surface-variant mt-1">
            {t('notif.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setGatewayModalOpen(true)}
            className="h-10 px-3.5 rounded-xl border border-outline-variant/60 bg-surface-container-lowest hover:bg-surface-container-low text-xs font-bold text-on-surface flex items-center gap-2 transition-colors"
          >
            <SlidersHorizontal className="w-[18px] h-[18px] text-primary dark:text-primary-fixed-dim" />
            {t('notif.gatewayBtn')}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-10 px-3.5 rounded-xl border border-outline-variant/60 bg-surface-container-lowest hover:bg-surface-container-low text-xs font-bold text-on-surface flex items-center gap-2 transition-colors"
          >
            <Download className="w-[18px] h-[18px] text-on-surface-variant" />
            {t('common.exportReport')}
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="h-10 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-md shadow-primary/20 hover:opacity-95 flex items-center gap-2 transition-all"
          >
            <BellPlus className="w-[18px] h-[18px]" />
            {t('notif.createBtn')}
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('notif.kpiTotal')}</span>
            <span className="w-9 h-9 rounded-xl bg-primary-fixed text-primary dark:text-primary-fixed-dim flex items-center justify-center">
              <Megaphone className="w-5 h-5" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-on-surface mt-3 tabular-nums">{stats.total}</p>
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1.5 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            {t('notif.kpiTotalSub')}
          </p>
        </div>

        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('notif.kpiSent')}</span>
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 flex items-center justify-center">
              <MailCheck className="w-5 h-5" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-on-surface mt-3 tabular-nums">{stats.sent}</p>
          <p className="text-xs font-semibold text-on-surface-variant mt-1.5">{t('notif.kpiSentSub')}</p>
        </div>

        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('notif.kpiScheduled')}</span>
            <span className="w-9 h-9 rounded-xl bg-tertiary-fixed text-tertiary flex items-center justify-center">
              <CalendarClock className="w-5 h-5" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-on-surface mt-3 tabular-nums">{stats.scheduled}</p>
          <p className="text-xs font-semibold text-tertiary mt-1.5">{t('notif.kpiScheduledSub')}</p>
        </div>

        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('notif.kpiCtr')}</span>
            <span className="w-9 h-9 rounded-xl bg-secondary-fixed text-primary dark:text-primary-fixed-dim flex items-center justify-center">
              <MousePointerClick className="w-5 h-5" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-on-surface mt-3 tabular-nums">{stats.avgCtr}%</p>
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1.5">{t('notif.kpiCtrSub')}</p>
        </div>
      </div>

      {/* Main Card: Tabs + Filters + Table */}
      <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 shadow-xs overflow-hidden">
        {/* Status Tabs */}
        <div className="px-5 pt-4 border-b border-outline-variant/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'all', label: t('notif.tabAll'), count: campaigns.length },
                { id: 'sent', label: t('notif.tabSent'), count: campaigns.filter((c) => c.status === 'sent').length },
                { id: 'scheduled', label: t('notif.tabScheduled'), count: campaigns.filter((c) => c.status === 'scheduled').length },
                { id: 'failed', label: t('notif.tabFailed'), count: campaigns.filter((c) => c.status === 'failed').length },
              ] as { id: StatusTab; label: string; count: number }[]
            ).map((tab) => {
              const active = statusTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setStatusTab(tab.id);
                    setPage(1);
                  }}
                  className={`px-3.5 py-2.5 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
                    active
                      ? 'border-primary text-primary dark:text-primary-fixed-dim'
                      : 'border-transparent text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                      active
                        ? 'bg-primary-fixed text-primary dark:text-primary-fixed-dim'
                        : tab.id === 'failed' && tab.count > 0
                        ? 'bg-error-container text-on-error-container'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="text-xs font-semibold text-on-surface-variant pb-2 tabular-nums">
            {t('notif.showingCampaigns', { count: filteredCampaigns.length })}
          </span>
        </div>

        {/* Filter Bar */}
        <div className="p-4 bg-surface-container-low/60 border-b border-outline-variant/25 space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-[18px] h-[18px] text-outline absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t('notif.searchPlaceholder')}
                className="w-full h-10 pl-9.5 pr-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={audienceFilter}
                aria-label={t('notif.audAllSegments')}
                onChange={(e) => {
                  setAudienceFilter(e.target.value as AudienceFilter);
                  setPage(1);
                }}
                className="h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold text-on-surface focus:outline-none focus:border-primary"
              >
                <option value="all_segments">{t('notif.audAllSegments')}</option>
                <option value="all">{t('notif.audAll')}</option>
                <option value="vip">{t('notif.audVip')}</option>
                <option value="diabetes">{t('notif.audDiabetes')}</option>
                <option value="bp">{t('notif.audBp')}</option>
                <option value="inactive">{t('notif.audInactive')}</option>
              </select>

              <select
                value={dateRange}
                aria-label={t('notif.range30')}
                onChange={(e) => {
                  setDateRange(e.target.value as DateRangeFilter);
                  setPage(1);
                }}
                className="h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold text-on-surface focus:outline-none focus:border-primary"
              >
                <option value="30">{t('notif.range30')}</option>
                <option value="7">{t('notif.range7')}</option>
                <option value="90">{t('notif.range90')}</option>
                <option value="custom">{t('notif.rangeCustom')}</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  setStatusTab('all');
                  setAudienceFilter('all_segments');
                  setDateRange('30');
                  setSearch('');
                  setPage(1);
                  onNotify('info', t('notif.refreshedTitle'), t('notif.refreshedDesc'));
                }}
                className="h-10 w-10 rounded-xl bg-surface-container-lowest border border-outline-variant/50 hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
                title={t('notif.refreshTitle')}
                aria-label={t('notif.refreshTitle')}
              >
                <RefreshCw className="w-[18px] h-[18px]" />
              </button>
            </div>
          </div>

          {/* Active Filter Chips */}
          {(statusTab !== 'all' || audienceFilter !== 'all_segments' || search.trim() !== '') && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-on-surface-variant">{t('notif.filtering')}</span>
              {statusTab !== 'all' && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusTab('all');
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed-variant text-[11px] font-bold"
                >
                  {t('notif.chipStatus', { val: statusLabelsMap[statusTab] })}
                  <X className="w-[13px] h-[13px]" />
                </button>
              )}
              {audienceFilter !== 'all_segments' && (
                <button
                  type="button"
                  onClick={() => {
                    setAudienceFilter('all_segments');
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] font-bold"
                >
                  {t('notif.chipAudience', { val: audienceLabelsMap[audienceFilter] })}
                  <X className="w-[13px] h-[13px]" />
                </button>
              )}
              {search.trim() !== '' && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-high text-on-surface text-[11px] font-bold"
                >
                  {t('notif.chipKeyword', { val: search })}
                  <X className="w-[13px] h-[13px]" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low/50 border-b border-outline-variant/30 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                <th className="py-3.5 px-5">{t('notif.colContent')}</th>
                <th className="py-3.5 px-4">{t('notif.colAudience')}</th>
                <th className="py-3.5 px-4">{t('notif.colSendTime')}</th>
                <th className="py-3.5 px-4 text-right">{t('notif.colSentCount')}</th>
                <th className="py-3.5 px-4">{t('notif.colReadRate')}</th>
                <th className="py-3.5 px-4">{t('common.status')}</th>
                <th className="py-3.5 px-5 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25 text-xs">
              {filteredCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-on-surface-variant">
                    <BellOff className="w-9 h-9 text-outline mx-auto mb-2" />
                    {t('notif.empty')}
                  </td>
                </tr>
              ) : (
                pagedCampaigns.map((item) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-surface-container-low/50 transition-colors ${
                      previewCampaign?.id === item.id ? 'bg-primary-fixed/15' : ''
                    }`}
                  >
                    <td className="py-4 px-5 max-w-md">
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl ${item.iconBg} ${item.iconColor} flex items-center justify-center shrink-0 mt-0.5`}
                        >
                          <AppIcon name={item.icon} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono font-bold text-outline" title={item.id}>{formatShortId(item.id)}</span>
                            <button
                              type="button"
                              onClick={() => setPreviewCampaignId(item.id)}
                              className="text-[10px] font-bold text-primary dark:text-primary-fixed-dim hover:underline"
                            >
                              {t('notif.previewOnDevice')}
                            </button>
                          </div>
                          <p className="font-bold text-[13px] text-on-surface leading-snug mt-0.5">{item.title}</p>
                          <p className="text-[11.5px] text-on-surface-variant mt-0.5 line-clamp-2">{item.body}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      <span className={`inline-flex px-2.5 py-1 rounded-lg text-[11px] font-semibold ${item.audienceBadgeCls}`}>
                        {translateDomainLabel(item.audienceLabel, lang)}
                      </span>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      <p className="font-semibold text-on-surface tabular-nums">{item.timeDisplay}</p>
                      <p className="text-[11px] text-on-surface-variant mt-0.5">{item.timeSubtext}</p>
                    </td>

                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <p className="font-extrabold text-on-surface tabular-nums">
                        {item.recipientsCount.toLocaleString(numberLocale)}
                      </p>
                      <p
                        className={`text-[11px] mt-0.5 ${
                          item.status === 'failed' ? 'text-error dark:text-red-400 font-semibold' : 'text-on-surface-variant'
                        }`}
                      >
                        {item.recipientsSubtext}
                      </p>
                    </td>

                    <td className="py-4 px-4 min-w-[140px]">
                      {item.readRate !== null ? (
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                            <span className="text-on-surface tabular-nums">{item.readRate}%</span>
                            <span className="text-on-surface-variant font-medium">{item.readCountText}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-primary to-primary-container"
                              style={{ width: `${Math.min(100, item.readRate)}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-outline italic">{t('notif.noStats')}</span>
                      )}
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">{renderStatusPill(item.status)}</td>

                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 relative">
                        {item.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => onCancelSchedule(item.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-300 text-[11px] font-bold transition-colors"
                          >
                            {t('notif.cancelSchedule')}
                          </button>
                        )}
                        {item.status === 'failed' && (
                          <button
                            type="button"
                            onClick={() => onRetryFailed(item.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-error-container hover:bg-error/15 text-on-error-container text-[11px] font-bold transition-colors"
                          >
                            {t('notif.retrySend')}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId((prev) => (prev === item.id ? null : item.id));
                          }}
                          className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
                          aria-label={t('notif.actionMenuAria')}
                        >
                          <MoreHorizontal className="w-[18px] h-[18px]" />
                        </button>

                        {openMenuId === item.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 top-9 w-44 rounded-xl bg-surface-container-lowest border border-outline-variant/50 shadow-xl z-30 p-1.5 text-left"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setDetailCampaign(item);
                                setOpenMenuId(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-on-surface hover:bg-surface-container-low"
                            >
                              <Eye className="w-4 h-4 text-primary dark:text-primary-fixed-dim" />
                              {t('common.viewDetails')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDuplicateCampaign(item);
                                setOpenMenuId(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-on-surface hover:bg-surface-container-low"
                            >
                              <Copy className="w-4 h-4 text-on-surface-variant" />
                              {t('notif.menuDuplicate')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteCampaign(item.id);
                                setOpenMenuId(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-error dark:text-red-400 hover:bg-error-container/50"
                            >
                              <Trash2 className="w-4 h-4" />
                              {t('common.delete')}
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          totalItems={filteredCampaigns.length}
          page={safePage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[5, 7, 10, 20, 50]}
          itemLabel={t('notif.itemLabel')}
        />
      </div>

      {/* Bottom 3 Insight Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Widget 1: Preview Push */}
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-on-surface">{t('notif.previewWidgetTitle')}</h3>
              <p className="text-[11px] text-on-surface-variant">{t('notif.previewWidgetSub')}</p>
            </div>
            <div className="inline-flex rounded-lg bg-surface-container p-0.5">
              <button
                type="button"
                onClick={() => setPreviewPlatform('ios')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  previewPlatform === 'ios' ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs' : 'text-on-surface-variant'
                }`}
              >
                iOS
              </button>
              <button
                type="button"
                onClick={() => setPreviewPlatform('android')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  previewPlatform === 'android' ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs' : 'text-on-surface-variant'
                }`}
              >
                Android
              </button>
            </div>
          </div>

          {previewCampaign && (
            <div
              className={`rounded-2xl p-3.5 border ${
                previewPlatform === 'ios'
                  ? 'bg-gradient-to-br from-[#23193b] to-[#3c236e] text-white border-white/10'
                  : 'bg-surface-container-low text-on-surface border-outline-variant/40'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] opacity-80 mb-2">
                <span className="font-bold flex items-center gap-1.5">
                  <SafeImage
                    src={KALLO_ASSETS.logo}
                    alt="Kallo"
                    className="w-4 h-4 rounded-sm object-cover shrink-0"
                    fallbackText="K"
                    fallbackClassName="bg-primary text-white text-[9px]"
                  />
                  KALLO HEALTH • {previewPlatform === 'ios' ? 'iOS 18' : 'Android 15'}
                </span>
                <span>{t('notif.now')}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold leading-snug">{previewCampaign.title}</p>
                  <p className="text-[11px] opacity-80 mt-1 line-clamp-2">{previewCampaign.body}</p>
                </div>
                <SafeImage
                  src={previewCampaign.bannerImage ?? ''}
                  alt="Preview"
                  className="w-11 h-11 rounded-lg object-cover shrink-0"
                  fallbackIcon="notifications"
                />
              </div>
              <div className="mt-2.5 pt-2 border-t border-current/10 flex items-center justify-between text-[10px] font-mono opacity-75">
                <span>{previewCampaign.deepLink}</span>
                <span title={previewCampaign.id}>{formatShortId(previewCampaign.id)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Widget 2: Audience Segments */}
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-on-surface">{t('notif.segWidgetTitle')}</h3>
              <p className="text-[11px] text-on-surface-variant">{t('notif.segWidgetSub')}</p>
            </div>
            <PieChart className="w-5 h-5 text-primary dark:text-primary-fixed-dim" />
          </div>

          <div className="space-y-3.5 pt-1">
            {audienceDistribution.map((seg) => (
              <div key={seg.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-on-surface">{seg.label}</span>
                  <span className="font-extrabold text-on-surface tabular-nums">{seg.pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-surface-container-high overflow-hidden">
                  <div className={`h-full rounded-full ${seg.color}`} style={{ width: `${seg.pct}%` }} />
                </div>
                <p className="text-[11px] text-on-surface-variant">{seg.sub}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Widget 3: Gateway Health */}
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-on-surface">{t('notif.gatewayWidgetTitle')}</h3>
                <p className="text-[11px] text-on-surface-variant">{t('notif.gatewayWidgetSub')}</p>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {t('notif.gatewayStable')}
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              <div className="rounded-xl bg-surface-container-low p-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 flex items-center justify-center">
                    <Zap className="w-[18px] h-[18px]" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-on-surface">FCM (Firebase Cloud Messaging)</p>
                    <p className="text-[11px] text-on-surface-variant">
                      {gatewayPingMs.fcm !== null ? t('notif.latency', { ms: gatewayPingMs.fcm }) : '—'}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">—</span>
              </div>

              <div className="rounded-xl bg-surface-container-low p-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-primary-fixed text-primary dark:text-primary-fixed-dim flex items-center justify-center">
                    <Smartphone className="w-[18px] h-[18px]" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-on-surface">APNs Production (Apple Push)</p>
                    <p className="text-[11px] text-on-surface-variant">
                      {gatewayPingMs.apns !== null ? t('notif.latency', { ms: gatewayPingMs.apns }) : '—'}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">—</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={checkingGateway}
            onClick={handleCheckGateway}
            className="w-full h-10 rounded-xl border border-primary/30 bg-primary-fixed/40 hover:bg-primary-fixed text-primary dark:text-primary-fixed-dim text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            {checkingGateway ? (
              <Loader2 className="w-[18px] h-[18px] animate-spin" />
            ) : (
              <Network className="w-[18px] h-[18px]" />
            )}
            {checkingGateway ? t('notif.checkingGateway') : t('notif.checkGateway')}
          </button>
        </div>
      </div>

      {/* Campaign Detail Modal */}
      {detailCampaign && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => setDetailCampaign(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-outline-variant/30 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-primary-fixed text-primary dark:text-primary-fixed-dim">
                  <span title={detailCampaign.id}>{formatShortId(detailCampaign.id)}</span>
                </span>
                <h3 className="text-base font-extrabold text-on-surface">{t('notif.detailTitle')}</h3>
              </div>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setDetailCampaign(null)}
                className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div>
                <p className="text-[11px] font-bold uppercase text-outline">{t('notif.detailHeading')}</p>
                <p className="text-sm font-extrabold text-on-surface mt-1">{detailCampaign.title}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase text-outline">{t('notif.detailBody')}</p>
                <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">{detailCampaign.body}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-container-low p-3.5">
                <div>
                  <p className="text-[11px] text-on-surface-variant">{t('notif.detailSegment')}</p>
                  <p className="font-bold text-on-surface mt-0.5">{translateDomainLabel(detailCampaign.audienceLabel, lang)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-on-surface-variant">{t('notif.detailTime')}</p>
                  <p className="font-bold text-on-surface mt-0.5">{detailCampaign.timeDisplay}</p>
                </div>
                <div>
                  <p className="text-[11px] text-on-surface-variant">{t('notif.detailTargets')}</p>
                  <p className="font-bold text-on-surface mt-0.5 tabular-nums">
                    {detailCampaign.recipientsCount.toLocaleString(numberLocale)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-on-surface-variant">Deep Link</p>
                  <p className="font-mono font-semibold text-primary dark:text-primary-fixed-dim mt-0.5 truncate">{detailCampaign.deepLink}</p>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-surface-container-low border-t border-outline-variant/30 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  onDuplicateCampaign(detailCampaign);
                  setDetailCampaign(null);
                }}
                className="h-9 px-4 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface hover:bg-surface-container"
              >
                {t('notif.duplicateCampaign')}
              </button>
              <button
                type="button"
                onClick={() => setDetailCampaign(null)}
                className="h-9 px-4 rounded-xl bg-primary text-white text-xs font-bold"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gateway Config Modal */}
      {gatewayModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => setGatewayModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-outline-variant/30 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-on-surface">{t('notif.gatewayModalTitle')}</h3>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setGatewayModalOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low cursor-pointer">
                <div>
                  <p className="font-bold text-on-surface">FCM High-Priority Delivery</p>
                  <p className="text-[11px] text-on-surface-variant">{t('notif.fcmDesc')}</p>
                </div>
                <input
                  type="checkbox"
                  checked={fcmHighPriority}
                  onChange={(e) => setFcmHighPriority(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low cursor-pointer">
                <div>
                  <p className="font-bold text-on-surface">APNs Production Cluster</p>
                  <p className="text-[11px] text-on-surface-variant">{t('notif.apnsDesc')}</p>
                </div>
                <input
                  type="checkbox"
                  checked={apnsProduction}
                  onChange={(e) => setApnsProduction(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
              </label>

              <div>
                <label className="block font-bold text-on-surface mb-1.5">{t('notif.rateLimitLabel')}</label>
                <select
                  value={batchThrottle}
                  aria-label={t('notif.rateLimitLabel')}
                  onChange={(e) => setBatchThrottle(e.target.value as '10k' | '15k' | '30k')}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs font-semibold"
                >
                  <option value="10k">{t('notif.rate10k')}</option>
                  <option value="15k">{t('notif.rate15k')}</option>
                  <option value="30k">{t('notif.rate30k')}</option>
                </select>
              </div>
            </div>
            <div className="px-6 py-4 bg-surface-container-low border-t border-outline-variant/30 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGatewayModalOpen(false)}
                className="h-9 px-4 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setGatewayModalOpen(false);
                  onNotify('success', t('notif.configSavedTitle'), t('notif.configSavedDesc', { rate: currentRateLabel }));
                }}
                className="h-9 px-4 rounded-xl bg-primary text-white text-xs font-bold"
              >
                {t('notif.saveConfig')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
