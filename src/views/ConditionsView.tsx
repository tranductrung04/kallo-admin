import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChronicConditionItem } from '../types/kallo';
import { kalloApi } from '../api/client';
import { formatDisplayError } from '../utils/errorMessage';
import { ToastMessage } from '../components/Toast';
import {
  BadgeCheck,
  ClipboardList,
  Download,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { TablePagination } from '../components/TablePagination';
import { RightSideDrawer } from '../components/RightSideDrawer';
import { Switch } from '../components/Switch';
import { useI18n } from '../contexts/LanguageContext';

interface ConditionsViewProps {
  conditions: ChronicConditionItem[];
  onSaveCondition: (item: ChronicConditionItem, isNew: boolean) => Promise<void> | void;
  onToggleActive: (id: string) => Promise<void> | void;
  onNotify: (type: ToastMessage['type'], title: string, description?: string) => void;
}

export const ConditionsView: React.FC<ConditionsViewProps> = ({
  conditions,
  onSaveCondition,
  onToggleActive,
  onNotify,
}) => {
  const { lang, numberLocale, t } = useI18n();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [pagedConditions, setPagedConditions] = useState<ChronicConditionItem[]>([]);
  const [total, setTotal] = useState(conditions.length);
  const [loading, setLoading] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const fetchSeqRef = useRef(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ChronicConditionItem | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) return;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, debouncedSearch]);

  const fetchConditions = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    try {
      const res = await kalloApi.listConditions({
        q: debouncedSearch || undefined,
        status: statusFilter,
        page,
        size: pageSize,
      });
      if (seq !== fetchSeqRef.current) return;
      setPagedConditions(res.items);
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
  }, [debouncedSearch, statusFilter, page, pageSize, onNotify, t]);

  useEffect(() => {
    void fetchConditions();
  }, [fetchConditions]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);

  const stats = useMemo(() => {
    const total = conditions.length;
    const activeCount = conditions.filter((c) => c.active).length;
    const inactiveCount = total - activeCount;
    const activeRatio = total > 0 ? `${((activeCount / total) * 100).toFixed(1)}%` : '0.0%';
    const totalUsers = conditions.reduce((acc, c) => acc + c.affectedUsers, 0);
    const conditionsWithUsers = conditions.filter((c) => c.affectedUsers > 0).length;
    return {
      total,
      activeCount,
      inactiveCount,
      activeRatio,
      totalUsers,
      conditionsWithUsers,
    };
  }, [conditions]);

  const openCreateModal = () => {
    setEditing(null);
    setCode('');
    setName('');
    setDescription('');
    setActive(true);
    setModalOpen(true);
  };

  const openEditModal = (item: ChronicConditionItem) => {
    setEditing(item);
    setCode(item.code);
    setName(item.name);
    setDescription(item.description);
    setActive(item.active);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      onNotify('error', t('conditions.errMissingTitle'), t('conditions.errMissingDesc'));
      return;
    }

    const nextItem: ChronicConditionItem = {
      id: editing ? editing.id : '',
      code: code.trim().toUpperCase(),
      name: name.trim(),
      description: description.trim(),
      affectedUsers: editing ? editing.affectedUsers : 0,
      active,
      ...(editing && typeof editing.version === 'number' ? { version: editing.version } : {}),
    };

    await onSaveCondition(nextItem, !editing);
    setModalOpen(false);
    void fetchConditions();
  };

  const handleExportCsv = async () => {
    let exportItems = pagedConditions;
    if (total > pagedConditions.length) {
      try {
        const res = await kalloApi.listConditions({
          q: debouncedSearch || undefined,
          status: statusFilter,
          page: 1,
          size: Math.min(100, Math.max(total, 1)),
        });
        exportItems = res.items;
      } catch {
        exportItems = pagedConditions;
      }
    }
    const esc = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const header =
      lang === 'en'
        ? 'No.,Code,Condition Name,Description,Users,Status\n'
        : 'STT,Mã bệnh,Tên bệnh mãn tính,Mô tả,Người dùng,Trạng thái\n';
    const body = exportItems
      .map(
        (c, idx) =>
          `${idx + 1},${esc(c.code)},${esc(c.name)},${esc(c.description)},${c.affectedUsers},${esc(
            c.active ? t('conditions.statusActive') : t('conditions.statusInactive')
          )}`
      )
      .join('\n');
    const blob = new Blob(['\ufeff' + header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = lang === 'en' ? 'kallo-chronic-conditions.csv' : 'kallo-benh-man-tinh.csv';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', t('conditions.exportTitle'), t('conditions.exportDesc', { count: exportItems.length }));
  };

  return (
    <div className="flex flex-col gap-3.5 lg:h-full lg:min-h-0">
      {/* Header */}
      <div className="shrink-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-on-surface tracking-tight">{t('conditions.title')}</h1>
          <p className="text-xs text-on-surface-variant mt-0.5">{t('conditions.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="h-9 px-3.5 rounded-xl border border-outline-variant/60 bg-surface-container-lowest hover:bg-surface-container-low text-xs font-bold text-on-surface flex items-center gap-2"
          >
            <Download className="w-[17px] h-[17px] text-on-surface-variant" />
            {t('common.exportData')}
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="h-9 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-md shadow-primary/20 hover:opacity-95 flex items-center gap-2"
          >
            <Plus className="w-[17px] h-[17px]" />
            {t('conditions.addBtn')}
          </button>
        </div>
      </div>

      {/* 3 KPI Cards */}
      <div className="shrink-0 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('conditions.kpiTotal')}</span>
            <span className="w-8 h-8 rounded-xl bg-primary-fixed text-primary dark:text-primary-fixed-dim flex items-center justify-center">
              <ClipboardList className="w-4 h-4" />
            </span>
          </div>
          <p className="text-xl font-extrabold text-on-surface mt-1 tabular-nums">
            {stats.total.toLocaleString(numberLocale)}
          </p>
          <p className="text-[11px] font-semibold text-on-surface-variant mt-0.5">
            {t('conditions.kpiTotalSub', { inactive: stats.inactiveCount.toLocaleString(numberLocale) })}
          </p>
        </div>

        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('conditions.kpiActive')}</span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 flex items-center justify-center">
              <BadgeCheck className="w-4 h-4" />
            </span>
          </div>
          <p className="text-xl font-extrabold text-on-surface mt-1 tabular-nums">
            {stats.activeCount.toLocaleString(numberLocale)}
          </p>
          <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
            {t('conditions.kpiActiveSub', { ratio: stats.activeRatio })}
          </p>
        </div>

        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('conditions.kpiUsers')}</span>
            <span className="w-8 h-8 rounded-xl bg-tertiary-fixed text-tertiary flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <p className="text-xl font-extrabold text-on-surface mt-1 tabular-nums">
            {stats.totalUsers.toLocaleString(numberLocale)}
          </p>
          <p className="text-[11px] font-semibold text-on-surface-variant mt-0.5">
            {t('conditions.kpiUsersSub', { count: stats.conditionsWithUsers.toLocaleString(numberLocale) })}
          </p>
        </div>
      </div>

      {/* Toolbar + List or Grid Content */}
      <div className="flex-1 min-h-0 flex flex-col rounded-2xl bg-surface-container-lowest border border-outline-variant/35 shadow-xs overflow-hidden">
        <div className="shrink-0 px-4 py-2.5 border-b border-outline-variant/30 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-[18px] h-[18px] text-outline absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('conditions.searchPlaceholder')}
              className="w-full h-9 pl-9.5 pr-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'active' | 'inactive');
                setPage(1);
              }}
              className="h-9 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs font-semibold text-on-surface focus:outline-none focus:border-primary"
            >
              <option value="all">{t('conditions.statusAll')}</option>
              <option value="active">{t('conditions.statusActive')}</option>
              <option value="inactive">{t('conditions.statusInactive')}</option>
            </select>

            <div className="inline-flex rounded-xl bg-surface-container p-1">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`h-7 px-2.5 rounded-lg flex items-center gap-1 text-xs font-bold transition-colors ${
                  viewMode === 'list' ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs' : 'text-on-surface-variant'
                }`}
                title={t('conditions.viewTableTitle')}
              >
                <List className="w-4 h-4" />
                {t('conditions.viewTable')}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`h-7 px-2.5 rounded-lg flex items-center gap-1 text-xs font-bold transition-colors ${
                  viewMode === 'grid' ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs' : 'text-on-surface-variant'
                }`}
                title={t('conditions.viewGridTitle')}
              >
                <LayoutGrid className="w-4 h-4" />
                {t('conditions.viewGrid')}
              </button>
            </div>
          </div>
        </div>

        {viewMode === 'list' ? (
          <div className="relative flex-1 min-h-0 overflow-auto">
            {loading && hasLoadedOnce && (
              <div className="sticky top-0 inset-x-0 h-0.5 bg-primary/70 animate-pulse z-20 pointer-events-none" />
            )}
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-surface-container-low">
                <tr className="bg-surface-container-low border-b border-outline-variant/30 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                  <th className="py-2.5 px-4 w-14 text-center">{t('common.colIndex')}</th>
                  <th className="py-2.5 px-4">{t('conditions.colCode')}</th>
                  <th className="py-2.5 px-4">{t('conditions.colName')}</th>
                  <th className="py-2.5 px-4">{t('conditions.colDesc')}</th>
                  <th className="py-2.5 px-4 text-right">{t('conditions.colProfiles')}</th>
                  <th className="py-2.5 px-4">{t('common.status')}</th>
                  <th className="py-2.5 px-5 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25 text-xs">
                {pagedConditions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-on-surface-variant">
                      {t('conditions.empty')}
                    </td>
                  </tr>
                ) : (
                  pagedConditions.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-surface-container-low/50 transition-colors">
                      <td className="py-2.5 px-4 text-center font-bold text-outline tabular-nums align-top whitespace-nowrap">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap align-top font-mono text-xs text-on-surface">
                        {item.code}
                      </td>

                      <td className="py-2.5 px-4 align-top min-w-[200px]">
                        <p className="text-sm font-extrabold text-on-surface">{item.name}</p>
                      </td>

                      <td className="py-2.5 px-4 align-top max-w-lg">
                        <p
                          title={item.description || undefined}
                          className="text-xs text-on-surface-variant leading-relaxed line-clamp-2"
                        >
                          {item.description || '—'}
                        </p>
                      </td>

                      <td className="py-2.5 px-4 text-right whitespace-nowrap align-top">
                        <p className="font-extrabold text-on-surface tabular-nums">
                          {item.affectedUsers.toLocaleString(numberLocale)}
                        </p>
                        <p className="text-[11px] text-on-surface-variant">{t('conditions.usersUnit')}</p>
                      </td>

                      <td className="py-2.5 px-4 whitespace-nowrap align-top">
                        <Switch
                          checked={item.active}
                          onChange={async () => {
                            await onToggleActive(item.id);
                            void fetchConditions();
                          }}
                          ariaLabel={`${t('common.status')}: ${item.name}`}
                          checkedLabel={t('common.activate')}
                          uncheckedLabel={t('common.inactive')}
                        />
                      </td>

                      <td className="py-2.5 px-5 text-right whitespace-nowrap align-top">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          aria-label={`${t('common.edit')} ${item.name}`}
                          title={t('common.edit')}
                          className="p-2 rounded-lg text-on-surface-variant hover:bg-primary-fixed hover:text-primary dark:hover:text-primary-fixed-dim transition-colors cursor-pointer"
                        >
                          <Pencil className="w-[18px] h-[18px]" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="relative flex-1 min-h-0 overflow-auto p-3.5 bg-surface-container-low/25">
            {loading && hasLoadedOnce && (
              <div className="sticky top-0 inset-x-0 h-0.5 bg-primary/70 animate-pulse z-20 pointer-events-none" />
            )}
            {pagedConditions.length === 0 ? (
              <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-12 text-center text-xs text-on-surface-variant shadow-xs">
                {t('conditions.empty')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {pagedConditions.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-3.5 shadow-xs flex flex-col justify-between gap-2.5 hover:border-primary/40 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-xs text-on-surface">
                          {item.code}
                        </span>
                        <Switch
                          checked={item.active}
                          onChange={async () => {
                            await onToggleActive(item.id);
                            void fetchConditions();
                          }}
                          ariaLabel={`${t('common.status')}: ${item.name}`}
                        />
                      </div>

                      <div>
                        <h3 className="text-sm font-extrabold text-on-surface">{item.name}</h3>
                      </div>

                      <p
                        title={item.description || undefined}
                        className="text-xs text-on-surface-variant leading-relaxed line-clamp-2"
                      >
                        {item.description || '—'}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-outline-variant/25 flex items-center justify-between text-xs">
                      <span className="text-on-surface-variant">
                        <strong className="text-on-surface tabular-nums">
                          {item.affectedUsers.toLocaleString(numberLocale)}
                        </strong>{' '}
                        {t('conditions.profilesUnit')}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label={`${t('common.edit')} ${item.name}`}
                        title={t('common.edit')}
                        className="p-1.5 rounded-lg text-on-surface-variant hover:bg-primary-fixed hover:text-primary dark:hover:text-primary-fixed-dim transition-colors cursor-pointer"
                      >
                        <Pencil className="w-[17px] h-[17px]" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <TablePagination
          totalItems={total}
          page={safePage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          pageSizeOptions={viewMode === 'list' ? [5, 6, 10, 20, 50] : [3, 6, 9, 12, 24]}
          itemLabel={t('conditions.itemLabel')}
        />
      </div>

      {/* Right-Side Create/Edit Condition Drawer */}
      <RightSideDrawer
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t('conditions.drawerEditTitle') : t('conditions.drawerCreateTitle')}
        subtitle={
          <p className="text-xs font-mono font-bold text-primary dark:text-primary-fixed-dim mt-0.5">
            {t('conditions.drawerSubtitle', { code: code.trim().toUpperCase() || '—' })}
          </p>
        }
        closeAriaLabel={t('conditions.drawerCloseAria')}
      >
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-on-surface mb-1">
                {t('conditions.codeLabel')} <span className="text-error dark:text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="CD-DB02"
                className="w-full h-10 px-3 rounded-xl border border-outline-variant font-mono text-xs uppercase focus:outline-none focus:border-primary"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-on-surface mb-1">
                {t('conditions.nameLabel')} <span className="text-error dark:text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('conditions.namePlaceholder')}
                className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-on-surface mb-1">{t('conditions.descLabel')}</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('conditions.descPlaceholder')}
              className="w-full p-3 rounded-xl border border-outline-variant text-xs leading-relaxed focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-outline-variant/30">
            <div>
              <p className="text-xs font-bold text-on-surface">{t('conditions.activateNow')}</p>
              <p className="text-[11px] text-on-surface-variant">{t('conditions.activateHint')}</p>
            </div>
            <Switch
              checked={active}
              onChange={setActive}
              ariaLabel={t('conditions.activateNow')}
            />
          </div>

          <div className="pt-4 flex justify-end gap-2.5 border-t border-outline-variant/30">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 h-10 rounded-xl border border-outline-variant text-xs font-bold text-on-surface-variant hover:bg-surface-container"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="px-5 h-10 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95"
            >
              {editing ? t('common.saveChanges') : t('conditions.saveCreate')}
            </button>
          </div>
        </form>
      </RightSideDrawer>
    </div>
  );
};
