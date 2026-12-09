import React, { useEffect, useState } from 'react';
import { AdminAuditLogItem, KalloUser, UserRole } from '../types/kallo';
import { kalloApi } from '../api/client';
import { useI18n } from '../contexts/LanguageContext';
import { formatShortId } from '../utils/formatId';
import { formatDisplayError } from '../utils/errorMessage';
import { translateDomainLabel } from '../utils/i18n';
import {
  formatAuditAction,
  formatAuditTimestamp,
  getAuditToneClasses,
} from '../utils/auditLogHelpers';
import { SafeImage } from '../components/SafeImage';
import { KALLO_ASSETS } from '../constants/assets';
import { AppIcon } from '../components/AppIcon';
import { UserGamePanel } from '../components/UserGamePanel';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Copy,
  Download,
  Lock,
  LockOpen,
  Mail,
  MonitorOff,
  ShieldCheck,
} from 'lucide-react';
import { TablePagination } from '../components/TablePagination';

interface UserDetailViewProps {
  user: KalloUser;
  currentAdminId?: string;
  detailRevision?: number;
  onBack: () => void;
  onConfirmLockToggle: (userId: string) => Promise<void> | void;
  onAssignRole: (userId: string, role: UserRole) => Promise<void> | void;
  onRevokeAllSessions: (userId: string) => Promise<void> | void;
  onRevokeSingleSession: (userId: string, sessionId: string) => Promise<void> | void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

function formatSessionTimestamp(value: string | undefined, locale: string): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return formatAuditTimestamp(value, locale);
}

export const UserDetailView: React.FC<UserDetailViewProps> = ({
  user,
  currentAdminId,
  detailRevision = 0,
  onBack,
  onConfirmLockToggle,
  onAssignRole,
  onRevokeAllSessions,
  onRevokeSingleSession,
  onNotify,
}) => {
  const { lang, t, numberLocale } = useI18n();
  const [liveKPoints, setLiveKPoints] = useState<number | null>(null);
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>(user.role);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogItem[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditLoading, setAuditLoading] = useState(true);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPageSize, setAuditPageSize] = useState(5);

  const sessions = user.sessions ?? [];
  const initials =
    user.initials ||
    user.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(-2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') ||
    'KU';

  useEffect(() => {
    setAuditPage(1);
  }, [user.id]);

  useEffect(() => {
    let cancelled = false;
    setAuditLoading(true);
    kalloApi
      .listUserAuditLogs(user.id, auditPage, auditPageSize)
      .then((res) => {
        if (!cancelled) {
          setAuditLogs(res.items);
          setAuditTotal(res.total);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAuditLogs([]);
          setAuditTotal(0);
          onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setAuditLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user.id, auditPage, auditPageSize, detailRevision, onNotify, t]);

  const formatGoalLabel = (goal?: string): string => {
    if (!goal) return '—';
    const upper = goal.trim().toUpperCase();
    if (upper === 'LOSE_WEIGHT') return t('notif.goalLoseWeight');
    if (upper === 'MAINTAIN_WEIGHT') return t('notif.goalMaintainWeight');
    if (upper === 'GAIN_WEIGHT') return t('notif.goalGainWeight');
    return translateDomainLabel(goal, lang);
  };

  const displayedPoints = liveKPoints ?? user.kPoints;

  const handleCopyId = () => {
    navigator.clipboard?.writeText(user.id).catch(() => {});
    onNotify('info', t('userDetail.copiedTitle'), t('userDetail.copiedDesc', { id: user.id }));
  };

  const handleDownloadAuditCsv = () => {
    const rows = [
      lang === 'en'
        ? ['Log ID', 'Timestamp', 'Action', 'Details', 'Actor', 'IP']
        : ['ID Log', 'Thời gian', 'Hành động', 'Chi tiết', 'Người thực hiện', 'IP'],
      ...auditLogs.map((l) => [
        l.id,
        l.createdAt,
        l.action,
        l.reason || l.targetKey || '',
        l.actorId,
        l.ipAddress || '',
      ]),
    ];
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit_log_${user.id.replace('#', '')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', t('userDetail.auditDownloadedTitle'), t('userDetail.auditDownloadedDesc', { name: user.name }));
  };

  return (
    <div className="space-y-6">
      {/* Top Back Bar & Profile Header */}
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={onBack}
          className="self-start inline-flex items-center gap-1.5 text-xs font-bold text-primary dark:text-primary-fixed-dim hover:underline"
        >
          <ArrowLeft className="w-[17px] h-[17px]" />
          {t('userDetail.back')}
        </button>

        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <SafeImage
              src={user.avatar}
              alt={user.name}
              fallbackSrc={KALLO_ASSETS.userPlaceholder}
              className="w-16 h-16 rounded-2xl object-cover shrink-0 border border-primary/20"
              fallbackText={initials}
              fallbackClassName="bg-primary-fixed text-primary dark:text-primary-fixed-dim text-xl"
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-on-surface tracking-tight">{user.name}</h1>
                <button
                  type="button"
                  onClick={handleCopyId}
                  title={user.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-container font-mono text-xs font-bold text-primary dark:text-primary-fixed-dim hover:bg-primary-fixed transition-colors"
                >
                  {formatShortId(user.id)}
                  <Copy className="w-[13px] h-[13px]" />
                </button>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    user.status === 'active'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'bg-error-container text-on-error-container'
                  }`}
                >
                  {user.status === 'active' ? t('userDetail.statusActive') : t('userDetail.statusLocked')}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-on-surface-variant">
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-[15px] h-[15px] text-outline" />
                  {user.email}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface-container text-[11px] font-semibold">
                  {user.provider === 'google' ? (
                    <svg viewBox="0 0 24 24" className="w-3 h-3 shrink-0" aria-hidden="true">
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
                    <Mail className="w-3 h-3" />
                  )}
                  {user.provider === 'google' ? 'Google' : 'Email'}
                </span>
                {user.verified ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-[11px] font-bold">
                    <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
                    {t('dash.verified')}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 text-[11px] font-bold">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {t('dash.unverified')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSelectedRole(user.role);
                setRoleModalOpen(true);
              }}
              className="h-10 px-4 rounded-xl border border-outline-variant bg-surface-container-lowest text-xs font-bold text-on-surface hover:bg-surface-container-low inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-[17px] h-[17px] text-primary dark:text-primary-fixed-dim" />
              {t('userDetail.assignRole')}
            </button>
            <button
              type="button"
              onClick={() => onRevokeAllSessions(user.id)}
              className="h-10 px-4 rounded-xl border border-amber-300 bg-amber-50 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25 inline-flex items-center gap-1.5"
            >
              <MonitorOff className="w-[17px] h-[17px]" />
              {t('userDetail.revokeSessions')}
            </button>
            {user.status === 'active' ? (
              <button
                type="button"
                onClick={() => setLockModalOpen(true)}
                className="h-10 px-4 rounded-xl bg-error text-white text-xs font-bold hover:opacity-95 inline-flex items-center gap-1.5"
              >
                <Lock className="w-[17px] h-[17px]" />
                {t('userDetail.lockAccount')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onConfirmLockToggle(user.id)}
                className="h-10 px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:opacity-95 inline-flex items-center gap-1.5"
              >
                <LockOpen className="w-[17px] h-[17px]" />
                {t('userDetail.unlockAccount')}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 6 Account Detail Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { label: t('userDetail.tileId'), value: user.id, mono: true, icon: 'fingerprint', action: handleCopyId },
          {
            label: t('userDetail.tileRole'),
            value: user.role === 'ADMIN' ? t('userDetail.roleAdminDesc') : t('userDetail.roleUserDesc'),
            icon: 'badge',
          },
          { label: t('userDetail.tileGoal'), value: formatGoalLabel(user.goal), icon: 'track_changes' },
          {
            label: t('userDetail.tileTdee'),
            value:
              typeof user.tdee === 'number' && user.tdee > 0
                ? t('userDetail.tileTdeeUnit', { val: user.tdee.toLocaleString(numberLocale) })
                : '—',
            icon: 'local_fire_department',
          },
          {
            label: t('userDetail.tileKPoints'),
            value:
              displayedPoints !== undefined
                ? `${displayedPoints.toLocaleString(numberLocale)} ${t('common.pointsUnit')}`
                : '—',
            icon: 'stars',
          },
          {
            label: t('userDetail.tileJoined'),
            value: user.lastLogin ? `${user.createdAt || '—'} · ${user.lastLogin}` : (user.createdAt || '—'),
            icon: 'schedule',
          },
        ].map((tile) => (
          <div
            key={tile.label}
            className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4 flex items-center gap-3.5"
          >
            <span className="w-10 h-10 rounded-xl bg-surface-container-low text-primary dark:text-primary-fixed-dim flex items-center justify-center shrink-0">
              <AppIcon name={tile.icon} className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">{tile.label}</p>
              <p className={`text-sm font-extrabold text-on-surface mt-0.5 truncate ${tile.mono ? 'font-mono' : ''}`}>
                {tile.value}
              </p>
            </div>
            {tile.action && (
              <button
                type="button"
                onClick={tile.action}
                className="p-1.5 rounded-lg text-outline hover:text-primary dark:hover:text-primary-fixed-dim hover:bg-surface-container"
                title={t('common.copy')}
              >
                <Copy className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Gamification State & Adjustments */}
      <UserGamePanel
        userId={user.id}
        userName={user.name}
        currentAdminId={currentAdminId}
        onPointsLoaded={setLiveKPoints}
        onNotify={onNotify}
      />

      {/* Active Sessions */}
      <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[15.5px] font-extrabold text-on-surface">{t('userDetail.sessionsTitle')}</h2>
              <p className="text-xs text-on-surface-variant mt-0.5">
                {t('userDetail.sessionsSub', { count: sessions.length })}
              </p>
            </div>
            {sessions.length > 0 && (
              <button
                type="button"
                onClick={() => onRevokeAllSessions(user.id)}
                className="text-xs font-bold text-error dark:text-red-400 hover:underline"
              >
                {t('userDetail.revokeAll')}
              </button>
            )}
          </div>

          <div className="space-y-3">
            {sessions.map((ses) => {
              const metaParts = [ses.os, ses.location, ses.ip ? `IP ${ses.ip}` : ''].filter(Boolean);
              return (
                <div
                  key={ses.id}
                  className="rounded-xl border border-outline-variant/40 bg-surface-container-low/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="w-10 h-10 rounded-xl bg-surface-container-lowest border border-outline-variant/30 flex items-center justify-center text-primary dark:text-primary-fixed-dim">
                      <AppIcon name={ses.icon || 'devices'} className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-on-surface">
                          {ses.device || ses.os || formatShortId(ses.id)}
                        </p>
                        {ses.current && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-[10px] font-bold">
                            {t('userDetail.currentSession')}
                          </span>
                        )}
                      </div>
                      {metaParts.length > 0 && (
                        <p className="text-xs text-on-surface-variant mt-0.5">
                          {metaParts.join(' · ')}
                        </p>
                      )}
                      <p className="text-[11px] text-outline mt-0.5">
                        {formatSessionTimestamp(ses.lastActive ?? ses.createdAt, numberLocale)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRevokeSingleSession(user.id, ses.id)}
                    className="self-start sm:self-center px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs font-bold text-error dark:text-red-400 hover:bg-error-container/50"
                  >
                    {t('userDetail.signOutDevice')}
                  </button>
                </div>
              );
            })}

            {sessions.length === 0 && (
              <div className="rounded-xl border border-dashed border-outline-variant p-6 text-center text-xs text-on-surface-variant">
                {t('userDetail.noSessions')}
              </div>
            )}
          </div>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 overflow-hidden">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/30">
          <div>
            <h2 className="text-[15.5px] font-extrabold text-on-surface">{t('userDetail.auditTitle')}</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">{t('userDetail.auditSub')}</p>
          </div>
          <button
            type="button"
            onClick={handleDownloadAuditCsv}
            className="h-9 px-3.5 rounded-xl border border-outline-variant/60 text-xs font-bold text-on-surface hover:bg-surface-container-low inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            {t('userDetail.downloadCsv')}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                <th className="py-3 px-4 w-14 text-center">{t('common.colIndex')}</th>
                <th className="py-3 px-4">{t('userDetail.colTime')}</th>
                <th className="py-3 px-4">{t('userDetail.colEvent')}</th>
                <th className="py-3 px-4">{t('userDetail.colDetail')}</th>
                <th className="py-3 px-4">{t('userDetail.colActor')}</th>
                <th className="py-3 px-5 text-right">{t('userDetail.colIp')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25 text-[13px]">
              {auditLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs font-semibold text-on-surface-variant">
                    Loading...
                  </td>
                </tr>
              ) : auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-on-surface-variant">
                    {t('userDetail.emptyAudit')}
                  </td>
                </tr>
              ) : (
                auditLogs.map((log, idx) => (
                  <tr key={log.id || `${log.action}-${log.createdAt}`} className="hover:bg-surface-container-low/50">
                    <td className="py-3.5 px-4 text-center font-bold text-xs text-outline tabular-nums whitespace-nowrap">
                      {(auditPage - 1) * auditPageSize + idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-on-surface-variant whitespace-nowrap">
                      {formatAuditTimestamp(log.createdAt, numberLocale)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${getAuditToneClasses(
                          log.actionTone
                        )}`}
                      >
                        {formatAuditAction(log.action, lang)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-on-surface">{log.reason || log.targetKey || '—'}</td>
                    <td
                      className="py-3.5 px-4 font-mono text-xs font-semibold text-on-surface-variant"
                      title={log.actorId || undefined}
                    >
                      {log.actorId ? formatShortId(log.actorId) : '—'}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-xs text-outline">{log.ipAddress || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          totalItems={auditTotal}
          page={auditPage}
          pageSize={auditPageSize}
          onPageChange={setAuditPage}
          onPageSizeChange={(nextSize) => {
            setAuditPageSize(nextSize);
            setAuditPage(1);
          }}
          pageSizeOptions={[5, 8, 10, 20]}
          itemLabel={t('userDetail.itemLogs')}
        />
      </div>

      {/* Exact Lock Account Confirmation Modal */}
      {lockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 dark:bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-[440px] rounded-2xl bg-surface-container-lowest border border-outline-variant/45 shadow-2xl p-6">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-error-container text-error dark:text-red-400 flex items-center justify-center shrink-0">
                <Lock className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-on-surface">{t('userDetail.lockModalTitle')}</h3>
                <p className="text-xs text-on-surface-variant mt-0.5">{t('userDetail.lockModalSub')}</p>
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-surface-container-low border border-outline-variant/40 p-3.5 flex items-center gap-3">
              <SafeImage
                src={user.avatar}
                alt={user.name}
                fallbackSrc={KALLO_ASSETS.userPlaceholder}
                className="w-10 h-10 rounded-full object-cover shrink-0 border border-outline-variant/30"
                fallbackText={initials}
                fallbackClassName="bg-primary-fixed text-primary dark:text-primary-fixed-dim text-xs"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-on-surface truncate">{user.name}</p>
                <p className="text-xs text-on-surface-variant truncate" title={`${user.id} · ${user.email}`}>
                  {formatShortId(user.id)} · {user.email}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-error-container/50 border border-error/20 p-3.5 text-xs text-on-error-container leading-relaxed flex items-start gap-2.5">
              <AlertTriangle className="w-[18px] h-[18px] text-error dark:text-red-400 shrink-0 mt-0.5" />
              <span>{t('userDetail.lockModalWarn')}</span>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setLockModalOpen(false)}
                className="px-4 h-10 rounded-xl border border-outline-variant text-xs font-bold text-on-surface-variant hover:bg-surface-container-low"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLockModalOpen(false);
                  onConfirmLockToggle(user.id);
                }}
                className="px-5 h-10 rounded-xl bg-[#DC2626] text-white text-xs font-bold hover:opacity-95 shadow-sm"
              >
                {t('userDetail.lockAccount')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Role Modal */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 dark:bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-surface-container-lowest border border-outline-variant/45 shadow-2xl p-6">
            <h3 className="text-base font-extrabold text-on-surface mb-1">{t('userDetail.roleModalTitle')}</h3>
            <p className="text-xs text-on-surface-variant mb-4">{t('userDetail.roleModalSub', { name: user.name })}</p>
            <div className="space-y-2.5">
              {(['USER', 'ADMIN'] as const).map((r) => (
                <label
                  key={r}
                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${
                    selectedRole === r ? 'border-primary bg-primary-fixed/25' : 'border-outline-variant/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="role-select"
                    checked={selectedRole === r}
                    onChange={() => setSelectedRole(r)}
                    className="accent-primary"
                  />
                  <div>
                    <p className="text-xs font-extrabold text-on-surface">{r}</p>
                    <p className="text-[11px] text-on-surface-variant">
                      {r === 'ADMIN' ? t('userDetail.roleAdminPerm') : t('userDetail.roleUserPerm')}
                    </p>
                  </div>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                className="px-4 h-9 rounded-xl border border-outline-variant text-xs font-bold"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onAssignRole(user.id, selectedRole);
                  setRoleModalOpen(false);
                }}
                className="px-4 h-9 rounded-xl bg-primary text-white text-xs font-bold"
              >
                {t('userDetail.saveRole')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
