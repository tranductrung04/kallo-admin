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
import { KALLO_ASSETS } from '../constants/assets';
import { TablePagination } from '../components/TablePagination';
import { Switch } from '../components/Switch';
import { useI18n } from '../contexts/LanguageContext';
import { translateDomainLabel } from '../utils/i18n';
import { BACKEND_FOOD_CATEGORIES } from '../api/springAdapter';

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
    hasImage?: boolean;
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
  const [hasImageFilter, setHasImageFilter] = useState<'ALL' | 'WITH_IMAGE' | 'WITHOUT_IMAGE'>('ALL');
  const [showHidden, setShowHidden] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(7);

  useEffect(() => {
    if (!onQueryChange) return;
    onQueryChange({
      search,
      category: categoryFilter,
      source: sourceFilter,
      showHidden,
      hasImage:
        hasImageFilter === 'WITH_IMAGE'
          ? true
          : hasImageFilter === 'WITHOUT_IMAGE'
            ? false
            : undefined,
      page,
      pageSize,
    });
  }, [onQueryChange, search, categoryFilter, sourceFilter, showHidden, hasImageFilter, page, pageSize]);

  const categories = useMemo(
    () =>
      serverCategories && serverCategories.length > 0
        ? serverCategories
        : [...BACKEND_FOOD_CATEGORIES],
    [serverCategories]
  );

  const isServerPaged = typeof serverTotal === 'number' && Boolean(onQueryChange);

  const filtered = useMemo(() => {
    if (isServerPaged) return foods;
    const q = search.trim().toLowerCase();
    return foods.filter((f) => {
      if (!showHidden && f.hidden) return false;
      if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return false;
      if (sourceFilter !== 'ALL' && f.source !== sourceFilter) return false;
      if (hasImageFilter === 'WITH_IMAGE' && !f.image?.trim()) return false;
      if (hasImageFilter === 'WITHOUT_IMAGE' && Boolean(f.image?.trim())) return false;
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
  }, [isServerPaged, foods, search, categoryFilter, sourceFilter, showHidden, hasImageFilter]);

  const totalItems = isServerPaged ? serverTotal! : filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedFoods = useMemo(
    () => (isServerPaged ? foods : filtered.slice((safePage - 1) * pageSize, safePage * pageSize)),
    [isServerPaged, foods, filtered, safePage, pageSize]
  );

  const sourceLabel = (source: FoodSource): string => {
    if (source === 'system') return t('foods.sourceSystem');
    if (source === 'user') return t('foods.sourceUser');
    return t('foods.sourceBarcode');
  };

  return (
    <div className="flex flex-col gap-3.5 lg:h-full lg:min-h-0">
      {/* Header */}
      <div className="shrink-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-on-surface tracking-tight">{t('foods.title')}</h1>
          <p className="text-xs text-on-surface-variant mt-0.5">{t('foods.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('food-import')}
            className="h-9 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/70 text-xs font-bold text-on-surface hover:bg-surface-container-low inline-flex items-center gap-1.5"
          >
            <FileUp className="w-[17px] h-[17px] text-primary dark:text-primary-fixed-dim" />
            {t('foods.importBtn')}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('food-review')}
            className="h-9 px-3.5 rounded-xl bg-tertiary-fixed text-tertiary text-xs font-bold hover:opacity-95 inline-flex items-center gap-1.5"
          >
            <ClipboardCheck className="w-[17px] h-[17px]" />
            <span className="tabular-nums">{t('foods.reviewBtn', { count: pendingReviewCount })}</span>
          </button>

          <button
            type="button"
            onClick={onCreateFood}
            className="h-9 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm shadow-primary/20 hover:opacity-95 inline-flex items-center gap-1.5"
          >
            <Plus className="w-[17px] h-[17px]" />
            {t('foods.addBtn')}
          </button>
        </div>
      </div>

      {/* 2 KPI Tiles */}
      <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 px-4 py-2.5">
          <p className="text-xs font-bold text-on-surface-variant">{t('foods.kpiTotal')}</p>
          <p className="text-xl font-extrabold text-on-surface mt-1 tabular-nums">
            {totalItems.toLocaleString(numberLocale)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('food-review')}
          className="text-left rounded-2xl bg-surface-container-lowest border border-tertiary/30 px-4 py-2.5 hover:border-tertiary transition-colors"
        >
          <p className="text-xs font-bold text-on-surface-variant">{t('foods.kpiQueue')}</p>
          <p className="text-xl font-extrabold text-tertiary mt-1 tabular-nums">
            {t('foods.kpiQueueCount', { count: pendingReviewCount })}
          </p>
          <p className="text-[11px] text-tertiary font-bold mt-0.5">{t('foods.kpiQueueLink')}</p>
        </button>
      </div>

      {/* Filters & Table */}
      <div className="flex-1 min-h-0 flex flex-col rounded-2xl bg-surface-container-lowest border border-outline-variant/35 overflow-hidden">
        <div className="shrink-0 px-4 py-2.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-outline-variant/30">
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
                className="w-full h-9 pl-10 pr-4 rounded-xl border border-outline-variant/60 text-[13px] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface"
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
              className="h-9 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface"
            >
              <option value="ALL">{t('foods.allSources')}</option>
              <option value="system">{t('foods.sourceSystem')}</option>
              <option value="user">{t('foods.sourceUser')}</option>
              <option value="barcode">{t('foods.sourceBarcode')}</option>
            </select>

            <select
              value={hasImageFilter}
              onChange={(e) => {
                setHasImageFilter(e.target.value as 'ALL' | 'WITH_IMAGE' | 'WITHOUT_IMAGE');
                setPage(1);
              }}
              className="h-9 px-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface"
            >
              <option value="ALL">{t('foods.imageFilterAll')}</option>
              <option value="WITH_IMAGE">{t('foods.imageFilterHas')}</option>
              <option value="WITHOUT_IMAGE">{t('foods.imageFilterMissing')}</option>
            </select>
          </div>

          <Switch
            checked={showHidden}
            onChange={(next) => {
              setShowHidden(next);
              setPage(1);
            }}
            label={t('foods.showHidden')}
          />
        </div>

        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-surface-container-low">
              <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                <th className="py-2.5 px-4 w-14 text-center">{t('common.colIndex')}</th>
                <th className="py-2.5 px-4">{t('foods.colFood')}</th>
                <th className="py-2.5 px-4">{t('foods.colCategory')}</th>
                <th className="py-2.5 px-4">{t('foods.colSource')}</th>
                <th className="py-2.5 px-4">{t('foods.colPortion')}</th>
                <th className="py-2.5 px-4">{t('foods.colEnergy')}</th>
                <th className="py-2.5 px-4 min-w-[220px]">{t('foods.colMacro')}</th>
                <th className="py-2.5 px-5 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25 text-[13px]">
              {pagedFoods.map((f, idx) => {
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
                    <td className="py-2 px-4 text-center font-bold text-xs text-outline tabular-nums whitespace-nowrap">
                      {(safePage - 1) * pageSize + idx + 1}
                    </td>
                    <td className="py-2 px-4">
                      <div className="flex items-center gap-3">
                        <SafeImage
                          src={f.image}
                          alt={primaryName}
                          fallbackSrc={KALLO_ASSETS.foodPlaceholder}
                          fallbackImgClassName="w-9 h-9 rounded-xl object-contain p-1 bg-surface-container-low shrink-0 border border-outline-variant/30"
                          className="w-9 h-9 rounded-xl object-cover shrink-0 border border-outline-variant/30"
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
                          {f.barcode && (
                            <p className="text-xs text-on-surface-variant">EAN {f.barcode}</p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-2 px-4 whitespace-nowrap font-semibold text-on-surface">
                      {translateDomainLabel(f.category, lang)}
                    </td>

                    <td className="py-2 px-4 whitespace-nowrap text-on-surface">
                      {sourceLabel(f.source)}
                    </td>

                    <td className="py-2 px-4">
                      <p className="font-semibold text-on-surface">{f.portionLabel}</p>
                      <p className="text-xs text-on-surface-variant tabular-nums">{f.portionGrams}g</p>
                    </td>

                    <td className="py-2 px-4">
                      <p className="font-extrabold text-on-surface tabular-nums">{f.kcalPer100g} kcal</p>
                      <p className="text-[11px] text-on-surface-variant tabular-nums">
                        {t('foods.perPortionApprox', { kcal: Math.round((f.kcalPer100g * f.portionGrams) / 100) })}
                      </p>
                    </td>

                    <td className="py-2 px-4">
                      <div className="flex items-center justify-between text-[11px] font-bold tabular-nums mb-1">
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

                    <td className="py-2 px-5 text-right">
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
                  <td colSpan={8} className="py-10 text-center text-sm text-on-surface-variant">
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
          pageSizeOptions={[5, 7, 10, 20, 50]}
          itemLabel={t('foods.itemLabel')}
        />
      </div>
    </div>
  );
};
