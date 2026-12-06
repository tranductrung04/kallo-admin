import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Calendar,
  ClipboardCheck,
  Download,
  History,
  Mail,
  Search,
  Users,
  Utensils,
  Zap,
} from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';
import { AdminAuditLogItem, FoodItem, KalloUser, RouteId } from '../types/kallo';
import { SafeImage } from '../components/SafeImage';
import { TablePagination } from '../components/TablePagination';
import { formatChartAxisLabel, getVisibleTickIndices } from '../utils/chartAxis';
import { formatShortId } from '../utils/formatId';

import { DashboardPayload } from '../api/client';

interface DashboardViewProps {
  users: KalloUser[];
  foods?: FoodItem[];
  foodsTotal?: number;
  adminName?: string;
  pendingReviewCount: number;
  serverData?: DashboardPayload | null;
  onTimeframeChange?: (tf: Timeframe) => void;
  onNavigate: (route: RouteId) => void;
  onOpenUserDetail: (userId: string) => void;
  onToggleUserLock: (userId: string) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

type Timeframe = '7d' | '30d' | '90d';

const AUDIT_ACTION_LABELS: Record<string, { vi: string; en: string }> = {
  USER_DISABLED: { vi: 'Khóa tài khoản', en: 'User disabled' },
  USER_ENABLED: { vi: 'Mở khóa tài khoản', en: 'User enabled' },
  SESSION_REVOKED: { vi: 'Thu hồi phiên', en: 'Session revoked' },
  ALL_SESSIONS_REVOKED: { vi: 'Thu hồi mọi phiên', en: 'All sessions revoked' },
  VERIFICATION_EMAIL_SENT: { vi: 'Gửi email xác minh', en: 'Verification sent' },
  PASSWORD_RESET_SENT: { vi: 'Gửi đặt lại mật khẩu', en: 'Password reset sent' },
  ROLE_CHANGED: { vi: 'Đổi vai trò', en: 'Role changed' },
  FOOD_CREATED: { vi: 'Thêm món ăn', en: 'Food created' },
  FOOD_UPDATED: { vi: 'Cập nhật món ăn', en: 'Food updated' },
  FOOD_HIDDEN: { vi: 'Ẩn món ăn', en: 'Food hidden' },
  FOOD_RESTORED: { vi: 'Khôi phục món ăn', en: 'Food restored' },
  FOOD_VERIFIED: { vi: 'Xác minh món ăn', en: 'Food verified' },
  RECIPE_UPDATED: { vi: 'Cập nhật công thức', en: 'Recipe updated' },
  INGREDIENT_CREATED: { vi: 'Thêm nguyên liệu', en: 'Ingredient created' },
  INGREDIENT_UPDATED: { vi: 'Cập nhật nguyên liệu', en: 'Ingredient updated' },
  INGREDIENT_STATUS_CHANGED: { vi: 'Đổi trạng thái nguyên liệu', en: 'Ingredient toggled' },
  AI_CLASS_MAPPED: { vi: 'Ánh xạ AI Class', en: 'AI class mapped' },
  BARCODE_STATUS_CHANGED: { vi: 'Xử lý mã vạch', en: 'Barcode updated' },
  DATA_IMPORTED: { vi: 'Import dữ liệu', en: 'Data imported' },
  SUBMISSION_APPROVED: { vi: 'Duyệt đề xuất món', en: 'Submission approved' },
  SUBMISSION_REJECTED: { vi: 'Từ chối đề xuất món', en: 'Submission rejected' },
  ACTIVITY_TYPE_CREATED: { vi: 'Thêm loại hoạt động', en: 'Activity created' },
  ACTIVITY_TYPE_UPDATED: { vi: 'Cập nhật hoạt động', en: 'Activity updated' },
  ACTIVITY_TYPE_STATUS_CHANGED: { vi: 'Đổi trạng thái hoạt động', en: 'Activity toggled' },
  CHRONIC_CONDITION_CREATED: { vi: 'Thêm bệnh mãn tính', en: 'Condition created' },
  CHRONIC_CONDITION_UPDATED: { vi: 'Cập nhật bệnh mãn tính', en: 'Condition updated' },
  CHRONIC_CONDITION_STATUS_CHANGED: { vi: 'Đổi trạng thái bệnh', en: 'Condition toggled' },
  BADGE_CREATED: { vi: 'Tạo huy hiệu', en: 'Badge created' },
  BADGE_UPDATED: { vi: 'Cập nhật huy hiệu', en: 'Badge updated' },
  BADGE_STATUS_CHANGED: { vi: 'Đổi trạng thái huy hiệu', en: 'Badge toggled' },
  GAME_POINTS_ADJUSTED: { vi: 'Điều chỉnh điểm', en: 'Points adjusted' },
  GAME_STREAK_ADJUSTED: { vi: 'Điều chỉnh Streak', en: 'Streak adjusted' },
  NOTIFICATION_TEMPLATE_CREATED: { vi: 'Tạo mẫu thông báo', en: 'Template created' },
  NOTIFICATION_TEMPLATE_UPDATED: { vi: 'Sửa mẫu thông báo', en: 'Template updated' },
  NOTIFICATION_TEMPLATE_STATUS_CHANGED: { vi: 'Đổi trạng thái mẫu', en: 'Template toggled' },
  NOTIFICATION_CAMPAIGN_CREATED: { vi: 'Tạo chiến dịch Push', en: 'Campaign created' },
  NOTIFICATION_CAMPAIGN_UPDATED: { vi: 'Sửa chiến dịch Push', en: 'Campaign updated' },
  NOTIFICATION_CAMPAIGN_SCHEDULED: { vi: 'Lên lịch Push', en: 'Campaign scheduled' },
  NOTIFICATION_CAMPAIGN_SENT: { vi: 'Gửi chiến dịch Push', en: 'Campaign sent' },
  NOTIFICATION_CAMPAIGN_CANCELLED: { vi: 'Hủy chiến dịch Push', en: 'Campaign cancelled' },
};

function formatAuditAction(action: string, lang: 'vi' | 'en'): string {
  const mapped = AUDIT_ACTION_LABELS[action];
  if (mapped) return mapped[lang];
  return action ? action.replace(/_/g, ' ') : '—';
}

function formatAuditTimestamp(iso: string, locale: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const timeStr = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  const dateStr = new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
  }).format(date);
  return `${timeStr} · ${dateStr}`;
}

function getAuditToneClasses(tone: AdminAuditLogItem['actionTone']): string {
  switch (tone) {
    case 'danger':
      return 'bg-error-container text-on-error-container';
    case 'success':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300';
    case 'warning':
      return 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300';
    default:
      return 'bg-primary-fixed text-primary dark:text-primary-fixed-dim';
  }
}

const EMPTY_SERIES: Record<
  Timeframe,
  {
    kpis: { totalUsers: string; activeToday: string; mealLogs: string; newPending: number; growthUsers: string; growthActive: string; growthLogs: string };
    lineLabels: string[];
    lineValues: number[];
    barLabels: string[];
    barValues: number[];
  }
> = {
  '7d': {
    kpis: {
      totalUsers: '0',
      activeToday: '0',
      mealLogs: '0',
      newPending: 0,
      growthUsers: '0%',
      growthActive: '0%',
      growthLogs: '0%',
    },
    lineLabels: ['—', '—', '—', '—', '—', '—', '—'],
    lineValues: [0, 0, 0, 0, 0, 0, 0],
    barLabels: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
    barValues: [0, 0, 0, 0, 0, 0, 0],
  },
  '30d': {
    kpis: {
      totalUsers: '0',
      activeToday: '0',
      mealLogs: '0',
      newPending: 0,
      growthUsers: '0%',
      growthActive: '0%',
      growthLogs: '0%',
    },
    lineLabels: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', '—'],
    lineValues: [0, 0, 0, 0, 0, 0, 0],
    barLabels: ['1', '2', '3', '4', '5', '6', '7'],
    barValues: [0, 0, 0, 0, 0, 0, 0],
  },
  '90d': {
    kpis: {
      totalUsers: '0',
      activeToday: '0',
      mealLogs: '0',
      newPending: 0,
      growthUsers: '0%',
      growthActive: '0%',
      growthLogs: '0%',
    },
    lineLabels: ['M1', '—', 'M2', '—', 'M3', '—', '—'],
    lineValues: [0, 0, 0, 0, 0, 0, 0],
    barLabels: ['M1', 'W2', 'M2', 'W2', 'M3', 'W2', '—'],
    barValues: [0, 0, 0, 0, 0, 0, 0],
  },
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  users,
  foods = [],
  foodsTotal,
  adminName,
  pendingReviewCount,
  serverData,
  onTimeframeChange,
  onNavigate,
  onOpenUserDetail,
  onToggleUserLock,
  onNotify,
}) => {
  const { lang, t, numberLocale } = useI18n();
  const [timeframe, setTimeframe] = useState<Timeframe>('7d');
  const [datePopoverOpen, setDatePopoverOpen] = useState(false);
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [hoverLineIdx, setHoverLineIdx] = useState<number | null>(null);
  const [hoverBarIdx, setHoverBarIdx] = useState<number | null>(null);
  const [userTab, setUserTab] = useState<'all' | 'active' | 'locked'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const fallbackSeries = EMPTY_SERIES[timeframe];
  const rawSeries = useMemo(() => {
    if (!serverData) return fallbackSeries;
    const rawKpis = (serverData.kpis ?? {}) as Partial<typeof fallbackSeries.kpis>;
    return {
      kpis: {
        totalUsers: String(rawKpis.totalUsers ?? fallbackSeries.kpis.totalUsers),
        activeToday: String(rawKpis.activeToday ?? fallbackSeries.kpis.activeToday),
        mealLogs: String(rawKpis.mealLogs ?? fallbackSeries.kpis.mealLogs),
        newPending: Number(rawKpis.newPending ?? fallbackSeries.kpis.newPending) || 0,
        growthUsers: String(rawKpis.growthUsers ?? fallbackSeries.kpis.growthUsers),
        growthActive: String(rawKpis.growthActive ?? fallbackSeries.kpis.growthActive),
        growthLogs: String(rawKpis.growthLogs ?? fallbackSeries.kpis.growthLogs),
      },
      lineLabels:
        Array.isArray(serverData.lineLabels) && serverData.lineLabels.length > 0
          ? serverData.lineLabels
          : fallbackSeries.lineLabels,
      lineValues:
        Array.isArray(serverData.lineValues) && serverData.lineValues.length > 0
          ? serverData.lineValues.map((v) => Number(v) || 0)
          : fallbackSeries.lineValues,
      barLabels:
        Array.isArray(serverData.barLabels) && serverData.barLabels.length > 0
          ? serverData.barLabels
          : fallbackSeries.barLabels,
      barValues:
        Array.isArray(serverData.barValues) && serverData.barValues.length > 0
          ? serverData.barValues.map((v) => Number(v) || 0)
          : fallbackSeries.barValues,
    };
  }, [serverData, fallbackSeries]);
  const series = useMemo(() => {
    if (lang === 'vi' || serverData) return rawSeries;
    if (timeframe === '7d') {
      return {
        ...rawSeries,
        barLabels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      };
    }
    if (timeframe === '30d') {
      return {
        ...rawSeries,
        lineLabels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Wk 5', 'Wk 6', 'Current'],
      };
    }
    return {
      ...rawSeries,
      lineLabels: ['M1', '—', 'M2', '—', 'M3', '—', '—'],
      barLabels: ['M1', 'W2', 'M2', 'W2', 'M3', 'W2', '—'],
    };
  }, [rawSeries, serverData, timeframe, lang]);

  // SVG Line Chart coordinates (width 520, height 180)
  const linePoints = useMemo(() => {
    const vals = series.lineValues.length > 0 ? series.lineValues : [0, 0];
    const min = Math.min(...vals) * 0.85;
    const max = Math.max(...vals) * 1.08;
    const span = max - min || 1;
    const denom = Math.max(1, vals.length - 1);
    return vals.map((v, i) => {
      const x = 28 + (i * (520 - 56)) / denom;
      const y = 152 - ((v - min) / span) * 124;
      return { x, y, value: v, label: series.lineLabels[i] ?? '' };
    });
  }, [series]);

  const isDenseLine = linePoints.length > 14;
  const visibleTickIndices = useMemo(
    () => getVisibleTickIndices(linePoints.length, 6),
    [linePoints.length]
  );
  const nonZeroCount = useMemo(
    () => linePoints.filter((p) => p.value > 0).length,
    [linePoints]
  );
  const activeLineIdx =
    hoverLineIdx !== null && hoverLineIdx >= 0 && hoverLineIdx < linePoints.length
      ? hoverLineIdx
      : linePoints.length - 1;
  const activeLinePoint = linePoints[activeLineIdx] ?? null;
  const hitStripWidth = Math.max(6, (520 - 56) / Math.max(1, linePoints.length - 1));

  const activeBarVal =
    hoverBarIdx !== null && hoverBarIdx >= 0 && hoverBarIdx < series.barValues.length
      ? series.barValues[hoverBarIdx]
      : null;

  const polylinePath = linePoints.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath = `M ${linePoints[0].x},160 L ${linePoints.map((p) => `${p.x},${p.y}`).join(' L ')} L ${linePoints[linePoints.length - 1].x
    },160 Z`;

  const maxBar = Math.max(1, ...series.barValues);

  const foodSourceStats = useMemo(() => {
    const systemCount = foods.filter((f) => f.source === 'system').length;
    const userCount = foods.filter((f) => f.source === 'user').length;
    const barcodeCount = foods.filter((f) => f.source === 'barcode').length;
    const counted = systemCount + userCount + barcodeCount;
    const total = Math.max(foodsTotal ?? 0, foods.length);
    const circumference = 2 * Math.PI * 46; // ~289.0265
    const safeDenom = counted > 0 ? counted : 1;
    const systemLen = counted > 0 ? (systemCount / safeDenom) * circumference : 0;
    const userLen = counted > 0 ? (userCount / safeDenom) * circumference : 0;
    const barcodeLen = counted > 0 ? (barcodeCount / safeDenom) * circumference : 0;
    const systemPct = counted > 0 ? Math.round((systemCount / safeDenom) * 100) : 0;
    const userPct = counted > 0 ? Math.round((userCount / safeDenom) * 100) : 0;
    const barcodePct = counted > 0 ? Math.max(0, 100 - systemPct - userPct) : 0;
    return {
      total,
      systemCount,
      userCount,
      barcodeCount,
      circumference,
      systemLen,
      userLen,
      barcodeLen,
      systemPct,
      userPct,
      barcodePct,
    };
  }, [foods, foodsTotal]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userTab !== 'all' && u.status !== userTab) return false;
      if (
        q &&
        !(u.name ?? '').toLowerCase().includes(q) &&
        !(u.email ?? '').toLowerCase().includes(q) &&
        !(u.id ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, userTab, userSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedUsers = filteredUsers.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleExportReport = () => {
    const csvRows = [
      lang === 'en'
        ? ['Period', 'Total Users', 'Active Today', 'Meal Logs', 'Pending Foods']
        : ['Kỳ báo cáo', 'Tổng người dùng', 'Hoạt động hôm nay', 'Lượt ghi nhật ký', 'Món chờ duyệt'],
      [timeframe, series.kpis.totalUsers, series.kpis.activeToday, series.kpis.mealLogs, String(pendingReviewCount)],
    ];
    const blob = new Blob([csvRows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kallo_overview_${timeframe}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    const tfLabel = timeframe === '7d' ? t('dash.tf7d') : timeframe === '30d' ? t('dash.tf30d') : t('dash.tf90d');
    onNotify('success', t('dash.exportTitle'), t('dash.exportDesc', { tf: tfLabel }));
  };

  return (
    <div className="space-y-6">
      {/* Top Greeting & Timeframe Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-on-surface tracking-tight">
            {adminName?.trim()
              ? t('dash.greetingNamed', { name: adminName.trim().split(/\s+/).slice(-1)[0] })
              : t('dash.greeting')}
          </h1>
          <p className="text-[13.5px] text-on-surface-variant mt-1">
            {t('dash.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 rounded-xl bg-surface-container border border-outline-variant/40">
            {(
              [
                { id: '7d', label: t('dash.tf7d') },
                { id: '30d', label: t('dash.tf30d') },
                { id: '90d', label: t('dash.tf90d') },
              ] as const
            ).map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => {
                  setTimeframe(tf.id);
                  setHoverLineIdx(null);
                  onTimeframeChange?.(tf.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${timeframe === tf.id
                    ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                  }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setDatePopoverOpen((p) => !p)}
              className="h-9.5 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-xs font-bold text-on-surface hover:bg-surface-container-low inline-flex items-center gap-2"
            >
              <Calendar className="w-[17px] h-[17px] text-primary dark:text-primary-fixed-dim" />
              {t('dash.dateOptions')}
            </button>

            {datePopoverOpen && (
              <div className="absolute right-0 top-11 w-72 rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-xl p-4 z-30 space-y-3">
                <p className="text-xs font-extrabold text-on-surface">{t('dash.dateRangeTitle')}</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">{t('dash.fromDate')}</label>
                    <input
                      type="date"
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                      className="w-full h-9 px-2 rounded-lg border border-outline-variant text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">{t('dash.toDate')}</label>
                    <input
                      type="date"
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                      className="w-full h-9 px-2 rounded-lg border border-outline-variant text-xs"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDatePopoverOpen(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-on-surface-variant hover:bg-surface-container"
                  >
                    {t('common.close')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDatePopoverOpen(false);
                      onNotify('info', t('dash.dateAppliedTitle'), `${customStart} → ${customEnd}`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold"
                  >
                    {t('common.apply')}
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportReport}
            className="h-9.5 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm shadow-primary/20 hover:opacity-95 inline-flex items-center gap-2"
          >
            <Download className="w-[17px] h-[17px]" />
            {t('common.exportReport')}
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-[0_2px_10px_rgba(28,26,36,0.03)] dark:shadow-none">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('dash.kpiTotalUsers')}</span>
            <span className="w-9 h-9 rounded-xl bg-primary-fixed text-primary dark:text-primary-fixed-dim flex items-center justify-center">
              <Users className="w-5 h-5" />
            </span>
          </div>
          <p className="text-2xl sm:text-[28px] font-extrabold text-on-surface mt-3 tabular-nums">{series.kpis.totalUsers}</p>
          <div className="flex items-center gap-1.5 mt-2 text-xs">
            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 font-bold tabular-nums">{series.kpis.growthUsers}</span>
            <span className="text-on-surface-variant">{t('dash.vsPrevPeriod')}</span>
          </div>
        </div>

        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-[0_2px_10px_rgba(28,26,36,0.03)] dark:shadow-none">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('dash.kpiActivePeriod')}</span>
            <span className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 flex items-center justify-center">
              <Zap className="w-5 h-5" />
            </span>
          </div>
          <p className="text-2xl sm:text-[28px] font-extrabold text-on-surface mt-3 tabular-nums">{series.kpis.activeToday}</p>
          <div className="flex items-center gap-1.5 mt-2 text-xs">
            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 font-bold tabular-nums">{series.kpis.growthActive}</span>
            <span className="text-on-surface-variant">{t('dash.steadyEngagement')}</span>
          </div>
        </div>

        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-[0_2px_10px_rgba(28,26,36,0.03)] dark:shadow-none">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('dash.kpiMealLogs')}</span>
            <span className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 flex items-center justify-center">
              <Utensils className="w-5 h-5" />
            </span>
          </div>
          <p className="text-2xl sm:text-[28px] font-extrabold text-on-surface mt-3 tabular-nums">{series.kpis.mealLogs}</p>
          <div className="flex items-center gap-1.5 mt-2 text-xs">
            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 font-bold tabular-nums">{series.kpis.growthLogs}</span>
            <span className="text-on-surface-variant">{t('dash.syncedMeals')}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('food-review')}
          className="text-left rounded-2xl bg-surface-container-lowest border border-tertiary/30 p-5 shadow-[0_2px_10px_rgba(28,26,36,0.03)] hover:border-tertiary transition-colors group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('dash.kpiPendingFoods')}</span>
            <span className="w-9 h-9 rounded-xl bg-tertiary-fixed text-tertiary flex items-center justify-center">
              <ClipboardCheck className="w-5 h-5" />
            </span>
          </div>
          <p className="text-2xl sm:text-[28px] font-extrabold text-tertiary mt-3 tabular-nums">
            {pendingReviewCount} <span className="text-sm font-bold text-on-surface-variant">/ {t('dash.newPending', { count: series.kpis.newPending })}</span>
          </p>
          <div className="flex items-center justify-between mt-2 text-xs text-tertiary font-bold">
            <span>{t('dash.openModeration')}</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>
      </div>

      {/* Charts Row 1: Line Chart + Bar Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Line Chart */}
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[15px] font-extrabold text-on-surface">{t('dash.lineTitle')}</h2>
              <p className="text-xs text-on-surface-variant mt-0.5">{t('dash.lineSubtitle')}</p>
            </div>
            {activeLinePoint && (
              <span className="px-2.5 py-1 rounded-lg bg-primary-fixed text-primary dark:text-primary-fixed-dim text-xs font-bold tabular-nums">
                {activeLinePoint.label}: {t('dash.lineUnit', { val: activeLinePoint.value.toLocaleString(numberLocale) })}
              </span>
            )}
          </div>

          <div className="relative w-full">
            <svg
              viewBox="0 0 520 190"
              className="w-full h-48 overflow-visible"
              onMouseLeave={() => setHoverLineIdx(null)}
            >
              <defs>
                <linearGradient id="kalloLineFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-surface-tint)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="var(--color-surface-tint)" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[40, 80, 120, 160].map((y) => (
                <line
                  key={y}
                  x1="20"
                  y1={y}
                  x2="500"
                  y2={y}
                  className="stroke-outline-variant/60"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
              ))}

              <path d={areaPath} fill="url(#kalloLineFill)" />
              <polyline
                fill="none"
                className="stroke-primary dark:stroke-[#a78bfa]"
                strokeWidth={linePoints.length > 31 ? '2' : '2.75'}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polylinePath}
              />

              {activeLinePoint && (
                <line
                  x1={activeLinePoint.x}
                  y1={24}
                  x2={activeLinePoint.x}
                  y2={160}
                  className="stroke-primary/40 dark:stroke-[#a78bfa]/40 pointer-events-none"
                  strokeDasharray="3 3"
                  strokeWidth="1.25"
                />
              )}

              {linePoints.map((pt, idx) => {
                const isActive = idx === activeLineIdx;
                const showDot =
                  !isDenseLine || isActive || (pt.value > 0 && nonZeroCount <= 12);
                const showTick = visibleTickIndices.has(idx);
                const textAnchor = !isDenseLine
                  ? 'middle'
                  : idx === 0
                    ? 'start'
                    : idx === linePoints.length - 1
                      ? 'end'
                      : 'middle';
                return (
                  <g
                    key={`pt-${idx}`}
                    onMouseEnter={() => setHoverLineIdx(idx)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pt.x - hitStripWidth / 2}
                      y={20}
                      width={hitStripWidth}
                      height={150}
                      fill="transparent"
                    />
                    {showDot && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? (isDenseLine ? 5.5 : 6) : isDenseLine ? 3.5 : 4}
                        className={
                          isActive
                            ? 'fill-primary dark:fill-[#a78bfa] stroke-primary dark:stroke-[#a78bfa]'
                            : 'fill-surface-container-lowest stroke-primary dark:stroke-[#a78bfa]'
                        }
                        strokeWidth={isDenseLine ? '2' : '2.5'}
                      />
                    )}
                    {showTick && (
                      <text
                        x={pt.x}
                        y="180"
                        textAnchor={textAnchor}
                        className="fill-outline text-[10.5px] font-semibold"
                      >
                        {formatChartAxisLabel(pt.label)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Bar Chart */}
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[15px] font-extrabold text-on-surface">{t('dash.barTitle')}</h2>
              <p className="text-xs text-on-surface-variant mt-0.5">{t('dash.barSubtitle')}</p>
            </div>
            {activeBarVal !== null && hoverBarIdx !== null ? (
              <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300 text-xs font-bold tabular-nums">
                {series.barLabels[hoverBarIdx] ?? ''}: {t('dash.barUnit', { val: activeBarVal.toLocaleString(numberLocale) })}
              </span>
            ) : (
              <span className="text-xs font-bold text-primary dark:text-primary-fixed-dim tabular-nums">
                {t('dash.barAvg', { val: Math.round(series.barValues.reduce((a, b) => a + b, 0) / Math.max(1, series.barValues.length)).toLocaleString(numberLocale) })}
              </span>
            )}
          </div>

          <div className="h-44 flex items-end justify-between gap-3 pt-4 px-2">
            {series.barValues.map((val, idx) => {
              const pct = val <= 0 ? 12 : Math.max(18, Math.round((val / maxBar) * 100));
              const isPeak = val > 0 && val === maxBar;
              return (
                <div
                  key={`bar-${idx}`}
                  onMouseEnter={() => setHoverBarIdx(idx)}
                  onMouseLeave={() => setHoverBarIdx(null)}
                  className="flex-1 flex flex-col items-center gap-1.5 justify-end group cursor-pointer"
                >
                  <span className="text-[10.5px] font-bold text-on-surface-variant opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                    {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                  </span>
                  <div className="w-full max-w-[42px] h-[112px] flex items-end">
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full rounded-t-xl transition-all ${isPeak
                          ? 'bg-gradient-to-t from-primary to-primary-container shadow-sm shadow-primary/20'
                          : 'bg-primary/35 dark:bg-primary/35 hover:bg-primary/70'
                        }`}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-outline truncate max-w-full">{series.barLabels[idx]}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 2: Donut Chart + Recent Admin Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Donut Chart */}
        <div className="lg:col-span-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[15px] font-extrabold text-on-surface">{t('dash.donutTitle')}</h2>
              <p className="text-xs text-on-surface-variant mt-0.5">{t('dash.donutSubtitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('foods')}
              className="text-xs font-bold text-primary dark:text-primary-fixed-dim hover:underline"
            >
              {t('dash.viewFoodBank')}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
            <div className="relative w-40 h-40 shrink-0">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                <circle cx="60" cy="60" r="46" fill="none" className="stroke-surface-container-high" strokeWidth="16" />
                {foodSourceStats.systemLen > 0 && (
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    className="stroke-primary dark:stroke-[#8b5cf6]"
                    strokeWidth="16"
                    strokeDasharray={`${foodSourceStats.systemLen} ${foodSourceStats.circumference}`}
                    strokeDashoffset="0"
                  />
                )}
                {foodSourceStats.userLen > 0 && (
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth="16"
                    strokeDasharray={`${foodSourceStats.userLen} ${foodSourceStats.circumference}`}
                    strokeDashoffset={-foodSourceStats.systemLen}
                  />
                )}
                {foodSourceStats.barcodeLen > 0 && (
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#d97706"
                    strokeWidth="16"
                    strokeDasharray={`${foodSourceStats.barcodeLen} ${foodSourceStats.circumference}`}
                    strokeDashoffset={-(foodSourceStats.systemLen + foodSourceStats.userLen)}
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-extrabold text-on-surface tabular-nums">
                  {foodSourceStats.total.toLocaleString(numberLocale)}
                </span>
                <span className="text-[11px] font-semibold text-on-surface-variant">{t('dash.totalFoodsLabel')}</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              {[
                {
                  label: t('dash.srcSystem'),
                  pct: `${foodSourceStats.systemPct}%`,
                  count: t('dash.srcDishesCount', { count: foodSourceStats.systemCount.toLocaleString(numberLocale) }),
                  dot: 'bg-primary',
                },
                {
                  label: t('dash.srcUser'),
                  pct: `${foodSourceStats.userPct}%`,
                  count: t('dash.srcDishesCount', { count: foodSourceStats.userCount.toLocaleString(numberLocale) }),
                  dot: 'bg-sky-600',
                },
                {
                  label: t('dash.srcBarcode'),
                  pct: `${foodSourceStats.barcodePct}%`,
                  count: t('dash.srcDishesCount', { count: foodSourceStats.barcodeCount.toLocaleString(numberLocale) }),
                  dot: 'bg-amber-600',
                },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className={`w-3 h-3 rounded-full ${item.dot}`} />
                    <div>
                      <p className="font-bold text-on-surface">{item.label}</p>
                      <p className="text-[11px] text-on-surface-variant tabular-nums">{item.count}</p>
                    </div>
                  </div>
                  <span className="font-extrabold text-on-surface tabular-nums">{item.pct}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Admin Audit Logs Card */}
        <div className="lg:col-span-7 rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6 flex flex-col justify-between shadow-[0_2px_10px_rgba(28,26,36,0.03)] dark:shadow-none">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-primary-fixed text-primary dark:text-primary-fixed-dim flex items-center justify-center shrink-0">
                <History className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-extrabold text-on-surface truncate">{t('dash.auditTitle')}</h2>
                <p className="text-xs text-on-surface-variant mt-0.5 truncate">{t('dash.auditSubtitle')}</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-surface-container text-on-surface-variant text-xs font-bold tabular-nums shrink-0">
              {t('dash.auditTotalPill', {
                count: (serverData?.auditLogsTotal ?? serverData?.recentAuditLogs?.length ?? 0).toLocaleString(numberLocale),
              })}
            </span>
          </div>

          {(serverData?.recentAuditLogs ?? []).length === 0 ? (
            <div className="flex-1 min-h-[168px] rounded-xl border border-dashed border-outline-variant/60 bg-surface-container-low/40 px-4 py-6 flex flex-col items-center justify-center gap-2 text-center">
              <History className="w-5 h-5 text-outline" />
              <p className="text-xs font-semibold text-on-surface-variant">{t('dash.auditEmpty')}</p>
            </div>
          ) : (
            <div className="divide-y divide-outline-variant/25">
              {(serverData?.recentAuditLogs ?? []).slice(0, 5).map((log) => {
                const targetLabel =
                  log.targetKey || (log.targetId ? formatShortId(log.targetId) : log.targetType || '—');
                const handleOpenTarget = () => {
                  if (log.targetType === 'USER' && log.targetId) {
                    onOpenUserDetail(log.targetId);
                  } else if (log.targetType === 'BADGE') {
                    onNavigate('badges');
                  } else if (log.targetType === 'FOOD' || log.targetType === 'FOOD_SUBMISSION') {
                    onNavigate('foods');
                  } else if (log.targetType === 'INGREDIENT') {
                    onNavigate('ingredients');
                  } else if (log.targetType === 'ACTIVITY_TYPE') {
                    onNavigate('activities');
                  } else if (log.targetType === 'CHRONIC_CONDITION') {
                    onNavigate('conditions');
                  } else if (
                    log.targetType === 'NOTIFICATION_CAMPAIGN' ||
                    log.targetType === 'NOTIFICATION_TEMPLATE'
                  ) {
                    onNavigate('notifications');
                  }
                };
                const isNavigable =
                  (log.targetType === 'USER' && Boolean(log.targetId)) ||
                  [
                    'BADGE',
                    'FOOD',
                    'FOOD_SUBMISSION',
                    'INGREDIENT',
                    'ACTIVITY_TYPE',
                    'CHRONIC_CONDITION',
                    'NOTIFICATION_CAMPAIGN',
                    'NOTIFICATION_TEMPLATE',
                  ].includes(log.targetType);

                return (
                  <div
                    key={log.id || `${log.action}-${log.createdAt}`}
                    onClick={isNavigable ? handleOpenTarget : undefined}
                    className={`py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3 ${
                      isNavigable ? 'cursor-pointer hover:bg-surface-container-low/60 -mx-2 px-2 rounded-xl transition-colors' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${getAuditToneClasses(
                            log.actionTone
                          )}`}
                        >
                          {formatAuditAction(log.action, lang)}
                        </span>
                        <span className="text-xs font-bold text-on-surface truncate max-w-[220px]" title={targetLabel}>
                          {targetLabel}
                        </span>
                        {log.targetType && (
                          <span className="text-[10px] font-mono font-semibold text-outline uppercase">
                            {log.targetType}
                          </span>
                        )}
                      </div>
                      {log.reason && (
                        <p className="text-[11.5px] text-on-surface-variant truncate">{log.reason}</p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-[11.5px] font-semibold text-on-surface-variant tabular-nums whitespace-nowrap">
                        {formatAuditTimestamp(log.createdAt, numberLocale)}
                      </p>
                      {log.ipAddress && (
                        <p className="text-[10px] font-mono text-outline mt-0.5">{log.ipAddress}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Registered Users Table */}
      <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 overflow-hidden">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/30">
          <div>
            <h2 className="text-[15.5px] font-extrabold text-on-surface">{t('dash.recentUsersTitle')}</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">{t('dash.recentUsersSub')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex p-0.5 rounded-xl bg-surface-container border border-outline-variant/35 text-xs font-bold">
              {(
                [
                  { id: 'all', label: t('common.all') },
                  { id: 'active', label: t('common.active') },
                  { id: 'locked', label: t('common.locked') },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setUserTab(tab.id);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition-all ${userTab === tab.id ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs' : 'text-on-surface-variant'
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-[17px] h-[17px] text-outline absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => {
                  setUserSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t('dash.filterPlaceholder')}
                className="h-9 pl-9 pr-3 rounded-xl border border-outline-variant/60 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="h-9 px-3 rounded-xl bg-primary-fixed text-primary dark:text-primary-fixed-dim text-xs font-bold hover:opacity-90"
            >
              {t('common.viewAll')}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                <th className="py-3 px-5">{t('dash.colUser')}</th>
                <th className="py-3 px-4">{t('dash.colProvider')}</th>
                <th className="py-3 px-4">{t('dash.colVerified')}</th>
                <th className="py-3 px-4">{t('dash.colStatus')}</th>
                <th className="py-3 px-4">{t('dash.colCreated')}</th>
                <th className="py-3 px-5 text-right">{t('dash.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25 text-[13px]">
              {pagedUsers.map((u) => (
                <tr key={u.id} className="hover:bg-surface-container-low/60 transition-colors">
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3">
                      <SafeImage
                        src={u.avatar}
                        alt={u.name}
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                        fallbackText={u.initials}
                        fallbackClassName={`${u.avatarBg} ${u.avatarText} text-xs`}
                      />
                      <div>
                        <button
                          type="button"
                          onClick={() => onOpenUserDetail(u.id)}
                          className="font-bold text-on-surface hover:text-primary dark:hover:text-primary-fixed-dim text-left"
                        >
                          {u.name}
                        </button>
                        <p className="text-xs text-on-surface-variant">
                          <span className="font-mono" title={u.id}>{formatShortId(u.id)}</span> · {u.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container text-xs font-semibold text-on-surface-variant">
                      {u.provider === 'google' ? (
                        <svg
                          viewBox="0 0 24 24"
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        >
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                          />
                        </svg>
                      ) : (
                        <Mail className="w-3.5 h-3.5" />
                      )}
                      {u.provider === 'google' ? 'Google' : 'Email'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    {u.verified ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-xs font-bold whitespace-nowrap">
                        <BadgeCheck className="w-4 h-4 shrink-0" />
                        {t('dash.verified')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 text-xs font-bold whitespace-nowrap">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {t('dash.unverified')}
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    {u.status === 'active' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-xs font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        {t('common.active')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-error-container text-on-error-container text-xs font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-error" />
                        {t('common.locked')}
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-on-surface-variant tabular-nums">{u.createdAt}</td>
                  <td className="py-3.5 px-5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenUserDetail(u.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-surface-container hover:bg-primary-fixed hover:text-primary dark:hover:text-primary-fixed-dim text-xs font-bold transition-colors"
                      >
                        {t('common.viewDetails')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleUserLock(u.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${u.status === 'active'
                            ? 'text-error dark:text-red-400 hover:bg-error-container/60'
                            : 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/15'
                          }`}
                      >
                        {u.status === 'active' ? t('dash.lockShort') : t('dash.unlockShort')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {pagedUsers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-on-surface-variant">
                    {t('dash.emptyUsers')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <TablePagination
          totalItems={filteredUsers.length}
          page={safePage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[5, 8, 10, 20]}
          itemLabel={t('dash.itemUsers')}
        />
      </div>
    </div>
  );
};
