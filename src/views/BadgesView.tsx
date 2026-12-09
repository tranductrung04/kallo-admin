import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BadgeItem, BadgeRuleType } from '../types/kallo';
import { kalloApi } from '../api/client';
import { formatDisplayError } from '../utils/errorMessage';
import { BarChart3, Download, Pencil, Plus, Search } from 'lucide-react';
import { AppIcon } from '../components/AppIcon';
import { BadgeStatsDrawer } from '../components/BadgeStatsDrawer';
import { TablePagination } from '../components/TablePagination';
import { RightSideDrawer } from '../components/RightSideDrawer';
import { Switch } from '../components/Switch';
import { ToastMessage } from '../components/Toast';
import { useI18n } from '../contexts/LanguageContext';
import { translateDomainLabel } from '../utils/i18n';
import { BADGE_RULE_LABELS, getBadgeIconPresetByRuleType } from '../constants/badgeIcons';

interface BadgesViewProps {
  badges: BadgeItem[];
  onSaveBadge: (badge: BadgeItem, isNew: boolean) => Promise<void> | void;
  onToggleActive: (id: string) => Promise<void> | void;
  onOpenUserDetail?: (userId: string) => void;
  onNotify?: (type: ToastMessage['type'], title: string, description?: string) => void;
}

export const BadgesView: React.FC<BadgesViewProps> = ({
  badges,
  onSaveBadge,
  onToggleActive,
  onOpenUserDetail,
  onNotify,
}) => {
  const { lang, numberLocale, t } = useI18n();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [ruleFilter, setRuleFilter] = useState<'ALL' | BadgeRuleType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'inactive'>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(7);
  const [pagedBadges, setPagedBadges] = useState<BadgeItem[]>([]);
  const [total, setTotal] = useState(badges.length);
  const [loading, setLoading] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const fetchSeqRef = useRef(0);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [statsBadge, setStatsBadge] = useState<BadgeItem | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingLocked, setEditingLocked] = useState(false);
  const [editingVersion, setEditingVersion] = useState<number | undefined>(undefined);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [ruleType, setRuleType] = useState<BadgeRuleType>('STREAK_DAYS');
  const [threshold, setThreshold] = useState<string>('7');
  const [kPoints, setKPoints] = useState<number>(100);
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [active, setActive] = useState(true);

  const isFirstLog = ruleType === 'FIRST_LOG';

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) return;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, debouncedSearch]);

  const fetchBadges = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    try {
      const res = await kalloApi.listBadges({
        q: debouncedSearch || undefined,
        ruleType: ruleFilter,
        status: statusFilter,
        sort: 'sortOrder,asc',
        page,
        size: pageSize,
      });
      if (seq !== fetchSeqRef.current) return;
      setPagedBadges(res.items);
      setTotal(res.total);
      setHasLoadedOnce(true);
    } catch (err) {
      if (seq !== fetchSeqRef.current) return;
      onNotify?.('error', t('toast.apiError'), formatDisplayError(err, t));
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [debouncedSearch, ruleFilter, statusFilter, page, pageSize, onNotify, t]);

  useEffect(() => {
    void fetchBadges();
  }, [fetchBadges]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);

  const activeCount = useMemo(() => badges.filter((b) => b.active).length, [badges]);
  const inactiveCount = useMemo(() => badges.filter((b) => !b.active).length, [badges]);

  const openCreate = () => {
    setEditingId(null);
    setEditingLocked(false);
    setEditingVersion(undefined);
    setName('');
    setDescription('');
    setRuleType('STREAK_DAYS');
    setThreshold('7');
    setKPoints(100);
    setDisplayOrder(badges.length + 1);
    setActive(true);
    setDrawerOpen(true);
  };

  const openEdit = (b: BadgeItem) => {
    setEditingId(b.id);
    setEditingLocked(Boolean(b.locked));
    setEditingVersion(b.version);
    setName(b.name);
    setDescription(b.description);
    setRuleType(b.ruleType);
    setThreshold(String(b.threshold));
    setKPoints(b.kPoints);
    setDisplayOrder(b.displayOrder);
    setActive(b.active);
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedDesc = description.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) return;
    if (!trimmedDesc || trimmedDesc.length > 500) return;
    const parsedThreshold = isFirstLog ? 1 : Number(threshold);
    if (!Number.isInteger(parsedThreshold) || parsedThreshold < 1 || parsedThreshold > 10000) return;
    if (!Number.isInteger(kPoints) || kPoints < 0 || kPoints > 10000) return;
    if (!Number.isInteger(displayOrder) || displayOrder < 0 || displayOrder > 9999) return;

    const badge: BadgeItem = {
      id: editingId ?? `BDG-${String(badges.length + 1).padStart(2, '0')}`,
      name: trimmedName,
      description: trimmedDesc,
      ruleType,
      ruleLabel: BADGE_RULE_LABELS[ruleType],
      threshold: parsedThreshold,
      kPoints,
      displayOrder,
      earnedCount: editingId ? badges.find((x) => x.id === editingId)?.earnedCount ?? 0 : 0,
      active,
      locked: editingLocked,
      version: editingVersion,
    };
    await onSaveBadge(badge, !editingId);
    setDrawerOpen(false);
    void fetchBadges();
  };

  const handleExportCsv = async () => {
    let exportItems = pagedBadges;
    if (total > pagedBadges.length) {
      try {
        const res = await kalloApi.listBadges({
          q: debouncedSearch || undefined,
          ruleType: ruleFilter,
          status: statusFilter,
          sort: 'sortOrder,asc',
          page: 1,
          size: Math.min(100, Math.max(total, 1)),
        });
        exportItems = res.items;
      } catch {
        exportItems = pagedBadges;
      }
    }
    const esc = (v: string) => `"${(v ?? '').replace(/"/g, '""')}"`;
    const header =
      lang === 'en'
        ? 'No.,Badge Name,Description,Rule Type,Unlock Rule,Threshold,Points Reward,Earned,Status\n'
        : 'STT,Tên huy hiệu,Mô tả,Loại điều kiện,Điều kiện đạt,Ngưỡng,Điểm thưởng,Đã đạt,Trạng thái\n';
    const body = exportItems
      .map(
        (b, idx) =>
          `${idx + 1},${esc(b.name)},${esc(b.description)},${esc(b.ruleType)},${esc(
            translateDomainLabel(b.ruleLabel, lang)
          )},${b.threshold},${b.kPoints},${b.earnedCount},${esc(
            b.active ? t('common.activate') : t('common.inactive')
          )}`
      )
      .join('\n');
    const blob = new Blob(['\ufeff' + header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = lang === 'en' ? 'kallo-badges.csv' : 'kallo-huy-hieu.csv';
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('success', t('badges.exportTitle'), t('badges.exportDesc', { count: exportItems.length }));
  };

  const selectedPreset = getBadgeIconPresetByRuleType(ruleType);

  return (
    <div className="flex flex-col gap-3.5 lg:h-full lg:min-h-0">
      {/* Header */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-on-surface tracking-tight">{t('badges.title')}</h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {t('badges.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="h-9 px-3.5 rounded-xl border border-outline-variant/60 bg-surface-container-lowest hover:bg-surface-container-low text-xs font-bold text-on-surface flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-[17px] h-[17px] text-on-surface-variant" />
            {t('common.exportData')}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="h-9 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm shadow-primary/20 hover:opacity-95 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-[17px] h-[17px]" />
            {t('badges.addBtn')}
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="shrink-0 grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5">
          <p className="text-xs font-bold text-on-surface-variant">{t('badges.kpiTotal')}</p>
          <p className="text-xl font-extrabold text-on-surface mt-1 tabular-nums">
            {badges.length.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5">
          <p className="text-xs font-bold text-on-surface-variant">{t('badges.kpiActive')}</p>
          <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
            {activeCount.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5">
          <p className="text-xs font-bold text-on-surface-variant">{t('badges.kpiInactive')}</p>
          <p className="text-xl font-extrabold text-outline mt-1 tabular-nums">
            {inactiveCount.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5">
          <p className="text-xs font-bold text-on-surface-variant">{t('badges.kpiUnlocked')}</p>
          <p className="text-xl font-extrabold text-primary dark:text-primary-fixed-dim mt-1 tabular-nums">
            {badges.reduce((acc, b) => acc + (b.earnedCount || 0), 0).toLocaleString(numberLocale)}
          </p>
        </div>
      </div>

      {/* Filter & Table */}
      <div className="flex-1 min-h-0 flex flex-col rounded-2xl bg-surface-container-lowest border border-outline-variant/35 overflow-hidden">
        <div className="shrink-0 px-4 py-2.5 flex flex-wrap items-center gap-3 border-b border-outline-variant/30">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-[18px] h-[18px] text-outline absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('badges.searchPlaceholder')}
              className="w-full h-9 pl-10 pr-3.5 rounded-xl border border-outline-variant/60 text-[13px] focus:outline-none focus:border-primary"
            />
          </div>
          <select
            value={ruleFilter}
            aria-label={t('badges.allRules')}
            onChange={(e) => {
              setRuleFilter(e.target.value as 'ALL' | BadgeRuleType);
              setPage(1);
            }}
            className="h-9 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold"
          >
            <option value="ALL">{t('badges.allRules')}</option>
            {Object.entries(BADGE_RULE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {translateDomainLabel(v, lang)}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            aria-label={t('badges.allStatuses')}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | 'active' | 'inactive');
              setPage(1);
            }}
            className="h-9 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold"
          >
            <option value="ALL">{t('badges.allStatuses')}</option>
            <option value="active">{t('common.enabled')}</option>
            <option value="inactive">{t('common.disabled')}</option>
          </select>
        </div>

        <div className="relative flex-1 min-h-0 overflow-auto">
          {loading && hasLoadedOnce && (
            <div className="sticky top-0 inset-x-0 h-0.5 bg-primary/70 animate-pulse z-20 pointer-events-none" />
          )}
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-surface-container-low">
              <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                <th className="py-2.5 px-4 w-14 text-center">{t('common.colIndex')}</th>
                <th className="py-2.5 px-4">{t('badges.colBadge')}</th>
                <th className="py-2.5 px-4">{t('badges.colRule')}</th>
                <th className="py-2.5 px-4">{t('badges.colReward')}</th>
                <th className="py-2.5 px-4">{t('badges.colEarned')}</th>
                <th className="py-2.5 px-4">{t('common.activate')}</th>
                <th className="py-2.5 px-5 text-right">{t('common.editShort')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25 text-[13px]">
              {pagedBadges.map((b, idx) => {
                const preset = getBadgeIconPresetByRuleType(b.ruleType);
                return (
                <tr key={b.id} className="hover:bg-surface-container-low/50">
                  <td className="py-2 px-4 text-center font-bold text-xs text-outline tabular-nums whitespace-nowrap">
                    {(safePage - 1) * pageSize + idx + 1}
                  </td>
                  <td className="py-2 px-4">
                    <div className="flex items-center gap-3">
                      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${preset.bg} ${preset.color}`}>
                        <AppIcon name={preset.key} className="w-5 h-5" />
                      </span>
                      <div>
                        <p className="font-bold text-on-surface">{b.name}</p>
                        <p className="text-[11.5px] font-mono font-semibold text-primary dark:text-primary-fixed-dim">{b.ruleType}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-2 px-4">
                    <p className="font-semibold text-on-surface">{translateDomainLabel(b.ruleLabel, lang)}</p>
                    <p className="text-xs text-on-surface-variant tabular-nums">
                      {t('badges.thresholdPrefix', { val: b.threshold.toLocaleString(numberLocale) })}
                    </p>
                  </td>
                  <td className="py-2 px-4 font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">+{b.kPoints} {t('common.pointsUnit')}</td>
                  <td className="py-2 px-4 font-semibold text-on-surface-variant tabular-nums">
                    <button
                      type="button"
                      onClick={() => setStatsBadge(b)}
                      className="font-bold text-primary dark:text-primary-fixed-dim hover:underline cursor-pointer"
                    >
                      {b.earnedCount.toLocaleString(numberLocale)}
                    </button>
                  </td>
                  <td className="py-2 px-4 whitespace-nowrap">
                    <Switch
                      checked={b.active}
                      onChange={async () => {
                        await onToggleActive(b.id);
                        void fetchBadges();
                      }}
                      ariaLabel={`${t('common.activate')} ${b.name}`}
                      checkedLabel={t('common.activate')}
                      uncheckedLabel={t('common.inactive')}
                    />
                  </td>
                  <td className="py-2 px-5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`${t('badges.statsAction')} ${b.name}`}
                        title={t('badges.statsAction')}
                        onClick={() => setStatsBadge(b)}
                        className="p-2 rounded-lg text-on-surface-variant hover:bg-primary-fixed hover:text-primary dark:hover:text-primary-fixed-dim cursor-pointer"
                      >
                        <BarChart3 className="w-[18px] h-[18px]" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${t('common.edit')} ${b.name}`}
                        onClick={() => openEdit(b)}
                        className="p-2 rounded-lg text-on-surface-variant hover:bg-primary-fixed hover:text-primary dark:hover:text-primary-fixed-dim cursor-pointer"
                      >
                        <Pencil className="w-[18px] h-[18px]" />
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}

              {pagedBadges.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-on-surface-variant">
                    {t('badges.empty')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          totalItems={total}
          page={safePage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          pageSizeOptions={[5, 7, 10, 20, 50]}
          itemLabel={t('badges.itemLabel')}
        />
      </div>

      {/* Right-Side Create/Edit Badge Drawer */}
      <RightSideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? t('badges.drawerEditTitle') : t('badges.drawerCreateTitle')}
        closeAriaLabel={t('badges.drawerCloseAria')}
      >

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <label className="text-on-surface">
                    {t('badges.nameLabel')} <span className="text-error dark:text-red-400">*</span>
                  </label>
                  <span className="text-outline tabular-nums">{name.length}/100</span>
                </div>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('badges.namePlaceholder')}
                  className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <label className="text-on-surface">
                    {t('badges.descLabel')} <span className="text-error dark:text-red-400">*</span>
                  </label>
                  <span className="text-outline tabular-nums">{description.length}/500</span>
                </div>
                <textarea
                  rows={3}
                  required
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t('badges.descPlaceholder')}
                  className="w-full p-3 rounded-xl border border-outline-variant text-xs focus:outline-none focus:border-primary"
                />
              </div>

              {/* Read-only Auto-Assigned Icon Preview */}
              <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/35">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-on-surface">{t('badges.iconPreview')}</p>
                    <p className="text-[11px] font-mono text-primary dark:text-primary-fixed-dim mt-0.5">
                      {ruleType} · {selectedPreset.key}
                    </p>
                  </div>
                  <span className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${selectedPreset.bg} ${selectedPreset.color}`}>
                    <AppIcon name={selectedPreset.key} className="w-[26px] h-[26px]" />
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('badges.ruleType')}</label>
                  <select
                    value={ruleType}
                    disabled={editingLocked}
                    onChange={(e) => {
                      const nextRule = e.target.value as BadgeRuleType;
                      setRuleType(nextRule);
                      if (nextRule === 'FIRST_LOG') {
                        setThreshold('1');
                      }
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-xs font-bold disabled:bg-surface-container disabled:text-outline"
                  >
                    {Object.entries(BADGE_RULE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {translateDomainLabel(v, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    {t('badges.thresholdLabel')} <span className="text-error dark:text-red-400">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={isFirstLog ? 1 : 10000}
                    disabled={isFirstLog || editingLocked}
                    required
                    value={isFirstLog ? '1' : threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                    placeholder="7"
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-sm font-bold disabled:bg-surface-container disabled:text-outline"
                  />
                </div>
              </div>
              <p className="text-[11px] text-on-surface-variant -mt-2">
                {editingLocked ? t('badges.lockedRuleHint') : t('badges.thresholdHint')}
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('badges.pointsLabel')}</label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={10000}
                    step={1}
                    value={kPoints}
                    onChange={(e) => setKPoints(e.target.value === '' ? 0 : Math.trunc(Number(e.target.value)))}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('common.displayOrder')}</label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={9999}
                    step={1}
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(e.target.value === '' ? 0 : Math.trunc(Number(e.target.value)))}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-sm font-bold"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-outline-variant/30">
                <span className="text-xs font-bold text-on-surface">{t('badges.activateNow')}</span>
                <Switch
                  checked={active}
                  onChange={setActive}
                  ariaLabel={t('badges.activateNow')}
                />
              </div>

              <div className="pt-4 flex justify-end gap-2.5 border-t border-outline-variant/30">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="px-4 h-10 rounded-xl border border-outline-variant text-xs font-bold text-on-surface-variant hover:bg-surface-container"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 h-10 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95"
                >
                  {editingId ? t('badges.saveEdit') : t('badges.saveCreate')}
                </button>
              </div>
            </form>
      </RightSideDrawer>

      <BadgeStatsDrawer
        badge={statsBadge}
        open={Boolean(statsBadge)}
        onClose={() => setStatsBadge(null)}
        onOpenUserDetail={onOpenUserDetail}
        onNotify={onNotify}
      />
    </div>
  );
};
