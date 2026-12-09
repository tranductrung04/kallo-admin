import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Columns3,
  Download,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Mail,
  MonitorOff,
  MoreVertical,
  Search,
  Shield,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { GoalType, KalloUser, UserRole } from '../types/kallo';
import { kalloApi, UsersListResponse } from '../api/client';
import { useI18n } from '../contexts/LanguageContext';
import { SafeImage } from '../components/SafeImage';
import { TablePagination } from '../components/TablePagination';
import { RightSideDrawer } from '../components/RightSideDrawer';

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  goal?: string;
}

function formatPct(part: number, total: number, locale: string): string {
  if (total <= 0) return '0';
  return ((part / total) * 100).toLocaleString(locale, { maximumFractionDigits: 1 });
}

interface UsersViewProps {
  users: KalloUser[];
  serverTotal?: number;
  serverStats?: UsersListResponse['stats'];
  onQueryChange?: (params: { search: string; role: string; status: string; page: number; pageSize: number }) => void;
  onOpenUserDetail: (userId: string) => void;
  onAddUser: (input: CreateUserInput) => Promise<boolean> | boolean | void;
  onToggleUserLock: (userId: string) => void;
  onAssignRole: (userId: string, role: UserRole) => void;
  onRevokeSessions: (userId: string) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

export const UsersView: React.FC<UsersViewProps> = ({
  users,
  serverTotal,
  serverStats,
  onQueryChange,
  onOpenUserDetail,
  onAddUser,
  onToggleUserLock,
  onAssignRole,
  onRevokeSessions,
  onNotify,
}) => {
  const { lang, t, numberLocale } = useI18n();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'locked'>('ALL');
  const [openMenu, setOpenMenu] = useState<{
    user: KalloUser;
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);
  const [colsOpen, setColsOpen] = useState(false);
  const colsMenuRef = useRef<HTMLDivElement>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);
  const [showVerifiedCol, setShowVerifiedCol] = useState(true);
  const [showCreatedCol, setShowCreatedCol] = useState(true);
  const [showLastLoginCol, setShowLastLoginCol] = useState(true);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newRole, setNewRole] = useState<UserRole>('USER');
  const [newGoal, setNewGoal] = useState<'' | GoalType>('');

  useEffect(() => {
    if (!openMenu && !colsOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (openMenu && actionMenuRef.current && !actionMenuRef.current.contains(target)) {
        setOpenMenu(null);
      }
      if (colsOpen && colsMenuRef.current && !colsMenuRef.current.contains(target)) {
        setColsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setColsOpen(false);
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
  }, [openMenu, colsOpen]);

  useEffect(() => {
    if (!onQueryChange) return;
    onQueryChange({
      search,
      role: roleFilter,
      status: statusFilter,
      page,
      pageSize,
    });
  }, [onQueryChange, search, roleFilter, statusFilter, page, pageSize]);

  const isServerPaged = typeof serverTotal === 'number' && Boolean(onQueryChange);

  const filtered = useMemo(() => {
    if (isServerPaged) return users;
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !u.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [isServerPaged, users, search, roleFilter, statusFilter]);

  const totalItems = isServerPaged ? serverTotal! : filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = isServerPaged ? users : filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const visibleColumnCount =
    6 + Number(showVerifiedCol) + Number(showCreatedCol) + Number(showLastLoginCol);

  const handleExportCsv = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      let exportUsers = filtered;
      if (isServerPaged && totalItems > paged.length) {
        try {
          const res = await kalloApi.listUsers({
            search,
            role: roleFilter,
            status: statusFilter,
            page: 1,
            pageSize: Math.min(totalItems, 1000),
          });
          exportUsers = res.items;
        } catch {
          exportUsers = filtered;
        }
      }
      const headers =
        lang === 'en'
          ? ['ID', 'Full Name', 'Email', 'Provider', 'Verified', 'Role', 'Status', 'Created At', 'Last Login']
          : ['ID', 'Họ tên', 'Email', 'Phương thức', 'Xác minh', 'Vai trò', 'Trạng thái', 'Ngày tạo', 'Đăng nhập cuối'];
      const rows = exportUsers.map((u) => [
        u.id,
        u.name,
        u.email,
        u.provider === 'google' ? 'Google' : 'Email',
        u.verified ? 'true' : 'false',
        u.role,
        u.status,
        u.createdAt || '',
        u.lastLogin || '',
      ]);
      const csv = [headers, ...rows]
        .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
        .join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'kallo_users_export.csv';
      a.click();
      URL.revokeObjectURL(url);
      onNotify('success', t('users.exportTitle'), t('users.exportDesc', { count: exportUsers.length }));
    } finally {
      setExporting(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim() || !newPassword.trim()) return;
    if (newPassword.trim().length < 8) {
      onNotify('warning', t('users.invalidPasswordTitle'), t('users.invalidPasswordDesc'));
      return;
    }
    setSubmitting(true);
    try {
      const ok = await onAddUser({
        name: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        role: newRole,
        ...(newGoal ? { goal: newGoal } : {}),
      });
      if (ok !== false) {
        setAddModalOpen(false);
        setNewName('');
        setNewEmail('');
        setNewPassword('');
        setNewGoal('');
        setShowNewPassword(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3.5 lg:h-full lg:min-h-0">
      {/* Header */}
      <div className="shrink-0 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-on-surface tracking-tight">{t('users.title')}</h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {t('users.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportCsv()}
            className="h-9 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-xs font-bold text-on-surface hover:bg-surface-container-low inline-flex items-center gap-2 disabled:opacity-60"
          >
            <Download className="w-[17px] h-[17px]" />
            {t('common.exportCsv')}
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="h-9 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm shadow-primary/20 hover:opacity-95 inline-flex items-center gap-2"
          >
            <UserPlus className="w-[17px] h-[17px]" />
            {t('users.addBtn')}
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="shrink-0 grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5">
          <p className="text-xs font-bold text-on-surface-variant">{t('users.kpiTotal')}</p>
          <p className="text-xl font-extrabold text-on-surface mt-1 tabular-nums">
            {serverStats ? serverStats.totalUsers.toLocaleString(numberLocale) : '…'}
          </p>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
            {serverStats
              ? t('users.kpiTotalSub', {
                  count: Math.max(0, serverStats.totalUsers - serverStats.adminCount).toLocaleString(numberLocale),
                })
              : '—'}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5">
          <p className="text-xs font-bold text-on-surface-variant">{t('users.kpiActive')}</p>
          <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
            {serverStats ? serverStats.activeUsers.toLocaleString(numberLocale) : '…'}
          </p>
          <p className="text-[11px] text-on-surface-variant mt-0.5">
            {serverStats
              ? t('users.kpiActiveSub', {
                  pct: formatPct(serverStats.activeUsers, serverStats.totalUsers, numberLocale),
                })
              : '—'}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5">
          <p className="text-xs font-bold text-on-surface-variant">{t('users.kpiLocked')}</p>
          <p className="text-xl font-extrabold text-error dark:text-red-400 mt-1 tabular-nums">
            {serverStats ? serverStats.lockedCount.toLocaleString(numberLocale) : '…'}
          </p>
          <p className="text-[11px] text-on-surface-variant mt-0.5">
            {serverStats
              ? t('users.kpiLockedSub', {
                  pct: formatPct(serverStats.lockedCount, serverStats.totalUsers, numberLocale),
                })
              : '—'}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5">
          <p className="text-xs font-bold text-on-surface-variant">{t('users.kpiAdmins')}</p>
          <p className="text-xl font-extrabold text-primary dark:text-primary-fixed-dim mt-1 tabular-nums">
            {serverStats ? serverStats.adminCount.toLocaleString(numberLocale) : '…'}
          </p>
          <p className="text-[11px] text-on-surface-variant mt-0.5">
            {serverStats
              ? t('users.kpiAdminsSub', {
                  pct: formatPct(serverStats.adminCount, serverStats.totalUsers, numberLocale),
                })
              : '—'}
          </p>
        </div>
      </div>

      {/* Filter Bar & Table */}
      <div className="flex-1 min-h-0 flex flex-col rounded-2xl bg-surface-container-lowest border border-outline-variant/35 overflow-hidden">
        <div className="shrink-0 relative z-20 px-4 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-outline-variant/30">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-[18px] h-[18px] text-outline absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t('users.searchPlaceholder')}
                className="w-full h-9 pl-10 pr-3.5 rounded-xl border border-outline-variant/60 text-[13px] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as 'ALL' | UserRole);
                setPage(1);
              }}
              className="h-9 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface focus:outline-none focus:border-primary"
            >
              <option value="ALL">{t('users.allRoles')}</option>
              <option value="USER">USER</option>
              <option value="ADMIN">ADMIN</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | 'active' | 'locked');
                setPage(1);
              }}
              className="h-9 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface focus:outline-none focus:border-primary"
            >
              <option value="ALL">{t('users.allStatuses')}</option>
              <option value="active">{t('common.active')}</option>
              <option value="locked">{t('common.locked')}</option>
            </select>
          </div>

          {/* Column Customization Popover */}
          <div className="relative" ref={colsMenuRef}>
            <button
              type="button"
              onClick={() => setColsOpen((p) => !p)}
              className="h-9 px-3.5 rounded-xl border border-outline-variant/60 text-xs font-bold text-on-surface-variant hover:bg-surface-container-low inline-flex items-center gap-1.5"
            >
              <Columns3 className="w-[17px] h-[17px]" />
              {t('users.customizeCols')}
            </button>

            {colsOpen && (
              <div className="absolute right-0 top-10 w-52 rounded-xl bg-surface-container-lowest border border-outline-variant/50 shadow-xl p-3 z-30 space-y-2 text-xs">
                <p className="font-extrabold text-on-surface pb-1 border-b border-outline-variant/25">{t('users.showCols')}</p>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showVerifiedCol}
                    onChange={(e) => setShowVerifiedCol(e.target.checked)}
                    className="accent-primary"
                  />
                  <span>{t('dash.colVerified')}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCreatedCol}
                    onChange={(e) => setShowCreatedCol(e.target.checked)}
                    className="accent-primary"
                  />
                  <span>{t('users.colCreated')}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showLastLoginCol}
                    onChange={(e) => setShowLastLoginCol(e.target.checked)}
                    className="accent-primary"
                  />
                  <span>{t('users.colLastLoginRecent')}</span>
                </label>
              </div>
            )}
          </div>
        </div>

        <div
          className="flex-1 min-h-0 overflow-auto"
          onScroll={() => {
            if (openMenu) setOpenMenu(null);
          }}
        >
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-surface-container-low">
              <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                <th className="py-2.5 px-4 w-14 text-center">{t('common.colIndex')}</th>
                <th className="py-2.5 px-4">{t('users.colAccount')}</th>
                <th className="py-2.5 px-4">{t('dash.colProvider')}</th>
                {showVerifiedCol && <th className="py-2.5 px-4">{t('dash.colVerified')}</th>}
                <th className="py-2.5 px-4">{t('users.colRole')}</th>
                <th className="py-2.5 px-4">{t('dash.colStatus')}</th>
                {showCreatedCol && <th className="py-2.5 px-4">{t('users.colCreated')}</th>}
                {showLastLoginCol && <th className="py-2.5 px-4">{t('users.colLastLogin')}</th>}
                <th className="py-2.5 px-5 text-right">{t('users.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25 text-[13px]">
              {paged.map((u, idx) => (
                <tr key={u.id} className="hover:bg-surface-container-low/60 transition-colors">
                  <td className="py-2 px-4 text-center font-bold text-xs text-outline tabular-nums whitespace-nowrap">
                    {(safePage - 1) * pageSize + idx + 1}
                  </td>
                  <td className="py-2 px-4">
                    <div className="flex items-center gap-3">
                      <SafeImage
                        src={u.avatar}
                        alt={u.name}
                        className="w-8 h-8 rounded-full object-cover shrink-0"
                        fallbackText={u.initials}
                        fallbackClassName="bg-primary-fixed text-primary dark:text-primary-fixed-dim text-xs"
                      />
                      <div>
                        <button
                          type="button"
                          onClick={() => onOpenUserDetail(u.id)}
                          className="font-bold text-on-surface hover:text-primary dark:hover:text-primary-fixed-dim text-left"
                        >
                          {u.name}
                        </button>
                        <p className="text-xs text-on-surface-variant">{u.email}</p>
                      </div>
                    </div>
                  </td>

                  <td className="py-2 px-4">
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

                  {showVerifiedCol && (
                    <td className="py-2 px-4">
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
                  )}

                  <td className="py-2 px-4">
                    {u.role === 'ADMIN' ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary text-white text-xs font-extrabold tracking-wide whitespace-nowrap shadow-xs">
                        <Shield className="w-3.5 h-3.5 shrink-0" />
                        ADMIN
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-3 py-1 rounded-full bg-surface-container-high text-on-surface-variant text-xs font-bold tracking-wide whitespace-nowrap">
                        USER
                      </span>
                    )}
                  </td>

                  <td className="py-2 px-4">
                    {u.status === 'active' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-xs font-bold whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        {t('common.active')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-error-container text-on-error-container text-xs font-bold whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-error" />
                        {t('common.locked')}
                      </span>
                    )}
                  </td>

                  {showCreatedCol && <td className="py-2 px-4 text-xs text-on-surface-variant tabular-nums">{u.createdAt || '—'}</td>}
                  {showLastLoginCol && <td className="py-2 px-4 text-xs text-on-surface-variant tabular-nums">{u.lastLogin || '—'}</td>}

                  <td className="py-2 px-5 text-right">
                    <button
                      type="button"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        if (openMenu?.user.id === u.id) {
                          setOpenMenu(null);
                          return;
                        }
                        const rect = e.currentTarget.getBoundingClientRect();
                        const openUpward = window.innerHeight - rect.bottom < 200;
                        setOpenMenu({
                          user: u,
                          top: openUpward ? undefined : rect.bottom + 4,
                          bottom: openUpward ? window.innerHeight - rect.top + 4 : undefined,
                          right: Math.max(8, window.innerWidth - rect.right),
                        });
                      }}
                      className="w-8 h-8 rounded-lg hover:bg-surface-container inline-flex items-center justify-center text-on-surface-variant"
                      aria-label={t('users.openActionMenu')}
                    >
                      <MoreVertical className="w-5 h-5" />
                    </button>
                  </td>
                </tr>
              ))}
              {paged.length === 0 && (
                <tr>
                  <td colSpan={visibleColumnCount} className="py-10 text-center text-sm text-on-surface-variant">
                    {t('users.empty')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          totalItems={totalItems}
          page={safePage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          pageSizeOptions={[5, 8, 10, 20, 50]}
          itemLabel={t('dash.itemUsers')}
        />
      </div>

      {openMenu && (
        <div
          ref={actionMenuRef}
          style={{
            top: openMenu.top,
            bottom: openMenu.bottom,
            right: openMenu.right,
          }}
          className="fixed w-48 rounded-xl bg-surface-container-lowest border border-outline-variant/50 shadow-xl p-1.5 z-40 text-left"
        >
          <button
            type="button"
            onClick={() => {
              const target = openMenu.user;
              setOpenMenu(null);
              onOpenUserDetail(target.id);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-on-surface hover:bg-surface-container-low"
          >
            <Eye className="w-4 h-4 text-primary dark:text-primary-fixed-dim" />
            {t('users.menuDetail')}
          </button>
          <button
            type="button"
            onClick={() => {
              const target = openMenu.user;
              setOpenMenu(null);
              onAssignRole(target.id, target.role === 'ADMIN' ? 'USER' : 'ADMIN');
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-on-surface hover:bg-surface-container-low"
          >
            <ShieldCheck className="w-4 h-4 text-primary dark:text-primary-fixed-dim" />
            {openMenu.user.role === 'ADMIN' ? t('users.menuDemote') : t('users.menuPromote')}
          </button>
          <button
            type="button"
            onClick={() => {
              const target = openMenu.user;
              setOpenMenu(null);
              onRevokeSessions(target.id);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-on-surface hover:bg-surface-container-low"
          >
            <MonitorOff className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            {t('users.menuRevoke')}
          </button>
          <div className="my-1 border-t border-outline-variant/30" />
          <button
            type="button"
            onClick={() => {
              const target = openMenu.user;
              setOpenMenu(null);
              onToggleUserLock(target.id);
            }}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold ${
              openMenu.user.status === 'active'
                ? 'text-error dark:text-red-400 hover:bg-error-container/50'
                : 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/15'
            }`}
          >
            {openMenu.user.status === 'active' ? (
              <Lock className="w-4 h-4" />
            ) : (
              <LockOpen className="w-4 h-4" />
            )}
            {openMenu.user.status === 'active' ? t('users.menuLock') : t('users.menuUnlock')}
          </button>
        </div>
      )}

      {/* Right-Side Add User Drawer */}
      <RightSideDrawer
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title={t('users.drawerTitle')}
        subtitle={
          <p className="text-xs text-on-surface-variant mt-0.5">
            {t('users.drawerSubtitle')}
          </p>
        }
        closeAriaLabel={t('users.drawerCloseAria')}
      >
        <form onSubmit={handleCreateUser} className="flex-1 overflow-y-auto p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    {t('users.fullName')} <span className="text-error dark:text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={t('users.fullNamePlaceholder')}
                    className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1.5">
                    {t('users.email')} <span className="text-error dark:text-red-400">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder={t('users.emailPlaceholder')}
                    className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-1.5">
                      {t('users.password')} <span className="text-error dark:text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={t('users.passwordPlaceholder')}
                        className="w-full h-10 pl-3.5 pr-10 rounded-xl border border-outline-variant text-sm focus:outline-none focus:border-primary"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={showNewPassword ? t('login.hidePassword') : t('login.showPassword')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-outline hover:text-on-surface"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-1.5">{t('users.rbacRole')}</label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as UserRole)}
                      className="w-full h-10 px-3 rounded-xl border border-outline-variant text-sm font-semibold focus:outline-none focus:border-primary"
                    >
                      <option value="USER">USER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('users.goal')}</label>
                  <select
                    value={newGoal}
                    onChange={(e) => setNewGoal(e.target.value as '' | GoalType)}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-sm font-semibold text-on-surface focus:outline-none focus:border-primary"
                  >
                    <option value="">{t('users.goalNotSet')}</option>
                    <option value="LOSE_WEIGHT">{t('notif.goalLoseWeight')}</option>
                    <option value="MAINTAIN_WEIGHT">{t('notif.goalMaintainWeight')}</option>
                    <option value="GAIN_WEIGHT">{t('notif.goalGainWeight')}</option>
                  </select>
                </div>

              <div className="pt-4 flex justify-end gap-2.5 border-t border-outline-variant/30">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 h-10 rounded-xl border border-outline-variant text-xs font-bold text-on-surface-variant hover:bg-surface-container"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 h-10 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95 disabled:opacity-60"
                >
                  {t('users.createSubmit')}
                </button>
              </div>
            </form>
      </RightSideDrawer>
    </div>
  );
};
