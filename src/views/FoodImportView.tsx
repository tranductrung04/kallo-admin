import React, { useMemo, useRef, useState } from 'react';
import { FoodItem, ImportFoodRow } from '../types/kallo';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { TablePagination } from '../components/TablePagination';
import {
  downloadFoodImportTemplate,
  formatFileSize,
  parseFoodSpreadsheetFile,
  validateImportRows,
} from '../utils/foodImportParser';
import { useI18n } from '../contexts/LanguageContext';
import { translateDomainLabel } from '../utils/i18n';

interface FoodImportViewProps {
  existingFoods: FoodItem[];
  rows: ImportFoodRow[];
  onUpdateRows: (rows: ImportFoodRow[]) => void;
  onImportValid: (newFoods: FoodItem[]) => void;
  onBack: () => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

export const FoodImportView: React.FC<FoodImportViewProps> = ({
  existingFoods,
  rows,
  onUpdateRows,
  onImportValid,
  onBack,
  onNotify,
}) => {
  const { lang, numberLocale, t } = useI18n();
  const [step, setStep] = useState<'upload' | 'review'>('upload');

  const columnSpecs = useMemo(
    () =>
      lang === 'en'
        ? [
            { col: 'Dish Name', required: true, format: 'Text (Dish name)', example: 'Brown Rice & Grilled Chicken' },
            { col: 'Category', required: false, format: 'Food category', example: 'Eat Clean / Healthy' },
            { col: 'Barcode', required: false, format: 'EAN-13 string', example: '8936012492011' },
            { col: 'Portion Name', required: false, format: 'Portion description', example: '1 box (320g)' },
            { col: 'Weight (g)', required: false, format: 'Positive number (default 100)', example: '320' },
            { col: 'Calories (kcal)', required: false, format: 'Number >= 0 per portion', example: '415' },
            { col: 'Protein (g)', required: false, format: 'Number >= 0 per portion', example: '34.5' },
            { col: 'Carb (g)', required: false, format: 'Number >= 0 per portion', example: '48.0' },
            { col: 'Fat (g)', required: false, format: 'Number >= 0 per portion', example: '9.2' },
          ]
        : [
            { col: 'Tên món ăn', required: true, format: 'Văn bản (Tiếng Việt)', example: 'Cơm gạo lứt ức gà áp chảo' },
            { col: 'Danh mục', required: false, format: 'Nhóm món ăn', example: 'Eat Clean / Healthy' },
            { col: 'Mã vạch', required: false, format: 'Chuỗi EAN-13', example: '8936012492011' },
            { col: 'Tên khẩu phần', required: false, format: 'Mô tả khẩu phần', example: '1 hộp (320g)' },
            { col: 'Khối lượng (g)', required: false, format: 'Số dương (mặc định 100)', example: '320' },
            { col: 'Calo (kcal)', required: false, format: 'Số >= 0 theo khẩu phần', example: '415' },
            { col: 'Protein (g)', required: false, format: 'Số >= 0 theo khẩu phần', example: '34.5' },
            { col: 'Carb (g)', required: false, format: 'Số >= 0 theo khẩu phần', example: '48.0' },
            { col: 'Fat (g)', required: false, format: 'Số >= 0 theo khẩu phần', example: '9.2' },
          ],
    [lang]
  );
  const [fileMeta, setFileMeta] = useState<{ name: string; size: string; isSample?: boolean } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [filterTab, setFilterTab] = useState<'all' | 'error' | 'duplicate' | 'valid'>('all');
  const [editingRow, setEditingRow] = useState<ImportFoodRow | null>(null);
  const [allowDuplicateOverride, setAllowDuplicateOverride] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const validCount = useMemo(() => rows.filter((r) => r.status === 'valid').length, [rows]);
  const errorCount = useMemo(() => rows.filter((r) => r.status === 'error').length, [rows]);
  const duplicateCount = useMemo(() => rows.filter((r) => r.status === 'duplicate').length, [rows]);

  const filtered = useMemo(() => {
    if (filterTab === 'all') return rows;
    return rows.filter((r) => r.status === filterTab);
  }, [rows, filterTab]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const processSelectedFile = async (file: File) => {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls') && !lower.endsWith('.csv') && !lower.endsWith('.json')) {
      const msg = t('foodImport.invalidType');
      setUploadError(msg);
      onNotify('error', t('foodImport.invalidFileTitle'), msg);
      return;
    }

    setUploadError(null);
    setIsParsing(true);
    try {
      const result = await parseFoodSpreadsheetFile(file, existingFoods, lang);
      onUpdateRows(result.rows);
      setFileMeta({ name: file.name, size: formatFileSize(file.size) });
      setFilterTab('all');
      setPage(1);
      setStep('review');

      const vCount = result.rows.filter((r) => r.status === 'valid').length;
      const issueCount = result.rows.length - vCount;
      onNotify(
        issueCount > 0 ? 'warning' : 'success',
        t('foodImport.parsedTitle', { count: result.rows.length, name: file.name }),
        issueCount > 0
          ? t('foodImport.parsedWithIssues', { valid: vCount, issues: issueCount })
          : t('foodImport.parsedValidOnly', { valid: vCount })
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('foodImport.parseFailDefault');
      setUploadError(msg);
      onNotify('error', t('foodImport.parseFailTitle'), msg);
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  };


  const openEditRowModal = (row: ImportFoodRow) => {
    setEditingRow({ ...row });
    setAllowDuplicateOverride(false);
  };

  const handleSaveFixedRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    const trimmedName = editingRow.name.trim();
    const macroSum = editingRow.protein + editingRow.carb + editingRow.fat;
    if (
      !trimmedName ||
      editingRow.portionGrams <= 0 ||
      editingRow.kcal < 0 ||
      editingRow.protein < 0 ||
      editingRow.carb < 0 ||
      editingRow.fat < 0 ||
      macroSum > editingRow.portionGrams
    ) {
      onNotify('error', t('foodImport.invalidEditTitle'), t('foodImport.invalidEditDesc'));
      return;
    }

    const updatedList = rows.map((r) =>
      r.rowNum === editingRow.rowNum
        ? {
            ...editingRow,
            name: trimmedName,
            barcode: editingRow.barcode.trim(),
            category: editingRow.category.trim() || 'Món chính / Cơm',
          }
        : r
    );

    if (allowDuplicateOverride) {
      onUpdateRows(
        updatedList.map((r) =>
          r.rowNum === editingRow.rowNum
            ? {
                ...r,
                status: 'valid',
                issueMessage: undefined,
                duplicateMatchId: undefined,
                duplicateMatchName: undefined,
              }
            : r
        )
      );
      setEditingRow(null);
      onNotify('success', t('foodImport.approvedRowTitle', { row: editingRow.rowNum }), t('foodImport.rowNowValid'));
      return;
    }

    const revalidated = validateImportRows(updatedList, existingFoods, lang);
    const savedRow = revalidated.find((r) => r.rowNum === editingRow.rowNum);
    onUpdateRows(revalidated);
    setEditingRow(null);

    if (savedRow?.status === 'valid') {
      onNotify('success', t('foodImport.fixedRowTitle', { row: editingRow.rowNum }), t('foodImport.rowNowValid'));
    } else if (savedRow?.status === 'duplicate') {
      onNotify('warning', t('foodImport.rowStillDup', { row: editingRow.rowNum }), savedRow.issueMessage);
    }
  };

  const handleRemoveRow = (rowNum: number) => {
    const nextRows = rows.filter((r) => r.rowNum !== rowNum);
    onUpdateRows(validateImportRows(nextRows, existingFoods, lang));
    onNotify('info', t('foodImport.removedRowToast', { row: String(rowNum).padStart(2, '0') }));
  };

  const handleExportIssuesCsv = (type: 'error' | 'duplicate') => {
    const subset = rows.filter((r) => r.status === type);
    const csvRows = [
      lang === 'en'
        ? ['Row', 'Dish Name', 'Barcode', 'Calories', 'Error / Warning']
        : ['Dòng', 'Tên món', 'Barcode', 'Calo', 'Lỗi / Cảnh báo'],
      ...subset.map((r) => [
        String(r.rowNum),
        r.name || t('foodImport.missingNameTag'),
        r.barcode,
        String(r.kcal),
        r.issueMessage || '',
      ]),
    ];
    const blob = new Blob(['\ufeff' + csvRows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kallo_import_${type}_rows.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(
      'info',
      t('foodImport.exportedIssues', {
        kind: type === 'error' ? t('foodImport.kindError') : t('foodImport.kindDup'),
      })
    );
  };

  const handleExecuteImport = () => {
    const validRows = rows.filter((r) => r.status === 'valid');
    if (validRows.length === 0) return;

    const baseSeed = Date.now().toString().slice(-4);
    const newFoods: FoodItem[] = validRows.map((r, idx) => ({
      id: `#FOD-${baseSeed}${String(idx + 1).padStart(2, '0')}`,
      name: r.name,
      category: r.category,
      source: r.barcode ? 'barcode' : 'system',
      barcode: r.barcode || undefined,
      price: r.price,
      image: '',
      portionLabel: r.portionLabel,
      portionGrams: r.portionGrams,
      kcalPer100g: Math.round((r.kcal / Math.max(1, r.portionGrams)) * 100),
      proteinPer100g: Number(((r.protein / Math.max(1, r.portionGrams)) * 100).toFixed(1)),
      carbPer100g: Number(((r.carb / Math.max(1, r.portionGrams)) * 100).toFixed(1)),
      fatPer100g: Number(((r.fat / Math.max(1, r.portionGrams)) * 100).toFixed(1)),
      fiberPer100g: 1.2,
      sodiumPer100g: 210,
      meals: ['Trưa', 'Tối'],
      allergens: [],
      ingredients: [],
      hidden: false,
      updatedAt: new Date().toLocaleDateString(numberLocale),
    }));

    onImportValid(newFoods);
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header & Stepper */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary dark:text-primary-fixed-dim hover:underline mb-1"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('foodImport.back')}
          </button>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h1 className="text-2xl font-extrabold text-on-surface tracking-tight">
              {step === 'upload' ? t('foodImport.titleUpload') : t('foodImport.titleReview')}
            </h1>
            {step === 'review' && fileMeta && (
              <span className="text-xs font-mono text-on-surface-variant">
                {fileMeta.name} · {fileMeta.size}
              </span>
            )}
          </div>
        </div>

        {/* 3-Step Stepper */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full whitespace-nowrap ${
              step === 'upload'
                ? 'bg-primary text-white'
                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
            }`}
          >
            {step === 'review' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            {t('foodImport.step1')}
          </span>
          <span className={`w-4 h-0.5 shrink-0 ${step === 'review' ? 'bg-primary/60' : 'bg-outline-variant'}`} />
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full whitespace-nowrap ${
              step === 'review' ? 'bg-primary text-white' : 'bg-surface-container text-on-surface-variant'
            }`}
          >
            {t('foodImport.step2')}
          </span>
          <span className="w-4 h-0.5 bg-outline-variant shrink-0" />
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full whitespace-nowrap bg-surface-container text-on-surface-variant">
            {t('foodImport.step3')}
          </span>
        </div>
      </div>

      {/* STEP 1: Upload File */}
      {step === 'upload' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-6 sm:p-8 space-y-6">
            {/* Drag & Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDragging(false);
              }}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center cursor-pointer transition-all ${
                isDragging
                  ? 'border-primary bg-primary-fixed/35'
                  : 'border-outline-variant/70 bg-surface-container-low/60 hover:border-primary/70 hover:bg-surface-container-low'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.json"
                onChange={handleFileInputChange}
                className="hidden"
                aria-label={t('foodImport.fileInputAria')}
              />

              <div className="w-14 h-14 mx-auto rounded-2xl bg-primary-fixed text-primary dark:text-primary-fixed-dim flex items-center justify-center mb-4">
                <UploadCloud className="w-7 h-7" />
              </div>

              <h2 className="text-base sm:text-lg font-extrabold text-on-surface">
                {isParsing ? t('foodImport.parsing') : t('foodImport.dropTitle')}
              </h2>
              <p className="text-xs sm:text-sm text-on-surface-variant mt-1.5 max-w-lg mx-auto">
                {t('foodImport.dropDescBefore')} <span className="font-mono font-bold text-on-surface">.xlsx</span>,{' '}
                <span className="font-mono font-bold text-on-surface">.xls</span>,{' '}
                <span className="font-mono font-bold text-on-surface">.csv</span> {t('foodImport.and')}{' '}
                <span className="font-mono font-bold text-on-surface">.json</span> {t('foodImport.dropDescAfter')}
              </p>
              <p className="text-[11px] text-on-surface-variant mt-1">{t('foodImport.jsonNote')}</p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={isParsing}
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="h-10 px-5 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95 inline-flex items-center gap-2 disabled:opacity-60"
                >
                  <FileUp className="w-4 h-4" />
                  {t('foodImport.chooseFile')}
                </button>
              </div>
            </div>

            {uploadError && (
              <div className="rounded-xl bg-error-container/70 border border-error/40 px-4 py-3 flex items-start gap-2.5 text-xs font-semibold text-on-error-container">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}

            {/* Template Downloads & Sample Data */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pt-2 border-t border-outline-variant/30">
              <div>
                <p className="text-xs font-extrabold text-on-surface">{t('foodImport.noTemplateTitle')}</p>
                <p className="text-xs text-on-surface-variant mt-0.5">{t('foodImport.noTemplateDesc')}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    downloadFoodImportTemplate('xlsx', lang);
                    onNotify('info', t('foodImport.dlXlsxToast'));
                  }}
                  className="h-9.5 px-3.5 rounded-xl border border-outline-variant/70 bg-surface-container-lowest hover:bg-surface-container text-xs font-bold text-on-surface inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  {t('foodImport.dlXlsx')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadFoodImportTemplate('csv', lang);
                    onNotify('info', t('foodImport.dlCsvToast'));
                  }}
                  className="h-9.5 px-3.5 rounded-xl border border-outline-variant/70 bg-surface-container-lowest hover:bg-surface-container text-xs font-bold text-on-surface inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-4 h-4 text-primary dark:text-primary-fixed-dim shrink-0" />
                  {t('foodImport.dlCsv')}
                </button>

              </div>
            </div>
          </div>

          {/* Column Specification Table */}
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant/30 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-on-surface">{t('foodImport.specTitle')}</h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {t('foodImport.specDescBefore')}{' '}
                  <span className="text-error dark:text-red-400 font-bold">*</span> {t('foodImport.specDescAfter')}
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                    <th className="py-2.5 px-4 w-14 text-center">{t('common.colIndex')}</th>
                    <th className="py-2.5 px-4">{t('foodImport.specColHeader')}</th>
                    <th className="py-2.5 px-4">{t('foodImport.specColReq')}</th>
                    <th className="py-2.5 px-4">{t('foodImport.specColFormat')}</th>
                    <th className="py-2.5 px-5">{t('foodImport.specColExample')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/25 text-xs">
                  {columnSpecs.map((spec, idx) => (
                    <tr key={spec.col} className="hover:bg-surface-container-low/40">
                      <td className="py-2.5 px-4 text-center font-bold text-xs text-outline tabular-nums whitespace-nowrap">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-on-surface">
                        {spec.col}
                        {spec.required && (
                          <>
                            {' '}
                            <span className="text-error dark:text-red-400">*</span>
                          </>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-on-surface-variant">
                        {spec.required ? (
                          <span className="font-bold text-error dark:text-red-400">{t('common.required')}</span>
                        ) : (
                          t('common.optional')
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-on-surface-variant">{spec.format}</td>
                      <td className="py-2.5 px-5 font-mono text-on-surface tabular-nums">{spec.example}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Review & Validate Parsed Rows */}
      {step === 'review' && (
        <>
          {/* 4 Summary Cards */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4">
              <p className="text-xs font-bold text-on-surface-variant">{t('foodImport.kpiTotal')}</p>
              <p className="text-2xl font-extrabold text-on-surface mt-1.5 tabular-nums">{rows.length}</p>
            </div>
            <div className="rounded-2xl bg-surface-container-lowest border border-emerald-200 dark:border-emerald-500/35 p-4">
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">{t('foodImport.kpiValid')}</p>
              <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-1.5 tabular-nums">
                {validCount}
              </p>
            </div>
            <div className="rounded-2xl bg-surface-container-lowest border border-amber-200 dark:border-amber-500/35 p-4">
              <p className="text-xs font-bold text-amber-800 dark:text-amber-300">{t('foodImport.kpiDup')}</p>
              <p className="text-2xl font-extrabold text-amber-700 dark:text-amber-300 mt-1.5 tabular-nums">
                {duplicateCount}
              </p>
            </div>
            <div className="rounded-2xl bg-surface-container-lowest border border-error/30 dark:border-red-500/35 p-4">
              <p className="text-xs font-bold text-error dark:text-red-400">{t('foodImport.kpiErr')}</p>
              <p className="text-2xl font-extrabold text-error dark:text-red-400 mt-1.5 tabular-nums">
                {errorCount}
              </p>
            </div>
          </div>

          {/* Filter Tabs & Data Table */}
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 overflow-hidden">
            <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/30">
              <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-surface-container border border-outline-variant/35 text-xs font-bold">
                {(
                  [
                    { id: 'all', label: t('foodImport.tabAll', { count: rows.length }) },
                    { id: 'error', label: t('foodImport.tabErr', { count: errorCount }) },
                    { id: 'duplicate', label: t('foodImport.tabDup', { count: duplicateCount }) },
                    { id: 'valid', label: t('foodImport.tabValid', { count: validCount }) },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setFilterTab(tab.id);
                      setPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg transition-all ${
                      filterTab === tab.id
                        ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setStep('upload');
                    setUploadError(null);
                  }}
                  className="text-primary dark:text-primary-fixed-dim hover:underline inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-[15px] h-[15px]" />
                  {t('foodImport.uploadOther')}
                </button>
                {errorCount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleExportIssuesCsv('error')}
                    className="text-error dark:text-red-400 hover:underline inline-flex items-center gap-1"
                  >
                    <Download className="w-[15px] h-[15px]" />
                    {t('foodImport.exportErrors')}
                  </button>
                )}
                {duplicateCount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleExportIssuesCsv('duplicate')}
                    className="text-amber-800 dark:text-amber-300 hover:underline inline-flex items-center gap-1"
                  >
                    <Download className="w-[15px] h-[15px]" />
                    {t('foodImport.exportDups')}
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                    <th className="py-3 px-4 w-14 text-center">{t('common.colIndex')}</th>
                    <th className="py-3 px-4">{t('foodImport.colRow')}</th>
                    <th className="py-3 px-4">{t('foodImport.colFoodName')}</th>
                    <th className="py-3 px-4">{t('foodImport.colBarcode')}</th>
                    <th className="py-3 px-4">{t('foodImport.colEnergy')}</th>
                    <th className="py-3 px-4">Macro (P / C / F)</th>
                    <th className="py-3 px-4">{t('foodImport.colCheckResult')}</th>
                    <th className="py-3 px-5 text-right">{t('foodImport.colHandle')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/25 text-[13px]">
                  {pagedRows.map((row, idx) => (
                    <tr
                      key={row.rowNum}
                      className={
                        row.status === 'error'
                          ? 'bg-error-container/25'
                          : row.status === 'duplicate'
                            ? 'bg-amber-50/60 dark:bg-amber-500/10'
                            : 'hover:bg-surface-container-low/50'
                      }
                    >
                      <td className="py-3.5 px-4 text-center font-bold text-xs text-outline tabular-nums whitespace-nowrap">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-bold text-on-surface-variant tabular-nums">
                        #{String(row.rowNum).padStart(2, '0')}
                      </td>
                      <td className="py-3.5 px-4">
                        {row.name ? (
                          <p className="font-bold text-on-surface">{row.name}</p>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-error-container text-on-error-container font-mono text-xs font-bold">
                            {t('foodImport.missingNameTag')}
                          </span>
                        )}
                        <p className="text-xs text-on-surface-variant">
                          {translateDomainLabel(row.category, lang)} · {row.portionLabel}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-on-surface-variant">
                        {row.barcode || '—'}
                      </td>
                      <td className="py-3.5 px-4 font-bold tabular-nums">
                        <span className={row.kcal < 0 ? 'text-error dark:text-red-400' : 'text-on-surface'}>
                          {row.kcal} kcal
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold tabular-nums">
                        P {row.protein}g · C {row.carb}g · F {row.fat}g
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        {row.status === 'valid' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-xs font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t('foodImport.statusValid')}
                          </span>
                        )}
                        {row.status === 'error' && (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container text-xs font-bold">
                              {t('foodImport.statusError')}
                            </span>
                            <p className="text-[11.5px] text-error dark:text-red-400 font-medium">
                              {row.issueMessage}
                            </p>
                          </div>
                        )}
                        {row.status === 'duplicate' && (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 text-xs font-bold">
                              {t('foodImport.statusDuplicate')}
                            </span>
                            <p className="text-[11.5px] text-amber-900 dark:text-amber-200 font-medium">
                              {row.issueMessage}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {row.status !== 'valid' ? (
                            <button
                              type="button"
                              onClick={() => openEditRowModal(row)}
                              className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold hover:opacity-95 whitespace-nowrap"
                            >
                              {t('foodImport.fixRow')}
                            </button>
                          ) : (
                            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mr-1 whitespace-nowrap">
                              {t('foodImport.ready')}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.rowNum)}
                            aria-label={t('foodImport.removeRowAria', { row: row.rowNum })}
                            title={t('foodImport.removeRowTitle')}
                            className="p-1.5 rounded-lg text-outline hover:text-error dark:hover:text-red-400 hover:bg-surface-container transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {pagedRows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-sm text-on-surface-variant">
                        {t('foodImport.emptyRows')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <TablePagination
              totalItems={filtered.length}
              page={safePage}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[5, 10, 20, 50]}
              itemLabel={t('foodImport.itemLabel')}
            />
          </div>

          {/* Sticky Bottom Import Bar */}
          <div className="fixed bottom-0 right-0 left-0 lg:left-[260px] z-20 bg-surface-container-lowest/95 backdrop-blur-md border-t border-outline-variant/40 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-on-surface-variant">
              {t('foodImport.stickyHintBefore')} <strong className="text-on-surface">{t('foodImport.fixRow')}</strong>{' '}
              {t('foodImport.stickyHintAfter')}
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setStep('upload');
                  setUploadError(null);
                }}
                className="px-4 h-10 rounded-xl border border-outline-variant text-xs font-bold text-on-surface hover:bg-surface-container-low"
              >
                {t('foodImport.uploadOther')}
              </button>
              <button
                type="button"
                onClick={onBack}
                className="px-4 h-10 rounded-xl border border-outline-variant text-xs font-bold text-on-surface-variant hover:bg-surface-container-low"
              >
                {t('common.cancelAction')}
              </button>
              <button
                type="button"
                onClick={handleExecuteImport}
                disabled={validCount === 0}
                className="px-5 h-10 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95 disabled:opacity-50"
              >
                {t('foodImport.executeBtn', { count: validCount })}
              </button>
            </div>
          </div>
        </>
      )}

      {/* Inline Row Correction Modal */}
      {editingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 dark:bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest border border-outline-variant/45 shadow-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-on-surface">
                {t('foodImport.editModalTitle', { row: String(editingRow.rowNum).padStart(2, '0') })}
              </h3>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                aria-label={t('common.close')}
                className="p-1 rounded-lg text-on-surface-variant hover:bg-surface-container"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFixedRow} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1">
                  {t('foodImport.colFoodName')} <span className="text-error dark:text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editingRow.name}
                  onChange={(e) => setEditingRow({ ...editingRow, name: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-outline-variant text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('foodImport.fieldCategory')}</label>
                  <input
                    type="text"
                    value={editingRow.category}
                    onChange={(e) => setEditingRow({ ...editingRow, category: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('foodImport.fieldGrams')}</label>
                  <input
                    type="number"
                    min={1}
                    value={editingRow.portionGrams}
                    onChange={(e) => setEditingRow({ ...editingRow, portionGrams: Number(e.target.value) || 0 })}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('foodImport.fieldBarcode')}</label>
                  <input
                    type="text"
                    value={editingRow.barcode}
                    onChange={(e) => setEditingRow({ ...editingRow, barcode: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">{t('foodImport.fieldKcal')}</label>
                  <input
                    type="number"
                    min={0}
                    value={editingRow.kcal}
                    onChange={(e) => setEditingRow({ ...editingRow, kcal: Number(e.target.value) || 0 })}
                    className="w-full h-10 px-3 rounded-xl border border-outline-variant text-sm font-bold tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-on-surface-variant mb-1">Protein (g)</label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={editingRow.protein}
                    onChange={(e) => setEditingRow({ ...editingRow, protein: Number(e.target.value) || 0 })}
                    className="w-full h-9 px-2.5 rounded-xl border border-outline-variant text-xs font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-on-surface-variant mb-1">Carb (g)</label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={editingRow.carb}
                    onChange={(e) => setEditingRow({ ...editingRow, carb: Number(e.target.value) || 0 })}
                    className="w-full h-9 px-2.5 rounded-xl border border-outline-variant text-xs font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-on-surface-variant mb-1">Fat (g)</label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={editingRow.fat}
                    onChange={(e) => setEditingRow({ ...editingRow, fat: Number(e.target.value) || 0 })}
                    className="w-full h-9 px-2.5 rounded-xl border border-outline-variant text-xs font-bold tabular-nums"
                  />
                </div>
              </div>

              {editingRow.status === 'duplicate' && (
                <label className="flex items-center gap-2 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-300/60 dark:border-amber-500/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowDuplicateOverride}
                    onChange={(e) => setAllowDuplicateOverride(e.target.checked)}
                    className="rounded border-outline-variant"
                  />
                  <span>{t('foodImport.overrideDup')}</span>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="px-4 h-9 rounded-xl border border-outline-variant text-xs font-bold"
                >
                  {t('common.cancel')}
                </button>
                <button type="submit" className="px-4 h-9 rounded-xl bg-primary text-white text-xs font-bold">
                  {t('foodImport.confirmValid')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
