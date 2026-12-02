import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Eye,
  EyeOff,
  FileUp,
  Pencil,
  Plus,
  ScanBarcode,
  Search,
} from 'lucide-react';
import { FoodItem, FoodSource, RouteId } from '../types/kallo';
import { SafeImage } from '../components/SafeImage';
import { TablePagination } from '../components/TablePagination';
import { formatShortId } from '../utils/formatId';
import { useI18n } from '../contexts/LanguageContext';
import { translateDomainLabel } from '../utils/i18n';

interface FoodsViewProps {
  foods: FoodItem[];
  pendingReviewCount: number;
  serverTotal?: number;
  serverCategories?: string[];
  onQueryChange?: (params: {
    search: string;
    category: string;
    source: string;
    showHidden: boolean;
    page: number;
    pageSize: number;
  }) => void;
  onNavigate: (route: RouteId) => void;
  onCreateFood: () => void;
  onEditFood: (foodId: string) => void;
  onToggleHidden: (foodId: string) => void;
}

export const FoodsView: React.FC<FoodsViewProps> = ({
  foods,
  pendingReviewCount,
  serverTotal,
  serverCategories,
  onQueryChange,
  onNavigate,
  onCreateFood,
  onEditFood,
  onToggleHidden,
}) => {
  const { lang, t, numberLocale } = useI18n();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | FoodSource>('ALL');
  const [showHidden, setShowHidden] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  useEffect(() => {
    if (!onQueryChange) return;
    onQueryChange({
      search,
      category: categoryFilter,
      source: sourceFilter,
      showHidden,
      page,
      pageSize,
    });
  }, [onQueryChange, search, categoryFilter, sourceFilter, showHidden, page, pageSize]);

  const categories = useMemo(
    () => (serverCategories && serverCategories.length > 0 ? serverCategories : Array.from(new Set(foods.map((f) => f.category)))),
    [serverCategories, foods]
  );

  const isServerPaged = typeof serverTotal === 'number' && Boolean(onQueryChange);

  const filtered = useMemo(() => {
    if (isServerPaged) return foods;
    const q = search.trim().toLowerCase();
    return foods.filter((f) => {
      if (!showHidden && f.hidden) return false;
      if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return false;
      if (sourceFilter !== 'ALL' && f.source !== sourceFilter) return false;
      if (
        q &&
        !f.name.toLowerCase().includes(q) &&
        !(f.englishName || '').toLowerCase().includes(q) &&
        !f.id.toLowerCase().includes(q) &&
        !(f.barcode || '').includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [isServerPaged, foods, search, categoryFilter, sourceFilter, showHidden]);

  const totalItems = isServerPaged ? serverTotal! : filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedFoods = useMemo(
    () => (isServerPaged ? foods : filtered.slice((safePage - 1) * pageSize, safePage * pageSize)),
    [isServerPaged, foods, filtered, safePage, pageSize]
  );

  const sourceBadge = (source: FoodSource) => {
    if (source === 'system') return { label: t('foods.sourceSystem'), cls: 'bg-primary-fixed text-primary dark:text-primary-fixed-dim' };
    if (source === 'user') return { label: t('foods.sourceUser'), cls: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300' };
    return { label: t('foods.sourceBarcode'), cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300' };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-on-surface tracking-tight">{t('foods.title')}</h1>
          <p className="text-[13.5px] text-on-surface-variant mt-1">{t('foods.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('food-import')}
            className="h-10 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/70 text-xs font-bold text-on-surface hover:bg-surface-container-low inline-flex items-center gap-1.5"
          >
            <FileUp className="w-[18px] h-[18px] text-primary dark:text-primary-fixed-dim" />
            {t('foods.importBtn')}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('food-review')}
            className="h-10 px-3.5 rounded-xl bg-tertiary-fixed text-tertiary text-xs font-bold hover:opacity-95 inline-flex items-center gap-1.5"
          >
            <ClipboardCheck className="w-[18px] h-[18px]" />
            <span className="tabular-nums">{t('foods.reviewBtn', { count: pendingReviewCount })}</span>
          </button>

          <button
            type="button"
            onClick={onCreateFood}
            className="h-10 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm shadow-primary/20 hover:opacity-95 inline-flex items-center gap-1.5"
          >
            <Plus className="w-[18px] h-[18px]" />
            {t('foods.addBtn')}
          </button>
        </div>
      </div>

      {/* 4 KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4 sm:p-5">
          <p className="text-xs font-bold text-on-surface-variant">{t('foods.kpiTotal')}</p>
          <p className="text-2xl font-extrabold text-on-surface mt-2 tabular-nums">{totalItems.toLocaleString(numberLocale)}</p>
          <p className="text-[11.5px] text-emerald-700 dark:text-emerald-400 font-semibold mt-1">{t('foods.kpiTotalSub')}</p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4 sm:p-5">
          <p className="text-xs font-bold text-on-surface-variant">{t('foods.kpiSystem')}</p>
          <p className="text-2xl font-extrabold text-primary dark:text-primary-fixed-dim mt-2 tabular-nums">
            {foods.filter((f) => f.source === 'system').length.toLocaleString(numberLocale)}
          </p>
          <p className="text-[11.5px] text-on-surface-variant mt-1">{t('foods.kpiSystemSub')}</p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4 sm:p-5">
          <p className="text-xs font-bold text-on-surface-variant">{t('foods.kpiCommunity')}</p>
          <p className="text-2xl font-extrabold text-sky-700 dark:text-sky-400 mt-2 tabular-nums">
            {foods.filter((f) => f.source === 'user').length.toLocaleString(numberLocale)}
          </p>
          <p className="text-[11.5px] text-on-surface-variant mt-1">{t('foods.kpiCommunitySub')}</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('food-review')}
          className="text-left rounded-2xl bg-surface-container-lowest border border-tertiary/30 p-4 sm:p-5 hover:border-tertiary transition-colors"
        >
          <p className="text-xs font-bold text-on-surface-variant">{t('foods.kpiQueue')}</p>
          <p className="text-2xl font-extrabold text-tertiary mt-2 tabular-nums">
            {t('foods.kpiQueueCount', { count: pendingReviewCount })}
          </p>
          <p className="text-[11.5px] text-tertiary font-bold mt-1">{t('foods.kpiQueueLink')}</p>
        </button>
      </div>

      {/* Filters & Table */}
      <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-outline-variant/30">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[230px] max-w-md">
              <Search className="w-[18px] h-[18px] text-outline absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t('foods.searchPlaceholder')}
                className="w-full h-10 pl-10 pr-4 rounded-xl border border-outline-variant/60 text-[13px] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface"
            >
              <option value="ALL">{t('foods.allCategories')}</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {translateDomainLabel(cat, lang)}
                </option>
              ))}
            </select>

            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value as 'ALL' | FoodSource);
                setPage(1);
              }}
              className="h-10 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface"
            >
              <option value="ALL">{t('foods.allSources')}</option>
              <option value="system">{t('foods.sourceSystem')}</option>
              <option value="user">{t('foods.sourceUser')}</option>
              <option value="barcode">{t('foods.sourceBarcode')}</option>
            </select>
          </div>

          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none text-xs font-bold text-on-surface-variant">
            <button
              type="button"
              role="switch"
              aria-checked={showHidden}
              onClick={() => {
                setShowHidden((p) => !p);
                setPage(1);
              }}
              className={`relative w-10 h-5.5 rounded-full transition-colors ${
                showHidden ? 'bg-primary' : 'bg-outline-variant'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                  showHidden ? 'translate-x-4.5' : ''
                }`}
              />
            </button>
            {t('foods.showHidden')}
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                <th className="py-3.5 px-5">{t('foods.colFood')}</th>
                <th className="py-3.5 px-4">{t('foods.colCategorySource')}</th>
                <th className="py-3.5 px-4">{t('foods.colPortion')}</th>
                <th className="py-3.5 px-4">{t('foods.colEnergy')}</th>
                <th className="py-3.5 px-4 min-w-[220px]">{t('foods.colMacro')}</th>
                <th className="py-3.5 px-5 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25 text-[13px]">
              {pagedFoods.map((f) => {
                const badge = sourceBadge(f.source);
                const macroTotal = Math.max(0.1, f.proteinPer100g + f.carbPer100g + f.fatPer100g);
                const pPct = Math.round((f.proteinPer100g / macroTotal) * 100);
                const cPct = Math.round((f.carbPer100g / macroTotal) * 100);
                const fPct = Math.max(0, 100 - pPct - cPct);
                const primaryName = lang === 'en' && f.englishName ? f.englishName : f.name;

                return (
                  <tr
                    key={f.id}
                    className={`hover:bg-surface-container-low/60 transition-colors ${f.hidden ? 'opacity-60' : ''}`}
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <SafeImage
                          src={f.image}
                          alt={primaryName}
                          className="w-11 h-11 rounded-xl object-cover shrink-0 border border-outline-variant/30"
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onEditFood(f.id)}
                              className="font-bold text-on-surface hover:text-primary dark:hover:text-primary-fixed-dim text-left"
                            >
                              {primaryName}
                            </button>
                            {f.isDraft && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 text-[10px] font-bold">
                                {t('common.draft')}
                              </span>
                            )}
                            {f.hidden && (
                              <span className="px-1.5 py-0.5 rounded bg-surface-container text-outline text-[10px] font-bold">
                                {t('common.hidden')}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-on-surface-variant">
                            <span className="font-mono font-semibold text-primary dark:text-primary-fixed-dim" title={f.id}>{formatShortId(f.id)}</span>
                            {f.barcode ? ` · EAN ${f.barcode}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-on-surface">{translateDomainLabel(f.category, lang)}</p>
                      <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-on-surface">{f.portionLabel}</p>
                      <p className="text-xs text-on-surface-variant tabular-nums">{f.portionGrams}g</p>
                    </td>

                    <td className="py-3.5 px-4">
                      <p className="font-extrabold text-on-surface tabular-nums">{f.kcalPer100g} kcal</p>
                      <p className="text-[11px] text-on-surface-variant tabular-nums">
                        {t('foods.perPortionApprox', { kcal: Math.round((f.kcalPer100g * f.portionGrams) / 100) })}
                      </p>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-between text-[11px] font-bold tabular-nums mb-1.5">
                        <span className="text-sky-700 dark:text-sky-300">P {f.proteinPer100g}g</span>
                        <span className="text-amber-700 dark:text-amber-300">C {f.carbPer100g}g</span>
                        <span className="text-rose-700 dark:text-rose-300">F {f.fatPer100g}g</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden flex">
                        <div style={{ width: `${pPct}%` }} className="bg-sky-500" />
                        <div style={{ width: `${cPct}%` }} className="bg-amber-500" />
                        <div style={{ width: `${fPct}%` }} className="bg-rose-500" />
                      </div>
                    </td>

                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditFood(f.id)}
                          className="p-2 rounded-lg text-on-surface-variant hover:bg-primary-fixed hover:text-primary dark:hover:text-primary-fixed-dim transition-colors"
                          title={t('foods.editTitle')}
                          aria-label={`${t('foods.editTitle')} ${primaryName}`}
                        >
                          <Pencil className="w-[18px] h-[18px]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleHidden(f.id)}
                          className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-container transition-colors"
                          title={f.hidden ? t('foods.restoreTitle') : t('foods.hideTitle')}
                          aria-label={`${f.hidden ? t('foods.restoreTitle') : t('foods.hideTitle')} ${primaryName}`}
                        >
                          {f.hidden ? (
                            <Eye className="w-[18px] h-[18px]" />
                          ) : (
                            <EyeOff className="w-[18px] h-[18px]" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {pagedFoods.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-on-surface-variant">
                    {t('foods.empty')}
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
          itemLabel={t('foods.itemLabel')}
        />
      </div>
    </div>
  );
};
