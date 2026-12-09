import React, { useCallback, useEffect, useRef, useState } from 'react';
import { IngredientItem } from '../types/kallo';
import { kalloApi } from '../api/client';
import { formatDisplayError } from '../utils/errorMessage';
import { Pencil, Plus, Search } from 'lucide-react';
import { TablePagination } from '../components/TablePagination';
import { formatShortId } from '../utils/formatId';
import { RightSideDrawer } from '../components/RightSideDrawer';
import { Switch } from '../components/Switch';
import { useI18n } from '../contexts/LanguageContext';
import { translateDomainLabel } from '../utils/i18n';

interface IngredientsViewProps {
  ingredients: IngredientItem[];
  onSaveIngredient: (ingredient: IngredientItem, isNew: boolean) => Promise<void> | void;
  onToggleActive: (id: string) => Promise<void> | void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

const ALLERGEN_CHIPS = ['Hải sản giáp xác', 'Đậu phộng', 'Sữa bò / Lactose', 'Gluten', 'Trứng', 'Đậu nành', 'Hạt cây'];
const INGREDIENT_GROUPS = [
  'Thịt gia cầm',
  'Thịt đỏ',
  'Hải sản',
  'Ngũ cốc & Hạt',
  'Hạt & Đậu',
  'Rau củ quả',
  'Sữa & Chế phẩm',
];

export const IngredientsView: React.FC<IngredientsViewProps> = ({
  ingredients,
  onSaveIngredient,
  onToggleActive,
  onNotify,
}) => {
  const { lang, numberLocale, t } = useI18n();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [allergenFilter, setAllergenFilter] = useState<'ALL' | 'allergen' | 'safe'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'inactive'>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [pagedIngredients, setPagedIngredients] = useState<IngredientItem[]>([]);
  const [total, setTotal] = useState(ingredients.length);
  const [loading, setLoading] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const fetchSeqRef = useRef(0);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formId, setFormId] = useState('ING-1429');
  const [formName, setFormName] = useState('');
  const [formGroup, setFormGroup] = useState('Thịt gia cầm');
  const [formUnit, setFormUnit] = useState('100g');
  const [formKcal, setFormKcal] = useState(0);
  const [formProtein, setFormProtein] = useState(0);
  const [formCarb, setFormCarb] = useState(0);
  const [formFat, setFormFat] = useState(0);
  const [formFiber, setFormFiber] = useState(0);
  const [formSodium, setFormSodium] = useState(0);
  const [formIsAllergen, setFormIsAllergen] = useState(false);
  const [formAllergens, setFormAllergens] = useState<string[]>([]);
  const [formActive, setFormActive] = useState(true);

  const macroSum = Number((formProtein + formCarb + formFat).toFixed(1));
  const macroInvalid = macroSum > 105;

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) return;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, debouncedSearch]);

  const fetchIngredients = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    try {
      const res = await kalloApi.listIngredients({
        q: debouncedSearch || undefined,
        allergen: allergenFilter,
        status: statusFilter,
        page,
        size: pageSize,
      });
      if (seq !== fetchSeqRef.current) return;
      setPagedIngredients(res.items);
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
  }, [debouncedSearch, allergenFilter, statusFilter, page, pageSize, onNotify, t]);

  useEffect(() => {
    void fetchIngredients();
  }, [fetchIngredients]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);

  const openCreateDrawer = () => {
    setEditingId(null);
    setFormId('');
    setFormName('');
    setFormGroup('Rau củ quả');
    setFormUnit('100g');
    setFormKcal(42);
    setFormProtein(2.5);
    setFormCarb(7.0);
    setFormFat(0.4);
    setFormFiber(2.4);
    setFormSodium(28);
    setFormIsAllergen(false);
    setFormAllergens([]);
    setFormActive(true);
    setDrawerOpen(true);
  };

  const openEditDrawer = (ing: IngredientItem) => {
    setEditingId(ing.id);
    setFormId(ing.id);
    setFormName(ing.name);
    setFormGroup(ing.group);
    setFormUnit(ing.unit);
    setFormKcal(ing.kcal);
    setFormProtein(ing.protein);
    setFormCarb(ing.carb);
    setFormFat(ing.fat);
    setFormFiber(ing.fiber);
    setFormSodium(ing.sodium);
    setFormIsAllergen(ing.isAllergen);
    setFormAllergens(ing.allergens);
    setFormActive(ing.active);
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    if (macroInvalid) {
      onNotify(
        'error',
        t('ingredients.labErrorTitle'),
        t('ingredients.labErrorDesc', { sum: macroSum })
      );
      return;
    }

    const item: IngredientItem = {
      id: formId,
      name: formName.trim(),
      group: formGroup,
      unit: formUnit,
      kcal: formKcal,
      protein: formProtein,
      carb: formCarb,
      fat: formFat,
      fiber: formFiber,
      sodium: formSodium,
      isAllergen: formIsAllergen,
      allergens: formIsAllergen ? formAllergens : [],
      active: formActive,
      usedInDishes: editingId ? ingredients.find((i) => i.id === editingId)?.usedInDishes ?? 0 : 0,
    };
    await onSaveIngredient(item, !editingId);
    setDrawerOpen(false);
    void fetchIngredients();
  };

  return (
    <div className="flex flex-col gap-3.5 lg:h-full lg:min-h-0">
      {/* Header */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-on-surface tracking-tight">{t('ingredients.title')}</h1>
          <p className="text-xs text-on-surface-variant mt-0.5">{t('ingredients.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={openCreateDrawer}
          className="h-9 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm shadow-primary/20 hover:opacity-95 inline-flex items-center gap-1.5 self-start"
        >
          <Plus className="w-[17px] h-[17px]" />
          {t('ingredients.addBtn')}
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="shrink-0 grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5">
          <p className="text-xs font-bold text-on-surface-variant">{t('ingredients.kpiTotal')}</p>
          <p className="text-xl font-extrabold text-on-surface mt-1 tabular-nums">
            {ingredients.length.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5">
          <p className="text-xs font-bold text-on-surface-variant">{t('ingredients.kpiInUse')}</p>
          <p className="text-xl font-extrabold text-primary dark:text-primary-fixed-dim mt-1 tabular-nums">
            {ingredients.filter((i) => i.active).length.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5">
          <p className="text-xs font-bold text-on-surface-variant">{t('ingredients.kpiAllergen')}</p>
          <p className="text-xl font-extrabold text-amber-700 dark:text-amber-400 mt-1 tabular-nums">
            {ingredients.filter((i) => i.isAllergen).length.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5">
          <p className="text-xs font-bold text-on-surface-variant">{t('ingredients.kpiHidden')}</p>
          <p className="text-xl font-extrabold text-outline mt-1 tabular-nums">
            {ingredients.filter((i) => !i.active).length.toLocaleString(numberLocale)}
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 min-h-0 flex flex-col rounded-2xl bg-surface-container-lowest border border-outline-variant/35 overflow-hidden">
        <div className="shrink-0 px-4 py-2.5 flex flex-wrap items-center gap-3 border-b border-outline-variant/30">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-[18px] h-[18px] text-outline absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('ingredients.searchPlaceholder')}
              className="w-full h-9 pl-10 pr-3.5 rounded-xl border border-outline-variant/60 text-[13px] focus:outline-none focus:border-primary"
            />
          </div>
          <select
            value={allergenFilter}
            onChange={(e) => {
              setAllergenFilter(e.target.value as 'ALL' | 'allergen' | 'safe');
              setPage(1);
            }}
            className="h-9 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold"
          >
            <option value="ALL">{t('ingredients.allAllergens')}</option>
            <option value="allergen">{t('ingredients.hasAllergen')}</option>
            <option value="safe">{t('ingredients.noAllergen')}</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | 'active' | 'inactive');
              setPage(1);
            }}
            className="h-9 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold"
          >
            <option value="ALL">{t('ingredients.allStatuses')}</option>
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
                <th className="py-2.5 px-4">{t('ingredients.colIngredient')}</th>
                <th className="py-2.5 px-4">{t('ingredients.colGroup')}</th>
                <th className="py-2.5 px-4">{t('ingredients.colEnergy100')}</th>
                <th className="py-2.5 px-4 min-w-[220px]">{t('foods.colMacro')}</th>
                <th className="py-2.5 px-4">{t('ingredients.colAllergy')}</th>
                <th className="py-2.5 px-4">{t('ingredients.colActive')}</th>
                <th className="py-2.5 px-5 text-right">{t('common.editShort')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25 text-[13px]">
              {pagedIngredients.map((ing, idx) => {
                const rawMacroTotal = ing.protein + ing.carb + ing.fat;
                const pPct = rawMacroTotal > 0 ? Math.round((ing.protein / rawMacroTotal) * 100) : 0;
                const cPct = rawMacroTotal > 0 ? Math.round((ing.carb / rawMacroTotal) * 100) : 0;
                const fPct = rawMacroTotal > 0 ? Math.max(0, 100 - pPct - cPct) : 0;

                return (
                <tr key={ing.id} className="hover:bg-surface-container-low/50">
                  <td className="py-2.5 px-4 text-center font-bold text-xs text-outline tabular-nums whitespace-nowrap">
                    {(safePage - 1) * pageSize + idx + 1}
                  </td>
                  <td className="py-2.5 px-4">
                    <p className="font-bold text-on-surface">{ing.name}</p>
                    <p className="text-xs font-mono text-primary dark:text-primary-fixed-dim font-semibold" title={ing.id}>#{formatShortId(ing.id)}</p>
                  </td>
                  <td className="py-2.5 px-4 text-on-surface-variant font-medium">
                    {translateDomainLabel(ing.group, lang)}
                  </td>
                  <td className="py-2.5 px-4 font-extrabold tabular-nums">{ing.kcal} kcal</td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center justify-between text-[11px] font-bold tabular-nums mb-1">
                      <span className="text-sky-700 dark:text-sky-300">P {ing.protein}g</span>
                      <span className="text-amber-700 dark:text-amber-300">C {ing.carb}g</span>
                      <span className="text-rose-700 dark:text-rose-300">F {ing.fat}g</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden flex">
                      <div style={{ width: `${pPct}%` }} className="bg-sky-500" />
                      <div style={{ width: `${cPct}%` }} className="bg-amber-500" />
                      <div style={{ width: `${fPct}%` }} className="bg-rose-500" />
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    {ing.isAllergen ? (
                      <div className="flex flex-wrap gap-1">
                        {ing.allergens.map((a) => (
                          <span
                            key={a}
                            className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[11px] font-bold"
                          >
                            {translateDomainLabel(a, lang)}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-outline">{t('common.none')}</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <Switch
                      checked={ing.active}
                      onChange={async () => {
                        await onToggleActive(ing.id);
                        void fetchIngredients();
                      }}
                      ariaLabel={`${t('ingredients.colActive')}: ${ing.name}`}
                      checkedLabel={t('common.activate')}
                      uncheckedLabel={t('common.inactive')}
                    />
                  </td>
                  <td className="py-2.5 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => openEditDrawer(ing)}
                      aria-label={`${t('common.edit')} ${ing.name}`}
                      className="p-2 rounded-lg text-on-surface-variant hover:bg-primary-fixed hover:text-primary dark:hover:text-primary-fixed-dim"
                    >
                      <Pencil className="w-[18px] h-[18px]" />
                    </button>
                  </td>
                </tr>
                );
              })}

              {pagedIngredients.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-on-surface-variant">
                    {t('ingredients.empty')}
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
          pageSizeOptions={[5, 8, 10, 20, 50]}
          itemLabel={t('ingredients.itemLabel')}
        />
      </div>

      {/* Right-Side Slide-Over Drawer */}
      <RightSideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? t('ingredients.drawerEditTitle') : t('ingredients.drawerCreateTitle')}
        subtitle={
          <p className="text-xs font-mono font-bold text-primary dark:text-primary-fixed-dim mt-0.5">
            {t('common.systemCode', { code: formId })}
          </p>
        }
        closeAriaLabel={t('ingredients.drawerCloseAria')}
      >

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1.5">
                  {t('ingredients.nameLabel')} <span className="text-error dark:text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder={t('ingredients.namePlaceholder')}
                  className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1.5">{t('ingredients.colGroup')}</label>
                  <select
                    value={formGroup}
                    onChange={(e) => setFormGroup(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-xs font-bold"
                  >
                    {INGREDIENT_GROUPS.map((grp) => (
                      <option key={grp} value={grp}>
                        {translateDomainLabel(grp, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1.5">{t('ingredients.unitLabel')}</label>
                  <input
                    type="text"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-xs font-bold"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-surface-container-low p-4 space-y-3 border border-outline-variant/35">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-on-surface">{t('ingredients.labTitle')}</span>
                  <span
                    className={`text-[11px] font-bold tabular-nums ${
                      macroInvalid ? 'text-error dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {t('ingredients.labTotal', { sum: macroSum })}
                  </span>
                </div>

                {macroInvalid && (
                  <p className="text-xs font-semibold text-error dark:text-red-300 bg-error-container/70 px-3 py-2 rounded-lg">
                    {t('ingredients.labWarn')}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: t('foodImport.fieldKcal'), val: formKcal, set: setFormKcal, step: 1 },
                    { label: 'Protein (g)', val: formProtein, set: setFormProtein, step: 0.1 },
                    { label: 'Carb (g)', val: formCarb, set: setFormCarb, step: 0.1 },
                    { label: 'Fat (g)', val: formFat, set: setFormFat, step: 0.1 },
                    { label: t('ingredients.fiberField'), val: formFiber, set: setFormFiber, step: 0.1 },
                    { label: t('ingredients.sodiumField'), val: formSodium, set: setFormSodium, step: 1 },
                  ].map((f) => (
                    <div key={f.label}>
                      <label className="block text-[11px] font-bold text-on-surface-variant mb-1">{f.label}</label>
                      <input
                        type="number"
                        min={0}
                        step={f.step}
                        value={f.val}
                        onChange={(e) => f.set(Number(e.target.value) || 0)}
                        className="w-full h-9 px-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-xs font-bold tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-on-surface">{t('ingredients.allergenToggle')}</span>
                  <Switch
                    checked={formIsAllergen}
                    onChange={setFormIsAllergen}
                    ariaLabel={t('ingredients.allergenToggle')}
                    tone="danger"
                  />
                </div>

                {formIsAllergen && (
                  <div className="flex flex-wrap gap-1.5">
                    {ALLERGEN_CHIPS.map((chip) => {
                      const active = formAllergens.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() =>
                            setFormAllergens((prev) =>
                              prev.includes(chip) ? prev.filter((x) => x !== chip) : [...prev, chip]
                            )
                          }
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                            active
                              ? 'bg-error-container text-on-error-container border-error/40'
                              : 'bg-surface-container-low text-on-surface-variant border-outline-variant/60'
                          }`}
                        >
                          {translateDomainLabel(chip, lang)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-outline-variant/30">
                <span className="text-xs font-bold text-on-surface">{t('ingredients.activateNow')}</span>
                <Switch
                  checked={formActive}
                  onChange={setFormActive}
                  ariaLabel={t('ingredients.activateNow')}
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
                  {editingId ? t('ingredients.saveUpdate') : t('ingredients.createSubmit')}
                </button>
              </div>
            </form>
      </RightSideDrawer>
    </div>
  );
};
