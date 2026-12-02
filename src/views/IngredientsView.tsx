import React, { useMemo, useState } from 'react';
import { IngredientItem } from '../types/kallo';
import { Pencil, Plus, Search } from 'lucide-react';
import { TablePagination } from '../components/TablePagination';
import { formatShortId } from '../utils/formatId';
import { RightSideDrawer } from '../components/RightSideDrawer';
import { useI18n } from '../contexts/LanguageContext';
import { translateDomainLabel } from '../utils/i18n';

interface IngredientsViewProps {
  ingredients: IngredientItem[];
  onSaveIngredient: (ingredient: IngredientItem, isNew: boolean) => void;
  onToggleActive: (id: string) => void;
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
  const [allergenFilter, setAllergenFilter] = useState<'ALL' | 'allergen' | 'safe'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'inactive'>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ingredients.filter((ing) => {
      if (allergenFilter === 'allergen' && !ing.isAllergen) return false;
      if (allergenFilter === 'safe' && ing.isAllergen) return false;
      if (statusFilter === 'active' && !ing.active) return false;
      if (statusFilter === 'inactive' && ing.active) return false;
      if (
        q &&
        !ing.name.toLowerCase().includes(q) &&
        !ing.id.toLowerCase().includes(q) &&
        !ing.group.toLowerCase().includes(q) &&
        !translateDomainLabel(ing.group, lang).toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [ingredients, search, allergenFilter, statusFilter, lang]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedIngredients = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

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

  const handleSubmit = (e: React.FormEvent) => {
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
    onSaveIngredient(item, !editingId);
    setDrawerOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-on-surface tracking-tight">{t('ingredients.title')}</h1>
          <p className="text-[13.5px] text-on-surface-variant mt-1">{t('ingredients.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={openCreateDrawer}
          className="h-10 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm shadow-primary/20 hover:opacity-95 inline-flex items-center gap-1.5 self-start"
        >
          <Plus className="w-[18px] h-[18px]" />
          {t('ingredients.addBtn')}
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4">
          <p className="text-xs font-bold text-on-surface-variant">{t('ingredients.kpiTotal')}</p>
          <p className="text-2xl font-extrabold text-on-surface mt-1.5 tabular-nums">
            {ingredients.length.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4">
          <p className="text-xs font-bold text-on-surface-variant">{t('ingredients.kpiInUse')}</p>
          <p className="text-2xl font-extrabold text-primary dark:text-primary-fixed-dim mt-1.5 tabular-nums">
            {ingredients.filter((i) => i.active).length.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4">
          <p className="text-xs font-bold text-on-surface-variant">{t('ingredients.kpiAllergen')}</p>
          <p className="text-2xl font-extrabold text-amber-700 dark:text-amber-400 mt-1.5 tabular-nums">
            {ingredients.filter((i) => i.isAllergen).length.toLocaleString(numberLocale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4">
          <p className="text-xs font-bold text-on-surface-variant">{t('ingredients.kpiHidden')}</p>
          <p className="text-2xl font-extrabold text-outline mt-1.5 tabular-nums">
            {ingredients.filter((i) => !i.active).length.toLocaleString(numberLocale)}
          </p>
        </div>
      </div>

      {/* Table */}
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
              placeholder={t('ingredients.searchPlaceholder')}
              className="w-full h-10 pl-10 pr-3.5 rounded-xl border border-outline-variant/60 text-[13px] focus:outline-none focus:border-primary"
            />
          </div>
          <select
            value={allergenFilter}
            onChange={(e) => {
              setAllergenFilter(e.target.value as 'ALL' | 'allergen' | 'safe');
              setPage(1);
            }}
            className="h-10 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold"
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
            className="h-10 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold"
          >
            <option value="ALL">{t('ingredients.allStatuses')}</option>
            <option value="active">{t('common.enabled')}</option>
            <option value="inactive">{t('common.disabled')}</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                <th className="py-3.5 px-5">{t('ingredients.colIngredient')}</th>
                <th className="py-3.5 px-4">{t('ingredients.colGroup')}</th>
                <th className="py-3.5 px-4">{t('ingredients.colEnergy100')}</th>
                <th className="py-3.5 px-4 min-w-[220px]">{t('foods.colMacro')}</th>
                <th className="py-3.5 px-4">{t('ingredients.colAllergy')}</th>
                <th className="py-3.5 px-4">{t('ingredients.colActive')}</th>
                <th className="py-3.5 px-5 text-right">{t('common.editShort')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25 text-[13px]">
              {pagedIngredients.map((ing) => {
                const rawMacroTotal = ing.protein + ing.carb + ing.fat;
                const pPct = rawMacroTotal > 0 ? Math.round((ing.protein / rawMacroTotal) * 100) : 0;
                const cPct = rawMacroTotal > 0 ? Math.round((ing.carb / rawMacroTotal) * 100) : 0;
                const fPct = rawMacroTotal > 0 ? Math.max(0, 100 - pPct - cPct) : 0;

                return (
                <tr key={ing.id} className="hover:bg-surface-container-low/50">
                  <td className="py-3.5 px-5">
                    <p className="font-bold text-on-surface">{ing.name}</p>
                    <p className="text-xs font-mono text-primary dark:text-primary-fixed-dim font-semibold" title={ing.id}>#{formatShortId(ing.id)}</p>
                  </td>
                  <td className="py-3.5 px-4 text-on-surface-variant font-medium">
                    {translateDomainLabel(ing.group, lang)}
                  </td>
                  <td className="py-3.5 px-4 font-extrabold tabular-nums">{ing.kcal} kcal</td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center justify-between text-[11px] font-bold tabular-nums mb-1.5">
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
                  <td className="py-3.5 px-4">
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
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={ing.active}
                      aria-label={`${t('ingredients.colActive')}: ${ing.name}`}
                      onClick={() => onToggleActive(ing.id)}
                      className={`relative w-10 h-5.5 rounded-full transition-colors ${
                        ing.active ? 'bg-primary' : 'bg-outline-variant'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                          ing.active ? 'translate-x-4.5' : ''
                        }`}
                      />
                    </button>
                  </td>
                  <td className="py-3.5 px-5 text-right">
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
                  <button
                    type="button"
                    role="switch"
                    aria-checked={formIsAllergen}
                    aria-label={t('ingredients.allergenToggle')}
                    onClick={() => setFormIsAllergen((p) => !p)}
                    className={`relative w-10 h-5.5 rounded-full transition-colors ${
                      formIsAllergen ? 'bg-error' : 'bg-outline-variant'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                        formIsAllergen ? 'translate-x-4.5' : ''
                      }`}
                    />
                  </button>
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
                <button
                  type="button"
                  role="switch"
                  aria-checked={formActive}
                  aria-label={t('ingredients.activateNow')}
                  onClick={() => setFormActive((p) => !p)}
                  className={`relative w-10 h-5.5 rounded-full transition-colors ${
                    formActive ? 'bg-primary' : 'bg-outline-variant'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                      formActive ? 'translate-x-4.5' : ''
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
                  {editingId ? t('ingredients.saveUpdate') : t('ingredients.createSubmit')}
                </button>
              </div>
            </form>
      </RightSideDrawer>
    </div>
  );
};
