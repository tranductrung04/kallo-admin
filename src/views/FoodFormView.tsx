import React, { useMemo, useState } from 'react';
import { ArrowLeft, Search, Trash2 } from 'lucide-react';
import { FoodIngredientLine, FoodItem, FoodSource, IngredientItem, MealTime } from '../types/kallo';
import { SafeImage } from '../components/SafeImage';
import { KALLO_ASSETS } from '../constants/assets';
import { useI18n } from '../contexts/LanguageContext';
import { translateDomainLabel } from '../utils/i18n';

interface FoodFormViewProps {
  editingFood: FoodItem | null;
  availableIngredients: IngredientItem[];
  onCancel: () => void;
  onSave: (food: FoodItem, asDraft: boolean) => void;
}

const FOOD_CATEGORIES = [
  'Món nước',
  'Món chính / Cơm',
  'Món canh',
  'Eat Clean / Healthy',
  'Khai vị / Ăn nhẹ',
  'Ăn nhanh / Bánh mì',
  'Rau xào / Luộc',
];

const MEAL_OPTIONS: MealTime[] = ['Sáng', 'Trưa', 'Tối', 'Bữa phụ'];
const ALLERGEN_OPTIONS = ['Đậu phộng', 'Hải sản giáp xác', 'Gluten', 'Sữa bò / Lactose', 'Trứng', 'Đậu nành', 'Cá'];

export const FoodFormView: React.FC<FoodFormViewProps> = ({
  editingFood,
  availableIngredients,
  onCancel,
  onSave,
}) => {
  const { lang, t, numberLocale } = useI18n();
  const [name, setName] = useState(editingFood?.name ?? '');
  const [englishName, setEnglishName] = useState(editingFood?.englishName ?? '');
  const [category, setCategory] = useState(editingFood?.category ?? 'Món nước');
  const [source, setSource] = useState<FoodSource>(editingFood?.source ?? 'system');
  const [barcode, setBarcode] = useState(editingFood?.barcode ?? '');
  const [priceStr, setPriceStr] = useState(editingFood?.price !== undefined ? String(editingFood.price) : '');
  const [nameError, setNameError] = useState(false);
  const [meals, setMeals] = useState<MealTime[]>(editingFood?.meals ?? []);
  const [portionLabel, setPortionLabel] = useState(editingFood?.portionLabel ?? '100g');
  const [portionGrams, setPortionGrams] = useState<number>(editingFood?.portionGrams ?? 100);

  const [kcal100, setKcal100] = useState<number>(editingFood?.kcalPer100g ?? 0);
  const [protein100, setProtein100] = useState<number>(editingFood?.proteinPer100g ?? 0);
  const [carb100, setCarb100] = useState<number>(editingFood?.carbPer100g ?? 0);
  const [fat100, setFat100] = useState<number>(editingFood?.fatPer100g ?? 0);
  const [fiber100, setFiber100] = useState<number>(editingFood?.fiberPer100g ?? 0);
  const [sodium100, setSodium100] = useState<number>(editingFood?.sodiumPer100g ?? 0);

  const [imagePreview, setImagePreview] = useState(editingFood?.image ?? '');
  const [allergens, setAllergens] = useState<string[]>(editingFood?.allergens ?? []);
  const [ingredients, setIngredients] = useState<FoodIngredientLine[]>(editingFood?.ingredients ?? []);
  const [ingSearch, setIngSearch] = useState('');

  // Live auto-calculated per-portion nutrition
  const portionCalc = useMemo(() => {
    const ratio = Math.max(0, portionGrams) / 100;
    const kcal = Math.round(kcal100 * ratio);
    const protein = Number((protein100 * ratio).toFixed(1));
    const carb = Number((carb100 * ratio).toFixed(1));
    const fat = Number((fat100 * ratio).toFixed(1));
    const fiber = Number((fiber100 * ratio).toFixed(1));
    const sodium = Math.round(sodium100 * ratio);
    const tdeePct = Math.round((kcal / 2000) * 100);

    const pCal = protein * 4;
    const cCal = carb * 4;
    const fCal = fat * 9;
    const totalCal = Math.max(1, pCal + cCal + fCal);
    return {
      kcal,
      protein,
      carb,
      fat,
      fiber,
      sodium,
      tdeePct,
      pPct: Math.round((pCal / totalCal) * 100),
      cPct: Math.round((cCal / totalCal) * 100),
      fPct: Math.max(0, 100 - Math.round((pCal / totalCal) * 100) - Math.round((cCal / totalCal) * 100)),
    };
  }, [portionGrams, kcal100, protein100, carb100, fat100, fiber100, sodium100]);

  const matchingIngredients = useMemo(() => {
    const q = ingSearch.trim().toLowerCase();
    return availableIngredients.filter(
      (i) =>
        !ingredients.some((line) => line.ingredientId === i.id) &&
        (!q || i.name.toLowerCase().includes(q) || i.id.toLowerCase().includes(q))
    );
  }, [availableIngredients, ingredients, ingSearch]);

  const toggleMeal = (meal: MealTime) => {
    setMeals((prev) => (prev.includes(meal) ? prev.filter((m) => m !== meal) : [...prev, meal]));
  };

  const toggleAllergen = (tag: string) => {
    setAllergens((prev) => (prev.includes(tag) ? prev.filter((a) => a !== tag) : [...prev, tag]));
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImagePreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const buildFoodItem = (asDraft: boolean): FoodItem => {
    const parsedPrice = priceStr.trim() ? Math.max(0, Math.round(Number(priceStr))) : undefined;
    return {
      id: editingFood?.id ?? `#FOD-${Math.floor(1000 + Math.random() * 8999)}`,
      name: name.trim(),
      englishName: englishName.trim(),
      category,
      source,
      barcode: barcode.trim() || undefined,
      price: parsedPrice !== undefined && !Number.isNaN(parsedPrice) ? parsedPrice : undefined,
      image: imagePreview,
      portionLabel: portionLabel.trim() || t('foodForm.defaultPortion'),
      portionGrams: Math.max(1, portionGrams),
      kcalPer100g: kcal100,
      proteinPer100g: protein100,
      carbPer100g: carb100,
      fatPer100g: fat100,
      fiberPer100g: fiber100,
      sodiumPer100g: sodium100,
      meals,
      allergens,
      ingredients,
      hidden: editingFood?.hidden ?? false,
      isDraft: asDraft,
      updatedAt: new Date().toLocaleDateString(numberLocale),
    };
  };

  const handleAttemptSave = (asDraft: boolean) => {
    if (!name.trim()) {
      setNameError(true);
      return;
    }
    setNameError(false);
    onSave(buildFoodItem(asDraft), asDraft);
  };

  const displayEditingTitle = editingFood
    ? lang === 'en' && editingFood.englishName
      ? editingFood.englishName
      : editingFood.name
    : '';

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary dark:text-primary-fixed-dim hover:underline mb-1"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('foodForm.back')}
          </button>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-on-surface tracking-tight">
              {editingFood ? t('foodForm.editTitle', { name: displayEditingTitle }) : t('foodForm.createTitle')}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 text-[11px] font-bold">
              {editingFood?.isDraft === false ? t('common.published') : t('common.draft')}
            </span>
          </div>
        </div>
      </div>

      {/* 2-Column Form Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols) */}
        <div className="xl:col-span-7 space-y-5">
          {/* Basic Info Card */}
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6 space-y-4">
            <h2 className="text-[15px] font-extrabold text-on-surface">{t('foodForm.basicInfo')}</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-on-surface mb-1.5">
                  {t('foodForm.nameVi')} <span className="text-error dark:text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  placeholder="Phở bò tái chín Kallo"
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError(false);
                  }}
                  className={`w-full h-10 px-3.5 rounded-xl border text-sm font-medium focus:outline-none focus:border-primary ${
                    nameError ? 'border-error ring-2 ring-error/20' : 'border-outline-variant'
                  }`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1.5">{t('foodForm.nameEn')}</label>
                <input
                  type="text"
                  value={englishName}
                  placeholder="Beef Pho (Standard Bowl)"
                  onChange={(e) => setEnglishName(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1.5">{t('foodForm.category')}</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-sm font-semibold focus:outline-none focus:border-primary"
                >
                  {FOOD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {translateDomainLabel(cat, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1.5">{t('foodForm.source')}</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as FoodSource)}
                  className="w-full h-10 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-sm font-semibold focus:outline-none focus:border-primary"
                >
                  <option value="system">{t('foodForm.sourceSystemOpt')}</option>
                  <option value="user">{t('foodForm.sourceUserOpt')}</option>
                  <option value="barcode">{t('foodForm.sourceBarcodeOpt')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1.5">{t('foodForm.barcode')}</label>
                <input
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="893601249xxxx"
                  className="w-full h-10 px-3.5 rounded-xl border border-outline-variant font-mono text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-on-surface mb-1.5">{t('foodForm.priceLabel')}</label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={priceStr}
                  onChange={(e) => setPriceStr(e.target.value)}
                  placeholder={t('foodForm.pricePlaceholder')}
                  className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm font-semibold tabular-nums focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-on-surface mb-2">{t('foodForm.meals')}</label>
              <div className="flex flex-wrap gap-2">
                {MEAL_OPTIONS.map((m) => {
                  const selected = meals.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => toggleMeal(m)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                        selected
                          ? 'bg-primary text-white border-primary'
                          : 'bg-surface-container-low text-on-surface-variant border-outline-variant/60 hover:border-primary'
                      }`}
                    >
                      {translateDomainLabel(m, lang)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Standard Portion & 100g Nutrition */}
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-[15px] font-extrabold text-on-surface">{t('foodForm.portionSection')}</h2>
              <span className="text-[11px] font-semibold text-primary dark:text-primary-fixed-dim bg-primary-fixed px-2.5 py-1 rounded-md">
                {t('foodForm.autoConvertBadge')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-3 border-b border-outline-variant/25">
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1.5">{t('foodForm.portionLabel')}</label>
                <input
                  type="text"
                  value={portionLabel}
                  onChange={(e) => setPortionLabel(e.target.value)}
                  placeholder={t('foodForm.defaultPortion')}
                  className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1.5">{t('foodForm.portionGrams')}</label>
                <input
                  type="number"
                  min={1}
                  value={portionGrams}
                  onChange={(e) => setPortionGrams(Number(e.target.value) || 0)}
                  className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm font-bold tabular-nums focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {[
                { label: t('foodForm.kcalLabel'), value: kcal100, set: setKcal100, step: 1 },
                { label: t('foodForm.proteinLabel'), value: protein100, set: setProtein100, step: 0.1 },
                { label: t('foodForm.carbLabel'), value: carb100, set: setCarb100, step: 0.1 },
                { label: t('foodForm.fatLabel'), value: fat100, set: setFat100, step: 0.1 },
                { label: t('foodForm.fiberLabel'), value: fiber100, set: setFiber100, step: 0.1 },
                { label: t('foodForm.sodiumLabel'), value: sodium100, set: setSodium100, step: 1 },
              ].map((field) => (
                <div key={field.label}>
                  <label className="block text-[11.5px] font-bold text-on-surface-variant mb-1.5">{field.label}</label>
                  <input
                    type="number"
                    min={0}
                    step={field.step}
                    value={field.value}
                    onChange={(e) => field.set(Number(e.target.value) || 0)}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-sm font-bold tabular-nums focus:outline-none focus:border-primary"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column (5 cols) */}
        <div className="xl:col-span-5 space-y-5">
          {/* Image Preview & Upload */}
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-extrabold text-on-surface">{t('foodForm.imageTitle')}</h2>
              <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-primary-fixed text-primary dark:text-primary-fixed-dim text-xs font-bold hover:opacity-90">
                {t('foodForm.uploadImage')}
                <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
              </label>
            </div>
            <div className="relative rounded-xl overflow-hidden border border-outline-variant/35 h-44 bg-surface-container-low">
              <SafeImage
                src={imagePreview}
                alt={name || t('foodForm.imageTitle')}
                fallbackSrc={KALLO_ASSETS.foodPlaceholder}
                fallbackImgClassName="w-full h-full object-contain p-4 bg-surface-container-low"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Live Calculated Per-Portion Card */}
          <div className="rounded-2xl bg-gradient-to-br from-primary-fixed/60 to-surface-container-lowest border border-primary/25 p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary dark:text-primary-fixed-dim">
                  {t('foodForm.portionPreviewTitle', { grams: portionGrams })}
                </p>
                <p className="text-3xl font-extrabold text-on-surface mt-1 tabular-nums">
                  {portionCalc.kcal} <span className="text-sm font-bold text-on-surface-variant">kcal</span>
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-primary text-white text-xs font-extrabold tabular-nums">
                {portionCalc.tdeePct}% TDEE
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden flex">
              <div style={{ width: `${portionCalc.pPct}%` }} className="bg-sky-500" title="Protein" />
              <div style={{ width: `${portionCalc.cPct}%` }} className="bg-amber-500" title="Carb" />
              <div style={{ width: `${portionCalc.fPct}%` }} className="bg-rose-500" title="Fat" />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-surface-container-lowest/90 p-2.5 border border-sky-200/70 dark:border-sky-500/30">
                <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300">Protein ({portionCalc.pPct}%)</p>
                <p className="text-sm font-extrabold text-on-surface tabular-nums mt-0.5">{portionCalc.protein}g</p>
              </div>
              <div className="rounded-xl bg-surface-container-lowest/90 p-2.5 border border-amber-200/70 dark:border-amber-500/30">
                <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">Carb ({portionCalc.cPct}%)</p>
                <p className="text-sm font-extrabold text-on-surface tabular-nums mt-0.5">{portionCalc.carb}g</p>
              </div>
              <div className="rounded-xl bg-surface-container-lowest/90 p-2.5 border border-rose-200/70 dark:border-rose-500/30">
                <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">Fat ({portionCalc.fPct}%)</p>
                <p className="text-sm font-extrabold text-on-surface tabular-nums mt-0.5">{portionCalc.fat}g</p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-on-surface-variant pt-1 border-t border-primary/15">
              <span>
                {t('foodForm.fiberShort')} <strong className="text-on-surface tabular-nums">{portionCalc.fiber}g</strong>
              </span>
              <span>
                {t('foodForm.sodiumShort')} <strong className="text-on-surface tabular-nums">{portionCalc.sodium}mg</strong>
              </span>
            </div>
          </div>

          {/* Allergen Chips */}
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 space-y-3">
            <h2 className="text-[15px] font-extrabold text-on-surface">{t('foodForm.allergensTitle')}</h2>
            <div className="flex flex-wrap gap-2">
              {ALLERGEN_OPTIONS.map((tag) => {
                const active = allergens.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleAllergen(tag)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                      active
                        ? 'bg-error-container text-on-error-container border-error/40'
                        : 'bg-surface-container-low text-on-surface-variant border-outline-variant/50'
                    }`}
                  >
                    {translateDomainLabel(tag, lang)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Searchable Ingredients List */}
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 space-y-3">
            <h2 className="text-[15px] font-extrabold text-on-surface">{t('foodForm.ingredientsTitle')}</h2>
            <div className="relative">
              <Search className="w-[17px] h-[17px] text-outline absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={ingSearch}
                onChange={(e) => setIngSearch(e.target.value)}
                placeholder={t('foodForm.ingredientsSearch')}
                className="w-full h-9.5 pl-9 pr-3 rounded-xl border border-outline-variant text-xs focus:outline-none focus:border-primary"
              />
            </div>

            {ingSearch.trim() && matchingIngredients.length > 0 && (
              <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low divide-y divide-outline-variant/25 max-h-36 overflow-y-auto">
                {matchingIngredients.slice(0, 4).map((ing) => (
                  <button
                    key={ing.id}
                    type="button"
                    onClick={() => {
                      setIngredients((prev) => [
                        ...prev,
                        {
                          ingredientId: ing.id,
                          name: ing.name,
                          grams: 100,
                          kcalPer100g: ing.kcal,
                          proteinPer100g: ing.protein,
                          carbPer100g: ing.carb,
                          fatPer100g: ing.fat,
                        },
                      ]);
                      setIngSearch('');
                    }}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-primary-fixed/40 flex items-center justify-between"
                  >
                    <span className="font-bold text-on-surface">{ing.name}</span>
                    <span className="text-primary dark:text-primary-fixed-dim font-bold">{t('foodForm.addIngredientBtn')}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-2">
              {ingredients.map((line) => (
                <div
                  key={line.ingredientId}
                  className="flex items-center justify-between gap-2 rounded-xl bg-surface-container-low px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-on-surface truncate">{line.name}</p>
                    <p className="text-[11px] text-on-surface-variant tabular-nums">
                      {Math.round((line.kcalPer100g * line.grams) / 100)} kcal
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      value={line.grams}
                      onChange={(e) => {
                        const g = Number(e.target.value) || 0;
                        setIngredients((prev) =>
                          prev.map((item) =>
                            item.ingredientId === line.ingredientId ? { ...item, grams: g } : item
                          )
                        );
                      }}
                      className="w-16 h-8 px-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-right font-bold tabular-nums"
                    />
                    <span className="text-on-surface-variant font-semibold">g</span>
                    <button
                      type="button"
                      onClick={() =>
                        setIngredients((prev) => prev.filter((item) => item.ingredientId !== line.ingredientId))
                      }
                      aria-label={`${t('common.delete')} ${line.name}`}
                      className="p-1 text-outline hover:text-error dark:hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="fixed bottom-0 right-0 left-0 lg:left-[260px] z-20 bg-surface-container-lowest/95 backdrop-blur-md border-t border-outline-variant/40 px-6 py-3.5 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 h-10 rounded-xl border border-outline-variant text-xs font-bold text-on-surface-variant hover:bg-surface-container-low"
        >
          {t('common.cancel')}
        </button>
        <button
          type="button"
          onClick={() => handleAttemptSave(true)}
          className="px-4 h-10 rounded-xl bg-secondary-container text-on-secondary-container text-xs font-bold hover:opacity-90"
        >
          {t('foodForm.saveDraft')}
        </button>
        <button
          type="button"
          onClick={() => handleAttemptSave(false)}
          className="px-5 h-10 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm shadow-primary/20 hover:opacity-95"
        >
          {t('foodForm.saveFood')}
        </button>
      </div>
    </div>
  );
};
