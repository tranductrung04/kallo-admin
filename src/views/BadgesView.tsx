import React, { useMemo, useState } from 'react';
import { BadgeItem, BadgeRuleType } from '../types/kallo';
import { Pencil, Plus, Search } from 'lucide-react';
import { AppIcon } from '../components/AppIcon';
import { TablePagination } from '../components/TablePagination';
import { RightSideDrawer } from '../components/RightSideDrawer';
import { useI18n } from '../contexts/LanguageContext';
import { translateDomainLabel } from '../utils/i18n';
import { BADGE_ICON_PRESETS, resolveBadgeIconPreset } from '../constants/badgeIcons';

interface BadgesViewProps {
  badges: BadgeItem[];
  onSaveBadge: (badge: BadgeItem, isNew: boolean) => void;
  onToggleActive: (id: string) => void;
}

const RULE_LABELS: Record<BadgeRuleType, string> = {
  STREAK_DAYS: 'Chuỗi ngày ghi chép',
  TOTAL_LOGS: 'Tổng nhật ký bữa ăn',
  WATER_GOAL: 'Đạt mục tiêu nước',
  WORKOUT_MIN: 'Tổng phút tập luyện',
  CHALLENGE_WIN: 'Thử thách cộng đồng',
  TARGET_WEIGHT: 'Đạt cân nặng mục tiêu',
};

const ICON_PRESETS = BADGE_ICON_PRESETS;

export const BadgesView: React.FC<BadgesViewProps> = ({ badges, onSaveBadge, onToggleActive }) => {
  const { lang, numberLocale, t } = useI18n();
  const [search, setSearch] = useState('');
  const [ruleFilter, setRuleFilter] = useState<'ALL' | BadgeRuleType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'inactive'>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [iconKey, setIconKey] = useState<string>('flame');
  const [ruleType, setRuleType] = useState<BadgeRuleType>('STREAK_DAYS');
  const [threshold, setThreshold] = useState<string>('7');
  const [kPoints, setKPoints] = useState<number>(250);
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [active, setActive] = useState(true);

  const thresholdOptional = ruleType === 'CHALLENGE_WIN' || ruleType === 'TARGET_WEIGHT';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...badges]
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .filter((b) => {
        if (ruleFilter !== 'ALL' && b.ruleType !== ruleFilter) return false;
        if (statusFilter === 'active' && !b.active) return false;
        if (statusFilter === 'inactive' && b.active) return false;
        if (
          q &&
          !b.name.toLowerCase().includes(q) &&
          !b.code.toLowerCase().includes(q) &&
          !translateDomainLabel(b.ruleLabel, lang).toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [badges, search, ruleFilter, statusFilter, lang]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedBadges = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const activeCount = useMemo(() => badges.filter((b) => b.active).length, [badges]);
  const inactiveCount = useMemo(() => badges.filter((b) => !b.active).length, [badges]);

  const openCreate = () => {
    setEditingId(null);
    setCode('');
    setName('');
    setDescription('');
    setIconKey('trophy');
    setRuleType('STREAK_DAYS');
    setThreshold('14');
    setKPoints(300);
    setDisplayOrder(badges.length + 1);
    setActive(true);
    setDrawerOpen(true);
  };

  const openEdit = (b: BadgeItem) => {
    setEditingId(b.id);
    setCode(b.code);
    setName(b.name);
    setDescription(b.description);
    setIconKey(resolveBadgeIconPreset(b.iconKey, b.code).key);
    setRuleType(b.ruleType);
    setThreshold(b.threshold !== null ? String(b.threshold) : '');
    setKPoints(b.kPoints);
    setDisplayOrder(b.displayOrder);
    setActive(b.active);
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    if (!thresholdOptional && (!threshold || Number(threshold) <= 0)) return;

    const preset = ICON_PRESETS.find((p) => p.key === iconKey) ?? ICON_PRESETS[0];
    const badge: BadgeItem = {
      id: editingId ?? `BDG-${String(badges.length + 1).padStart(2, '0')}`,
      code: code.trim().toUpperCase().slice(0, 50),
      name: name.trim().slice(0, 100),
      description: description.trim().slice(0, 500),
      iconKey: preset.key,
      iconBg: preset.bg,
      iconColor: preset.color,
      ruleType,
      ruleLabel: RULE_LABELS[ruleType],
      threshold: thresholdOptional ? null : Number(threshold),
      kPoints,
      displayOrder,
      earnedCount: editingId ? badges.find((x) => x.id === editingId)?.earnedCount ?? 0 : 0,
      active,
    };
    onSaveBadge(badge, !editingId);
    setDrawerOpen(false);
  };

  const selectedPreset = ICON_PRESETS.find((p) => p.key === iconKey) ?? ICON_PRESETS[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-on-surface tracking-tight">{t('badges.title')}</h1>
          <p className="text-[13.5px] text-on-surface-variant mt-1">
            {t('badges.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="h-10 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm shadow-primary/20 hover:opacity-95 inline-flex items-center gap-1.5 self-start"
        >
          <Plus className="w-[18px] h-[18px]" />
          {t('badges.addBtn')}
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4">
          <p className="text-xs font-bold text-on-surface-variant">{t('badges.kpiTotal')}</p>
          <p className="text-2xl font-extrabold text-on-surface mt-1.5 tabular-nums">
            {badges.length.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4">
          <p className="text-xs font-bold text-on-surface-variant">{t('badges.kpiActive')}</p>
          <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1.5 tabular-nums">
            {activeCount.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4">
          <p className="text-xs font-bold text-on-surface-variant">{t('badges.kpiInactive')}</p>
          <p className="text-2xl font-extrabold text-outline mt-1.5 tabular-nums">
            {inactiveCount.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4">
          <p className="text-xs font-bold text-on-surface-variant">{t('badges.kpiUnlocked')}</p>
          <p className="text-2xl font-extrabold text-primary dark:text-primary-fixed-dim mt-1.5 tabular-nums">
            {badges.reduce((acc, b) => acc + (b.earnedCount || 0), 0).toLocaleString(numberLocale)}
          </p>
        </div>
      </div>

      {/* Filter & Table */}
      <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-wrap items-center gap-3 border-b border-outline-variant/30">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-[18px] h-[18px] text-outline absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t('badges.searchPlaceholder')}
              className="w-full h-10 pl-10 pr-3.5 rounded-xl border border-outline-variant/60 text-[13px] focus:outline-none focus:border-primary"
            />
          </div>
          <select
            value={ruleFilter}
            aria-label={t('badges.allRules')}
            onChange={(e) => {
              setRuleFilter(e.target.value as 'ALL' | BadgeRuleType);
              setPage(1);
            }}
            className="h-10 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold"
          >
            <option value="ALL">{t('badges.allRules')}</option>
            {Object.entries(RULE_LABELS).map(([k, v]) => (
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
            className="h-10 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold"
          >
            <option value="ALL">{t('badges.allStatuses')}</option>
            <option value="active">{t('common.enabled')}</option>
            <option value="inactive">{t('common.disabled')}</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                <th className="py-3.5 px-5">{t('badges.colOrder')}</th>
                <th className="py-3.5 px-4">{t('badges.colBadge')}</th>
                <th className="py-3.5 px-4">{t('badges.colRule')}</th>
                <th className="py-3.5 px-4">{t('badges.colReward')}</th>
                <th className="py-3.5 px-4">{t('badges.colEarned')}</th>
                <th className="py-3.5 px-4">{t('common.activate')}</th>
                <th className="py-3.5 px-5 text-right">{t('common.editShort')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25 text-[13px]">
              {pagedBadges.map((b) => (
                <tr key={b.id} className="hover:bg-surface-container-low/50">
                  <td className="py-3.5 px-5 font-mono text-xs font-bold text-outline">#{b.displayOrder}</td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${b.iconBg} ${b.iconColor}`}>
                        <AppIcon name={b.iconKey} className="w-[22px] h-[22px]" />
                      </span>
                      <div>
                        <p className="font-bold text-on-surface">{b.name}</p>
                        <p className="text-[11.5px] font-mono font-semibold text-primary dark:text-primary-fixed-dim">{b.code}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-on-surface">{translateDomainLabel(b.ruleLabel, lang)}</p>
                    <p className="text-xs text-on-surface-variant tabular-nums">
                      {b.threshold !== null
                        ? t('badges.thresholdPrefix', { val: b.threshold.toLocaleString(numberLocale) })
                        : t('badges.autoByEvent')}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">+{b.kPoints} K-Pts</td>
                  <td className="py-3.5 px-4 font-semibold text-on-surface-variant tabular-nums">
                    {b.earnedCount.toLocaleString(numberLocale)}
                  </td>
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={b.active}
                      aria-label={`${t('common.activate')} ${b.name}`}
                      onClick={() => onToggleActive(b.id)}
                      className={`relative w-10 h-5.5 rounded-full transition-colors ${
                        b.active ? 'bg-primary' : 'bg-outline-variant'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                          b.active ? 'translate-x-4.5' : ''
                        }`}
                      />
                    </button>
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <button
                      type="button"
                      aria-label={`${t('common.edit')} ${b.name}`}
                      onClick={() => openEdit(b)}
                      className="p-2 rounded-lg text-on-surface-variant hover:bg-primary-fixed hover:text-primary dark:hover:text-primary-fixed-dim"
                    >
                      <Pencil className="w-[18px] h-[18px]" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TablePagination
          totalItems={filtered.length}
          page={safePage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[5, 8, 10, 20, 50]}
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
                    {t('badges.codeLabel')} <span className="text-error dark:text-red-400">*</span>
                  </label>
                  <span className="text-outline tabular-nums">{code.length}/50</span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder={lang === 'en' ? 'e.g. STREAK_14D' : 'VD: STREAK_14D'}
                  className="w-full h-10 px-3.5 rounded-xl border border-outline-variant font-mono text-sm uppercase focus:outline-none focus:border-primary"
                />
              </div>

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
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('badges.namePlaceholder')}
                  className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <label className="text-on-surface">{t('badges.descLabel')}</label>
                  <span className="text-outline tabular-nums">{description.length}/500</span>
                </div>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t('badges.descPlaceholder')}
                  className="w-full p-3 rounded-xl border border-outline-variant text-xs focus:outline-none focus:border-primary"
                />
              </div>

              {/* Icon Key + Live Preview Tile */}
              <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/35 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-on-surface">{t('badges.iconPreview')}</p>
                    <p className="text-[11px] font-mono text-primary dark:text-primary-fixed-dim mt-0.5">{iconKey}</p>
                  </div>
                  <span className={`w-12 h-12 rounded-2xl flex items-center justify-center ${selectedPreset.bg} ${selectedPreset.color}`}>
                    <AppIcon name={iconKey} className="w-[26px] h-[26px]" />
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {ICON_PRESETS.map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      aria-label={preset.key}
                      onClick={() => setIconKey(preset.key)}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all ${preset.bg} ${preset.color} ${
                        iconKey === preset.key ? 'ring-2 ring-primary border-primary' : 'border-transparent'
                      }`}
                    >
                      <AppIcon name={preset.key} className="w-[19px] h-[19px]" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('badges.ruleType')}</label>
                  <select
                    value={ruleType}
                    onChange={(e) => setRuleType(e.target.value as BadgeRuleType)}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-xs font-bold"
                  >
                    {Object.entries(RULE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {translateDomainLabel(v, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    {t('badges.thresholdLabel')}
                    {!thresholdOptional && (
                      <>
                        {' '}
                        <span className="text-error dark:text-red-400">*</span>
                      </>
                    )}
                  </label>
                  <input
                    type="number"
                    min={1}
                    disabled={thresholdOptional}
                    required={!thresholdOptional}
                    value={thresholdOptional ? '' : threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                    placeholder={thresholdOptional ? t('badges.thresholdNone') : '7'}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-sm font-bold disabled:bg-surface-container disabled:text-outline"
                  />
                </div>
              </div>
              <p className="text-[11px] text-on-surface-variant -mt-2">
                {t('badges.thresholdHint')}
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('badges.pointsLabel')}</label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={kPoints}
                    onChange={(e) => setKPoints(Number(e.target.value) || 0)}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('common.displayOrder')}</label>
                  <input
                    type="number"
                    min={1}
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(Number(e.target.value) || 1)}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-sm font-bold"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-outline-variant/30">
                <span className="text-xs font-bold text-on-surface">{t('badges.activateNow')}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={active}
                  aria-label={t('badges.activateNow')}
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
    </div>
  );
};
