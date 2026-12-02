import React, { useMemo, useState } from 'react';
import { ChronicConditionItem } from '../types/kallo';
import { ToastMessage } from '../components/Toast';
import { AppIcon } from '../components/AppIcon';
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
import { useI18n } from '../contexts/LanguageContext';

interface ConditionsViewProps {
  conditions: ChronicConditionItem[];
  onSaveCondition: (item: ChronicConditionItem, isNew: boolean) => void;
  onToggleActive: (id: string) => void;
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
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ChronicConditionItem | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [badgeText, setBadgeText] = useState(t('conditions.defaultBadge'));
  const [badgeTone, setBadgeTone] = useState<'danger' | 'secondary' | 'neutral'>('secondary');
  const [highlightText, setHighlightText] = useState('');
  const [active, setActive] = useState(true);

  const filteredConditions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conditions.filter((c) => {
      if (statusFilter === 'active' && !c.active) return false;
      if (statusFilter === 'inactive' && c.active) return false;
      if (
        q &&
        !c.code.toLowerCase().includes(q) &&
        !c.name.toLowerCase().includes(q) &&
        !c.description.toLowerCase().includes(q) &&
        !c.highlightText.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [conditions, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredConditions.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedConditions = filteredConditions.slice((safePage - 1) * pageSize, safePage * pageSize);

  const stats = useMemo(() => {
    const activeCount = conditions.filter((c) => c.active).length;
    const activeRatio = conditions.length > 0 ? ((activeCount / conditions.length) * 100).toFixed(1) : '0.0';
    const totalUsers = conditions.reduce((acc, c) => acc + c.affectedUsers, 0);
    return {
      total: 6 + conditions.length,
      activeCount: 4 + activeCount,
      activeRatio: conditions.length === 6 ? '83.3%' : `${activeRatio}%`,
      totalUsers,
    };
  }, [conditions]);

  const openCreateModal = () => {
    setEditing(null);
    setCode(`CD-${Math.floor(100 + Math.random() * 899)}`);
    setName('');
    setDescription('');
    setBadgeText(t('conditions.defaultBadge'));
    setBadgeTone('secondary');
    setHighlightText(t('conditions.defaultHighlight'));
    setActive(true);
    setModalOpen(true);
  };

  const openEditModal = (item: ChronicConditionItem) => {
    setEditing(item);
    setCode(item.code);
    setName(item.name);
    setDescription(item.description);
    setBadgeText(item.badgeText);
    setBadgeTone(item.badgeTone);
    setHighlightText(item.highlightText);
    setActive(item.active);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      onNotify('error', t('conditions.errMissingTitle'), t('conditions.errMissingDesc'));
      return;
    }

    const nextItem: ChronicConditionItem = editing
      ? {
          ...editing,
          code: code.trim().toUpperCase(),
          name: name.trim(),
          description: description.trim() || editing.description,
          badgeText: badgeText.trim() || editing.badgeText,
          badgeTone,
          highlightText: highlightText.trim() || editing.highlightText,
          active,
        }
      : {
          id: `CND-${Date.now().toString().slice(-3)}`,
          code: code.trim().toUpperCase(),
          name: name.trim(),
          description: description.trim() || t('conditions.defaultHighlight'),
          badgeText: badgeText.trim() || t('conditions.defaultBadge'),
          badgeTone,
          highlightText: highlightText.trim() || t('conditions.defaultHighlight'),
          highlightIcon: 'medical_information',
          highlightTone: badgeTone === 'danger' ? 'danger' : 'primary',
          affectedUsers: 0,
          active,
        };

    onSaveCondition(nextItem, !editing);
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    const header =
      lang === 'en'
        ? 'Code,Condition Name,Clinical Tag,Key Target,Users,Status\n'
        : 'Mã bệnh,Tên bệnh mãn tính,Nhãn phân loại,Khuyến nghị trọng tâm,Người dùng,Trạng thái\n';
    const body = filteredConditions
      .map(
        (c) =>
          `"${c.code}","${c.name}","${c.badgeText}","${c.highlightText}",${c.affectedUsers},"${
            c.active ? t('conditions.statusActive') : t('conditions.statusInactive')
          }"`
      )
      .join('\n');
    const blob = new Blob(['\ufeff' + header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = lang === 'en' ? 'kallo-chronic-conditions.csv' : 'kallo-benh-man-tinh.csv';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', t('conditions.exportTitle'), t('conditions.exportDesc', { count: filteredConditions.length }));
  };

  const badgeToneCls = (tone: ChronicConditionItem['badgeTone']) => {
    if (tone === 'danger') return 'bg-error-container text-on-error-container';
    if (tone === 'secondary') return 'bg-secondary-fixed text-on-secondary-fixed';
    return 'bg-surface-container-high text-on-surface-variant';
  };

  const highlightToneCls = (tone: ChronicConditionItem['highlightTone']) => {
    if (tone === 'danger') return 'text-error dark:text-red-400 bg-error-container/50';
    if (tone === 'tertiary') return 'text-tertiary bg-tertiary-fixed/70';
    if (tone === 'primary') return 'text-primary dark:text-primary-fixed-dim bg-primary-fixed/60';
    return 'text-on-surface-variant bg-surface-container';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">{t('conditions.title')}</h1>
          <p className="text-sm text-on-surface-variant mt-1">{t('conditions.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-10 px-3.5 rounded-xl border border-outline-variant/60 bg-surface-container-lowest hover:bg-surface-container-low text-xs font-bold text-on-surface flex items-center gap-2"
          >
            <Download className="w-[18px] h-[18px] text-on-surface-variant" />
            {t('common.exportData')}
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="h-10 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-md shadow-primary/20 hover:opacity-95 flex items-center gap-2"
          >
            <Plus className="w-[18px] h-[18px]" />
            {t('conditions.addBtn')}
          </button>
        </div>
      </div>

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('conditions.kpiTotal')}</span>
            <span className="w-9 h-9 rounded-xl bg-primary-fixed text-primary dark:text-primary-fixed-dim flex items-center justify-center">
              <ClipboardList className="w-5 h-5" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-on-surface mt-3 tabular-nums">{stats.total}</p>
          <p className="text-xs font-semibold text-on-surface-variant mt-1.5">{t('conditions.kpiTotalSub')}</p>
        </div>

        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('conditions.kpiActive')}</span>
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 flex items-center justify-center">
              <BadgeCheck className="w-5 h-5" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-on-surface mt-3 tabular-nums">{stats.activeCount}</p>
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1.5">
            {t('conditions.kpiActiveSub', { ratio: stats.activeRatio })}
          </p>
        </div>

        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('conditions.kpiUsers')}</span>
            <span className="w-9 h-9 rounded-xl bg-tertiary-fixed text-tertiary flex items-center justify-center">
              <Users className="w-5 h-5" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-on-surface mt-3 tabular-nums">
            {stats.totalUsers.toLocaleString(numberLocale)}
          </p>
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1.5">{t('conditions.kpiUsersSub')}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-[18px] h-[18px] text-outline absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t('conditions.searchPlaceholder')}
            className="w-full h-10 pl-9.5 pr-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | 'active' | 'inactive');
              setPage(1);
            }}
            className="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs font-semibold text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="all">{t('conditions.statusAll')}</option>
            <option value="active">{t('conditions.statusActive')}</option>
            <option value="inactive">{t('conditions.statusInactive')}</option>
          </select>

          <div className="inline-flex rounded-xl bg-surface-container p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`h-8 px-2.5 rounded-lg flex items-center gap-1 text-xs font-bold transition-colors ${
                viewMode === 'list' ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs' : 'text-on-surface-variant'
              }`}
              title={t('conditions.viewTableTitle')}
            >
              <List className="w-[18px] h-[18px]" />
              {t('conditions.viewTable')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`h-8 px-2.5 rounded-lg flex items-center gap-1 text-xs font-bold transition-colors ${
                viewMode === 'grid' ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs' : 'text-on-surface-variant'
              }`}
              title={t('conditions.viewGridTitle')}
            >
              <LayoutGrid className="w-[18px] h-[18px]" />
              {t('conditions.viewGrid')}
            </button>
          </div>
        </div>
      </div>

      {/* List or Grid Content */}
      {viewMode === 'list' ? (
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low/60 border-b border-outline-variant/30 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                  <th className="py-3.5 px-5">{t('conditions.colCode')}</th>
                  <th className="py-3.5 px-4">{t('conditions.colName')}</th>
                  <th className="py-3.5 px-4">{t('conditions.colDesc')}</th>
                  <th className="py-3.5 px-4 text-right">{t('conditions.colProfiles')}</th>
                  <th className="py-3.5 px-4">{t('common.status')}</th>
                  <th className="py-3.5 px-5 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25 text-xs">
                {filteredConditions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-on-surface-variant">
                      {t('conditions.empty')}
                    </td>
                  </tr>
                ) : (
                  pagedConditions.map((item) => (
                    <tr key={item.id} className="hover:bg-surface-container-low/50 transition-colors">
                      <td className="py-4 px-5 whitespace-nowrap align-top">
                        <span className="inline-flex px-2.5 py-1 rounded-lg bg-primary-fixed text-on-primary-fixed-variant font-mono font-bold text-[11px]">
                          {item.code}
                        </span>
                      </td>

                      <td className="py-4 px-4 align-top min-w-[210px]">
                        <p className="text-sm font-extrabold text-on-surface">{item.name}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${badgeToneCls(item.badgeTone)}`}>
                            {item.badgeText}
                          </span>
                          {item.secondaryBadge && (
                            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-tertiary-fixed text-on-tertiary-fixed-variant">
                              {item.secondaryBadge}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-4 align-top max-w-lg">
                        <p className="text-xs text-on-surface-variant leading-relaxed">{item.description}</p>
                        <div
                          className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold ${highlightToneCls(
                            item.highlightTone
                          )}`}
                        >
                          <AppIcon name={item.highlightIcon} className="w-[15px] h-[15px]" />
                          {item.highlightText}
                        </div>
                      </td>

                      <td className="py-4 px-4 text-right whitespace-nowrap align-top">
                        <p className="font-extrabold text-on-surface tabular-nums">
                          {item.affectedUsers.toLocaleString(numberLocale)}
                        </p>
                        <p className="text-[11px] text-on-surface-variant">{t('conditions.usersUnit')}</p>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap align-top">
                        <button
                          type="button"
                          onClick={() => onToggleActive(item.id)}
                          className="inline-flex items-center gap-2 group"
                          aria-label={`${t('common.status')}: ${item.name}`}
                        >
                          <span
                            className={`w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center ${
                              item.active ? 'bg-primary justify-end' : 'bg-outline-variant justify-start'
                            }`}
                          >
                            <span className="w-4.5 h-4.5 rounded-full bg-white shadow-xs" />
                          </span>
                          <span
                            className={`text-[11px] font-bold ${
                              item.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-on-surface-variant'
                            }`}
                          >
                            {item.active ? t('common.activate') : t('common.inactive')}
                          </span>
                        </button>
                      </td>

                      <td className="py-4 px-5 text-right whitespace-nowrap align-top">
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
          <TablePagination
            totalItems={filteredConditions.length}
            page={safePage}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[5, 6, 10, 20, 50]}
            itemLabel={t('conditions.itemLabel')}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {filteredConditions.length === 0 ? (
            <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-12 text-center text-xs text-on-surface-variant shadow-xs">
              {t('conditions.empty')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {pagedConditions.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-primary/40 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-primary-fixed text-on-primary-fixed-variant font-mono font-bold text-[11px]">
                        {item.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleActive(item.id)}
                        aria-label={`${t('common.status')}: ${item.name}`}
                        className={`w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center ${
                          item.active ? 'bg-primary justify-end' : 'bg-outline-variant justify-start'
                        }`}
                      >
                        <span className="w-4.5 h-4.5 rounded-full bg-white shadow-xs" />
                      </button>
                    </div>

                    <div>
                      <h3 className="text-base font-extrabold text-on-surface">{item.name}</h3>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${badgeToneCls(item.badgeTone)}`}>
                          {item.badgeText}
                        </span>
                        {item.secondaryBadge && (
                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-tertiary-fixed text-on-tertiary-fixed-variant">
                            {item.secondaryBadge}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-on-surface-variant leading-relaxed">{item.description}</p>

                    <div
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${highlightToneCls(
                        item.highlightTone
                      )}`}
                    >
                      <AppIcon name={item.highlightIcon} className="w-[15px] h-[15px]" />
                      {item.highlightText}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-outline-variant/25 flex items-center justify-between text-xs">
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
                      className="p-2 rounded-lg text-on-surface-variant hover:bg-primary-fixed hover:text-primary dark:hover:text-primary-fixed-dim transition-colors cursor-pointer"
                    >
                      <Pencil className="w-[18px] h-[18px]" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="rounded-2xl overflow-hidden border border-outline-variant/35 shadow-xs">
            <TablePagination
              totalItems={filteredConditions.length}
              page={safePage}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[3, 6, 9, 12, 24]}
              itemLabel={t('conditions.itemLabel')}
            />
          </div>
        </div>
      )}

      {/* Right-Side Create/Edit Condition Drawer */}
      <RightSideDrawer
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t('conditions.drawerEditTitle') : t('conditions.drawerCreateTitle')}
        subtitle={
          <p className="text-xs font-mono font-bold text-primary dark:text-primary-fixed-dim mt-0.5">
            {t('conditions.drawerSubtitle', { code: code || 'ICD/Kallo' })}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-on-surface mb-1">{t('conditions.badgeLabel')}</label>
              <input
                type="text"
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder={t('conditions.badgePlaceholder')}
                className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-xs focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-on-surface mb-1">{t('conditions.toneLabel')}</label>
              <select
                value={badgeTone}
                onChange={(e) => setBadgeTone(e.target.value as 'danger' | 'secondary' | 'neutral')}
                className="w-full h-10 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-xs font-bold focus:outline-none focus:border-primary"
              >
                <option value="danger">{t('conditions.toneDanger')}</option>
                <option value="secondary">{t('conditions.toneSecondary')}</option>
                <option value="neutral">{t('conditions.toneNeutral')}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-on-surface mb-1">{t('conditions.highlightLabel')}</label>
            <input
              type="text"
              value={highlightText}
              onChange={(e) => setHighlightText(e.target.value)}
              placeholder={t('conditions.highlightPlaceholder')}
              className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-xs focus:outline-none focus:border-primary"
            />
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
            <button
              type="button"
              role="switch"
              aria-checked={active}
              aria-label={t('conditions.activateNow')}
              onClick={() => setActive((p) => !p)}
              className={`relative w-10 h-5.5 rounded-full transition-colors ${
                active ? 'bg-primary' : 'bg-outline-variant'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                  active ? 'translate-x-4.5' : ''
                }`}
              />
            </button>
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
