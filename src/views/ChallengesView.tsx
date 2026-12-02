import React, { useMemo, useState } from 'react';
import { ChallengeItem, ChallengeMetric, ChallengeStatus } from '../types/kallo';
import { Lock, Pencil, Plus, Search } from 'lucide-react';
import { TablePagination } from '../components/TablePagination';
import { RightSideDrawer } from '../components/RightSideDrawer';
import { useI18n } from '../contexts/LanguageContext';
import { translateDomainLabel } from '../utils/i18n';
import { formatShortId } from '../utils/formatId';

interface ChallengesViewProps {
  challenges: ChallengeItem[];
  onSaveChallenge: (challenge: ChallengeItem, isNew: boolean) => void;
  onToggleActive: (id: string) => void;
}

const METRIC_INFO: Record<ChallengeMetric, { label: string; unit: string }> = {
  MEAL_STREAK: { label: 'Chuỗi ngày Eat Clean', unit: 'ngày' },
  WATER_LITERS: { label: 'Lượng nước tích lũy', unit: 'lít' },
  WORKOUT_MINUTES: { label: 'Phút vận động', unit: 'phút' },
  STEPS_COUNT: { label: 'Tổng số bước chân', unit: 'bước' },
  CALO_DEFICIT: { label: 'Tổng kcal thâm hụt', unit: 'kcal' },
};

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  challenges,
  onSaveChallenge,
  onToggleActive,
}) => {
  const { lang, numberLocale, t } = useI18n();
  const [statusTab, setStatusTab] = useState<'ALL' | ChallengeStatus>('ALL');
  const [metricFilter, setMetricFilter] = useState<'ALL' | ChallengeMetric>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingChallenge, setEditingChallenge] = useState<ChallengeItem | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [metric, setMetric] = useState<ChallengeMetric>('MEAL_STREAK');
  const [targetValue, setTargetValue] = useState<number>(7);
  const [startDate, setStartDate] = useState('01/06/2025');
  const [endDate, setEndDate] = useState('15/06/2025');
  const [rewardPoints, setRewardPoints] = useState<number>(500);
  const [active, setActive] = useState(true);

  const lockedCoreFields = Boolean(editingChallenge && editingChallenge.participants > 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return challenges.filter((c) => {
      if (statusTab !== 'ALL' && c.status !== statusTab) return false;
      if (metricFilter !== 'ALL' && c.metric !== metricFilter) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.code.toLowerCase().includes(q) &&
        !translateDomainLabel(c.metricLabel, lang).toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [challenges, statusTab, metricFilter, search, lang]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedChallenges = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const openCreate = () => {
    setEditingChallenge(null);
    setCode('');
    setName('');
    setDescription('');
    setMetric('MEAL_STREAK');
    setTargetValue(7);
    setStartDate('01/06/2025');
    setEndDate('14/06/2025');
    setRewardPoints(500);
    setActive(true);
    setDrawerOpen(true);
  };

  const openEdit = (c: ChallengeItem) => {
    setEditingChallenge(c);
    setCode(c.code);
    setName(c.name);
    setDescription(c.description);
    setMetric(c.metric);
    setTargetValue(c.targetValue);
    setStartDate(c.startDate);
    setEndDate(c.endDate);
    setRewardPoints(c.rewardPoints);
    setActive(c.active);
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    const finalMetric = lockedCoreFields && editingChallenge ? editingChallenge.metric : metric;
    const finalTarget = lockedCoreFields && editingChallenge ? editingChallenge.targetValue : targetValue;
    const item: ChallengeItem = {
      id: editingChallenge?.id ?? `CHL-${String(challenges.length + 1).padStart(2, '0')}`,
      code: code.trim().toUpperCase(),
      name: name.trim(),
      description: description.trim(),
      metric: finalMetric,
      metricLabel: METRIC_INFO[finalMetric].label,
      targetValue: finalTarget,
      unit: METRIC_INFO[finalMetric].unit,
      startDate,
      endDate,
      rewardPoints,
      participants: editingChallenge?.participants ?? 0,
      completionRate: editingChallenge?.completionRate ?? 0,
      status: editingChallenge?.status ?? 'upcoming',
      active,
    };
    onSaveChallenge(item, !editingChallenge);
    setDrawerOpen(false);
  };

  const statusPill = (st: ChallengeStatus) => {
    if (st === 'ongoing') return { label: t('challenges.kpiOngoing'), cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' };
    if (st === 'upcoming') return { label: t('challenges.kpiUpcoming'), cls: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300' };
    return { label: t('challenges.kpiEnded'), cls: 'bg-surface-container text-outline' };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-on-surface tracking-tight">{t('challenges.title')}</h1>
          <p className="text-[13.5px] text-on-surface-variant mt-1">
            {t('challenges.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="h-10 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm shadow-primary/20 hover:opacity-95 inline-flex items-center gap-1.5 self-start"
        >
          <Plus className="w-[18px] h-[18px]" />
          {t('challenges.addBtn')}
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4">
          <p className="text-xs font-bold text-on-surface-variant">{t('challenges.kpiTotal')}</p>
          <p className="text-2xl font-extrabold text-on-surface mt-1.5 tabular-nums">
            {challenges.length.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4">
          <p className="text-xs font-bold text-on-surface-variant">{t('challenges.kpiOngoing')}</p>
          <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1.5 tabular-nums">
            {challenges.filter((c) => c.status === 'ongoing').length.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4">
          <p className="text-xs font-bold text-on-surface-variant">{t('challenges.kpiUpcoming')}</p>
          <p className="text-2xl font-extrabold text-sky-700 dark:text-sky-400 mt-1.5 tabular-nums">
            {challenges.filter((c) => c.status === 'upcoming').length.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4">
          <p className="text-xs font-bold text-on-surface-variant">{t('challenges.kpiEnded')}</p>
          <p className="text-2xl font-extrabold text-outline mt-1.5 tabular-nums">
            {challenges.filter((c) => c.status === 'ended').length.toLocaleString(numberLocale)}
          </p>
        </div>
      </div>

      {/* Tabs + Table */}
      <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-outline-variant/30">
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-surface-container border border-outline-variant/35 text-xs font-bold">
            {(
              [
                { id: 'ALL', label: t('common.all') },
                { id: 'ongoing', label: t('challenges.kpiOngoing') },
                { id: 'upcoming', label: t('challenges.kpiUpcoming') },
                { id: 'ended', label: t('challenges.kpiEnded') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusTab(tab.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  statusTab === tab.id ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs' : 'text-on-surface-variant'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-[17px] h-[17px] text-outline absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t('challenges.searchPlaceholder')}
                className="h-9.5 pl-9 pr-3 rounded-xl border border-outline-variant/60 text-xs focus:outline-none focus:border-primary"
              />
            </div>

            <select
              value={metricFilter}
              aria-label={t('challenges.allMetrics')}
              onChange={(e) => {
                setMetricFilter(e.target.value as 'ALL' | ChallengeMetric);
                setPage(1);
              }}
              className="h-9.5 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold"
            >
              <option value="ALL">{t('challenges.allMetrics')}</option>
              {Object.entries(METRIC_INFO).map(([k, v]) => (
                <option key={k} value={k}>
                  {translateDomainLabel(v.label, lang)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                <th className="py-3.5 px-5">{t('challenges.colChallenge')}</th>
                <th className="py-3.5 px-4">{t('challenges.colMetric')}</th>
                <th className="py-3.5 px-4">{t('challenges.colPeriod')}</th>
                <th className="py-3.5 px-4">{t('challenges.colParticipants')}</th>
                <th className="py-3.5 px-4">{t('common.status')}</th>
                <th className="py-3.5 px-4">{t('challenges.colPublic')}</th>
                <th className="py-3.5 px-5 text-right">{t('common.editShort')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25 text-[13px]">
              {pagedChallenges.map((c) => {
                const st = statusPill(c.status);
                return (
                  <tr key={c.id} className="hover:bg-surface-container-low/50">
                    <td className="py-3.5 px-5">
                      <p className="font-bold text-on-surface">{c.name}</p>
                      <p className="text-xs text-on-surface-variant">
                        <span className="font-mono font-semibold text-primary dark:text-primary-fixed-dim" title={c.code}>{formatShortId(c.code)}</span> · +{c.rewardPoints} K-Pts
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-on-surface">{translateDomainLabel(c.metricLabel, lang)}</p>
                      <p className="text-xs font-bold text-primary dark:text-primary-fixed-dim tabular-nums">
                        {c.targetValue.toLocaleString(numberLocale)} {translateDomainLabel(c.unit, lang)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-on-surface-variant tabular-nums">
                      {c.startDate} → {c.endDate}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-on-surface tabular-nums">
                        {t('challenges.participantsUnit', { count: c.participants.toLocaleString(numberLocale) })}
                      </p>
                      <div className="w-28 h-1.5 rounded-full bg-surface-container mt-1.5 overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${c.completionRate}%` }} />
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${st.cls}`}>{st.label}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={c.active}
                        aria-label={`${t('challenges.colPublic')} ${c.name}`}
                        onClick={() => onToggleActive(c.id)}
                        className={`relative w-10 h-5.5 rounded-full transition-colors ${
                          c.active ? 'bg-primary' : 'bg-outline-variant'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                            c.active ? 'translate-x-4.5' : ''
                          }`}
                        />
                      </button>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        aria-label={`${t('common.edit')} ${c.name}`}
                        onClick={() => openEdit(c)}
                        className="p-2 rounded-lg text-on-surface-variant hover:bg-primary-fixed hover:text-primary dark:hover:text-primary-fixed-dim"
                      >
                        <Pencil className="w-[18px] h-[18px]" />
                      </button>
                    </td>
                  </tr>
                );
              })}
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
          itemLabel={t('challenges.itemLabel')}
        />
      </div>

      {/* Right-Side Create/Edit Challenge Drawer */}
      <RightSideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingChallenge ? t('challenges.drawerEditTitle') : t('challenges.drawerCreateTitle')}
        subtitle={
          editingChallenge ? (
            <p className="text-xs text-on-surface-variant mt-0.5 tabular-nums">
              {t('challenges.drawerParticipants', { count: editingChallenge.participants.toLocaleString(numberLocale) })}
            </p>
          ) : undefined
        }
        closeAriaLabel={t('challenges.drawerCloseAria')}
      >

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              {lockedCoreFields && (
                <div className="rounded-xl bg-error-container/70 border border-error/40 p-3.5 flex items-start gap-2.5 text-xs text-on-error-container font-bold">
                  <Lock className="w-[18px] h-[18px] shrink-0" />
                  <span>{t('challenges.lockedWarn')}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    {t('challenges.codeLabel')} <span className="text-error dark:text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="EAT_CLEAN_7D"
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant font-mono text-xs uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('challenges.rewardLabel')}</label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={rewardPoints}
                    onChange={(e) => setRewardPoints(Number(e.target.value) || 0)}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-sm font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface mb-1">
                  {t('challenges.nameLabel')} <span className="text-error dark:text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('challenges.namePlaceholder')}
                  className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface mb-1">{t('challenges.descLabel')}</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-3 rounded-xl border border-outline-variant text-xs"
                />
              </div>

              {/* Locked Metric & Target Value Fields when participants > 0 */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className={`block text-xs font-bold mb-1 ${
                      lockedCoreFields ? 'text-error dark:text-red-400' : 'text-on-surface'
                    }`}
                  >
                    {t('challenges.metricLabel')} {lockedCoreFields ? t('challenges.lockedSuffix') : ''}
                  </label>
                  <select
                    disabled={lockedCoreFields}
                    value={metric}
                    onChange={(e) => setMetric(e.target.value as ChallengeMetric)}
                    className={`w-full h-10 px-3 rounded-xl border text-xs font-bold ${
                      lockedCoreFields
                        ? 'bg-error-container/50 border-error/50 text-on-error-container cursor-not-allowed'
                        : 'border-outline-variant bg-surface-container-lowest text-on-surface'
                    }`}
                  >
                    {Object.entries(METRIC_INFO).map(([k, v]) => (
                      <option key={k} value={k}>
                        {translateDomainLabel(v.label, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    className={`block text-xs font-bold mb-1 ${
                      lockedCoreFields ? 'text-error dark:text-red-400' : 'text-on-surface'
                    }`}
                  >
                    {t('challenges.targetLabel', { unit: translateDomainLabel(METRIC_INFO[metric].unit, lang) })}{' '}
                    {lockedCoreFields ? t('challenges.lockedSuffix') : ''}
                  </label>
                  <input
                    type="number"
                    min={1}
                    disabled={lockedCoreFields}
                    value={targetValue}
                    onChange={(e) => setTargetValue(Number(e.target.value) || 1)}
                    className={`w-full h-10 px-3 rounded-xl border text-sm font-bold tabular-nums ${
                      lockedCoreFields
                        ? 'bg-error-container/50 border-error/50 text-on-error-container cursor-not-allowed'
                        : 'border-outline-variant bg-surface-container-lowest text-on-surface'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('challenges.startDate')}</label>
                  <input
                    type="text"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('challenges.endDate')}</label>
                  <input
                    type="text"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-outline-variant/30">
                <span className="text-xs font-bold text-on-surface">{t('challenges.publicToggle')}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={active}
                  aria-label={t('challenges.publicToggle')}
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
                  {editingChallenge ? t('common.saveChanges') : t('challenges.saveCreate')}
                </button>
              </div>
            </form>
      </RightSideDrawer>
    </div>
  );
};
