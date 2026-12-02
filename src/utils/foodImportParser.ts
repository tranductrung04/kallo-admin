import * as XLSX from 'xlsx';
import { FoodItem, ImportFoodRow } from '../types/kallo';
import { Locale } from './i18n';

const HEADER_ALIASES: Record<string, keyof ParsedRawRow> = {
  // Name
  tenmonan: 'name',
  tenmon: 'name',
  monan: 'name',
  name: 'name',
  foodname: 'name',
  dishname: 'name',
  ten: 'name',
  // Category
  danhmuc: 'category',
  nhom: 'category',
  nhommon: 'category',
  nhommonan: 'category',
  category: 'category',
  // Barcode
  mavach: 'barcode',
  mavachean13: 'barcode',
  ean: 'barcode',
  ean13: 'barcode',
  barcode: 'barcode',
  // Portion label
  tenkhauphan: 'portionLabel',
  khauphan: 'portionLabel',
  donvikhauphan: 'portionLabel',
  portion: 'portionLabel',
  portionlabel: 'portionLabel',
  portionunit: 'portionLabel',
  serving: 'portionLabel',
  servinglabel: 'portionLabel',
  // Portion grams
  khoiluongg: 'portionGrams',
  khoiluong: 'portionGrams',
  khoiluong1khauphan: 'portionGrams',
  gram: 'portionGrams',
  grams: 'portionGrams',
  portiongrams: 'portionGrams',
  weightg: 'portionGrams',
  weight: 'portionGrams',
  servingg: 'portionGrams',
  // Kcal
  calokcal: 'kcal',
  calo: 'kcal',
  nangluong: 'kcal',
  nangluongkcal: 'kcal',
  kcal: 'kcal',
  calories: 'kcal',
  calorie: 'kcal',
  calorieskcal: 'kcal',
  caloriekcal: 'kcal',
  energy: 'kcal',
  energykcal: 'kcal',
  // Protein
  proteing: 'protein',
  protein: 'protein',
  chatdam: 'protein',
  dam: 'protein',
  // Carb
  carbg: 'carb',
  carbsg: 'carb',
  carb: 'carb',
  tinhbot: 'carb',
  carbs: 'carb',
  carbohydrate: 'carb',
  carbohydrates: 'carb',
  carbohydrateg: 'carb',
  // Fat
  fatg: 'fat',
  fat: 'fat',
  chatbeo: 'fat',
  beo: 'fat',
  // Price
  gia: 'price',
  giaban: 'price',
  giavnd: 'price',
  price: 'price',
  pricevnd: 'price',
};

interface ParsedRawRow {
  name: string;
  category: string;
  barcode: string;
  price?: number;
  portionLabel: string;
  portionGrams: number;
  kcal: number;
  protein: number;
  carb: number;
  fat: number;
}

export interface ParseImportResult {
  rows: ImportFoodRow[];
  recognizedColumns: number;
}

function normalizeHeaderKey(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function normalizeText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

function parseLocaleNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  const str = String(value ?? '').trim();
  if (!str) return fallback;
  // Support both "16,4" and "16.4"
  const normalized = str.replace(/\s+/g, '').replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateImportRows(
  rawRows: ImportFoodRow[],
  existingFoods: FoodItem[],
  lang: Locale = 'vi'
): ImportFoodRow[] {
  const seenBarcodes = new Map<string, number>();
  const seenNames = new Map<string, number>();
  const isEn = lang === 'en';

  return rawRows.map((row) => {
    const errors: string[] = [];
    const trimmedName = row.name.trim();
    const trimmedBarcode = row.barcode.trim();

    if (!trimmedName) {
      errors.push(isEn ? 'Missing required dish name' : 'Thiếu tên món ăn bắt buộc');
    }
    if (!Number.isFinite(row.portionGrams) || row.portionGrams <= 0) {
      errors.push(isEn ? 'Portion weight must be greater than 0g' : 'Khối lượng khẩu phần phải lớn hơn 0g');
    }
    if (!Number.isFinite(row.kcal) || row.kcal < 0) {
      errors.push(
        isEn
          ? `Invalid calories (${Number.isFinite(row.kcal) ? row.kcal : 'invalid'} kcal)`
          : `Calo (${Number.isFinite(row.kcal) ? row.kcal : 'không hợp lệ'} kcal) không hợp lệ`
      );
    }
    if (
      !Number.isFinite(row.protein) ||
      row.protein < 0 ||
      !Number.isFinite(row.carb) ||
      row.carb < 0 ||
      !Number.isFinite(row.fat) ||
      row.fat < 0
    ) {
      errors.push(isEn ? 'Protein / Carb / Fat must be >= 0' : 'Chỉ số Protein / Carb / Fat phải >= 0');
    } else if (row.portionGrams > 0 && row.protein + row.carb + row.fat > row.portionGrams) {
      const macroSum = Number((row.protein + row.carb + row.fat).toFixed(1));
      errors.push(
        isEn
          ? `Total macros (${macroSum}g) exceed portion weight (${row.portionGrams}g)`
          : `Tổng Macro (${macroSum}g) vượt quá khối lượng khẩu phần (${row.portionGrams}g)`
      );
    }

    if (errors.length > 0) {
      return {
        ...row,
        name: trimmedName,
        barcode: trimmedBarcode,
        portionGrams: Number.isFinite(row.portionGrams) ? row.portionGrams : 100,
        kcal: Number.isFinite(row.kcal) ? row.kcal : 0,
        protein: Number.isFinite(row.protein) ? row.protein : 0,
        carb: Number.isFinite(row.carb) ? row.carb : 0,
        fat: Number.isFinite(row.fat) ? row.fat : 0,
        status: 'error',
        issueMessage: errors.join(' & '),
      };
    }

    const normName = normalizeText(trimmedName);
    const matchedExisting = existingFoods.find(
      (f) =>
        (trimmedBarcode && f.barcode && f.barcode.trim() === trimmedBarcode) ||
        normalizeText(f.name) === normName ||
        (f.englishName && normalizeText(f.englishName) === normName)
    );

    if (matchedExisting) {
      return {
        ...row,
        name: trimmedName,
        barcode: trimmedBarcode,
        status: 'duplicate',
        duplicateMatchId: matchedExisting.id,
        duplicateMatchName: matchedExisting.name,
        issueMessage:
          trimmedBarcode && matchedExisting.barcode === trimmedBarcode
            ? isEn
              ? `Duplicate barcode ${trimmedBarcode} matches ${matchedExisting.id} (${matchedExisting.name})`
              : `Trùng mã vạch ${trimmedBarcode} với ${matchedExisting.id} (${matchedExisting.name})`
            : isEn
              ? `Dish name matches existing ${matchedExisting.id} (${matchedExisting.name})`
              : `Tên món trùng với ${matchedExisting.id} (${matchedExisting.name}) trong kho`,
      };
    }

    const dupRowBarcode = trimmedBarcode ? seenBarcodes.get(trimmedBarcode) : undefined;
    const dupRowName = seenNames.get(normName);
    if (dupRowBarcode || dupRowName) {
      const firstRow = dupRowBarcode ?? dupRowName;
      const padded = String(firstRow).padStart(2, '0');
      return {
        ...row,
        name: trimmedName,
        barcode: trimmedBarcode,
        status: 'duplicate',
        issueMessage: isEn
          ? `Duplicate entry of row #${padded} in the same uploaded file`
          : `Trùng dữ liệu với dòng #${padded} trong cùng tệp tải lên`,
      };
    }

    if (trimmedBarcode) seenBarcodes.set(trimmedBarcode, row.rowNum);
    seenNames.set(normName, row.rowNum);

    return {
      ...row,
      name: trimmedName,
      barcode: trimmedBarcode,
      status: 'valid',
      issueMessage: undefined,
      duplicateMatchId: undefined,
      duplicateMatchName: undefined,
    };
  });
}

export function parseFoodJsonText(
  jsonText: string,
  existingFoods: FoodItem[],
  lang: Locale = 'vi'
): ParseImportResult {
  const isEn = lang === 'en';
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error(isEn ? 'Invalid JSON file format.' : 'Tệp JSON không đúng cú pháp hợp lệ.');
  }

  const rawItems: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object'
      ? ((parsed as Record<string, unknown>).items as unknown[]) ||
        ((parsed as Record<string, unknown>).foods as unknown[]) ||
        ((parsed as Record<string, unknown>).data as unknown[]) ||
        []
      : [];

  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new Error(
      isEn
        ? 'JSON must be an array of food objects (or { items: [...] }).'
        : 'Tệp JSON phải là mảng món ăn hoặc đối tượng chứa mảng "items" / "foods".'
    );
  }

  const mappedRows: ImportFoodRow[] = [];
  rawItems.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const obj = entry as Record<string, unknown>;
    const extracted: Partial<Record<keyof ParsedRawRow, unknown>> = {};

    for (const [key, val] of Object.entries(obj)) {
      const normalized = normalizeHeaderKey(key);
      const mapped = HEADER_ALIASES[normalized];
      if (mapped) {
        extracted[mapped] = val;
      }
    }

    const portionGrams = parseLocaleNumber(extracted.portionGrams ?? obj.portionGrams ?? obj.grams, 100);
    const portionLabelRaw = String(extracted.portionLabel ?? obj.portionLabel ?? '').trim();
    const defaultPortionLabel = isEn
      ? Number.isFinite(portionGrams) && portionGrams > 0
        ? `1 serving (${portionGrams}g)`
        : '1 serving (100g)'
      : Number.isFinite(portionGrams) && portionGrams > 0
        ? `1 phần (${portionGrams}g)`
        : '1 phần (100g)';

    const rawPrice = extracted.price ?? obj.price;
    const priceVal =
      rawPrice !== undefined && rawPrice !== null && String(rawPrice).trim() !== ''
        ? parseLocaleNumber(rawPrice, Number.NaN)
        : undefined;

    mappedRows.push({
      rowNum: idx + 1,
      name: String(extracted.name ?? obj.name ?? '').trim(),
      category: String(extracted.category ?? obj.category ?? '').trim() || 'Món chính / Cơm',
      barcode: String(extracted.barcode ?? obj.barcode ?? '').trim(),
      price: priceVal !== undefined && Number.isFinite(priceVal) && priceVal >= 0 ? Math.round(priceVal) : undefined,
      portionLabel: portionLabelRaw || defaultPortionLabel,
      portionGrams,
      kcal: parseLocaleNumber(extracted.kcal ?? obj.kcal ?? obj.kcalPer100g, 0),
      protein: parseLocaleNumber(extracted.protein ?? obj.protein ?? obj.proteinPer100g, 0),
      carb: parseLocaleNumber(extracted.carb ?? obj.carb ?? obj.carbPer100g, 0),
      fat: parseLocaleNumber(extracted.fat ?? obj.fat ?? obj.fatPer100g, 0),
      status: 'valid',
    });
  });

  if (mappedRows.length === 0) {
    throw new Error(isEn ? 'All items in the JSON file are empty.' : 'Không có phần tử món ăn hợp lệ trong JSON.');
  }

  return {
    rows: validateImportRows(mappedRows, existingFoods, lang),
    recognizedColumns: 9,
  };
}

export async function parseFoodSpreadsheetFile(
  file: File,
  existingFoods: FoodItem[],
  lang: Locale = 'vi'
): Promise<ParseImportResult> {
  const isEn = lang === 'en';
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.json')) {
    const buffer = await file.arrayBuffer();
    const text = new TextDecoder('utf-8').decode(buffer);
    return parseFoodJsonText(text, existingFoods, lang);
  }

  let workbook: XLSX.WorkBook;

  if (lowerName.endsWith('.csv')) {
    const buffer = await file.arrayBuffer();
    const text = new TextDecoder('utf-8').decode(buffer).replace(/^\uFEFF/, '');
    workbook = XLSX.read(text, { type: 'string' });
  } else {
    const buffer = await file.arrayBuffer();
    workbook = XLSX.read(new Uint8Array(buffer), { type: 'array' });
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error(isEn ? 'The uploaded file contains no data sheets.' : 'Tệp tải lên không có sheet dữ liệu nào.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  if (rawObjects.length === 0) {
    throw new Error(isEn ? 'No data rows were found in the file.' : 'Không tìm thấy dòng dữ liệu nào trong tệp.');
  }

  // Build column mapping from first row keys
  const sourceKeys = Object.keys(rawObjects[0]);
  const keyToField = new Map<string, keyof ParsedRawRow>();
  for (const key of sourceKeys) {
    const normalized = normalizeHeaderKey(key);
    const mapped = HEADER_ALIASES[normalized];
    if (mapped) {
      keyToField.set(key, mapped);
    }
  }

  if (keyToField.size === 0 || !Array.from(keyToField.values()).includes('name')) {
    throw new Error(
      isEn
        ? 'Could not recognize the "Dish Name" column. Please download the Excel/CSV template for the expected headers.'
        : 'Không nhận diện được cột "Tên món ăn". Vui lòng tải file mẫu Excel/CSV để dùng đúng tiêu đề cột.'
    );
  }

  const mappedRows: ImportFoodRow[] = [];
  rawObjects.forEach((obj, idx) => {
    const extracted: Partial<Record<keyof ParsedRawRow, unknown>> = {};
    let hasAnyValue = false;

    for (const [sourceKey, field] of keyToField.entries()) {
      const val = obj[sourceKey];
      if (String(val ?? '').trim() !== '') {
        hasAnyValue = true;
      }
      extracted[field] = val;
    }

    if (!hasAnyValue) return;

    const portionGrams = parseLocaleNumber(extracted.portionGrams, 100);
    const portionLabelRaw = String(extracted.portionLabel ?? '').trim();
    const defaultPortionLabel = isEn
      ? Number.isFinite(portionGrams) && portionGrams > 0
        ? `1 serving (${portionGrams}g)`
        : '1 serving (100g)'
      : Number.isFinite(portionGrams) && portionGrams > 0
        ? `1 phần (${portionGrams}g)`
        : '1 phần (100g)';

    const rawPrice = extracted.price;
    const priceVal =
      rawPrice !== undefined && rawPrice !== null && String(rawPrice).trim() !== ''
        ? parseLocaleNumber(rawPrice, Number.NaN)
        : undefined;

    mappedRows.push({
      rowNum: idx + 2, // 1-indexed spreadsheet row (row 1 = header)
      name: String(extracted.name ?? '').trim(),
      category: String(extracted.category ?? '').trim() || 'Món chính / Cơm',
      barcode: String(extracted.barcode ?? '').trim(),
      price: priceVal !== undefined && Number.isFinite(priceVal) && priceVal >= 0 ? Math.round(priceVal) : undefined,
      portionLabel: portionLabelRaw || defaultPortionLabel,
      portionGrams,
      kcal: parseLocaleNumber(extracted.kcal, 0),
      protein: parseLocaleNumber(extracted.protein, 0),
      carb: parseLocaleNumber(extracted.carb, 0),
      fat: parseLocaleNumber(extracted.fat, 0),
      status: 'valid',
    });
  });

  if (mappedRows.length === 0) {
    throw new Error(isEn ? 'All rows in the uploaded file are empty.' : 'Các dòng trong tệp đều trống dữ liệu.');
  }

  return {
    rows: validateImportRows(mappedRows, existingFoods, lang),
    recognizedColumns: keyToField.size,
  };
}

const TEMPLATE_HEADERS_VI = [
  'Tên món ăn',
  'Danh mục',
  'Mã vạch',
  'Tên khẩu phần',
  'Khối lượng (g)',
  'Calo (kcal)',
  'Protein (g)',
  'Carb (g)',
  'Fat (g)',
];

const TEMPLATE_HEADERS_EN = [
  'Dish Name',
  'Category',
  'Barcode',
  'Portion Label',
  'Weight (g)',
  'Calories (kcal)',
  'Protein (g)',
  'Carb (g)',
  'Fat (g)',
];

const TEMPLATE_SAMPLE_ROWS_VI = [
  ['Cơm gạo lứt ức gà áp chảo', 'Eat Clean / Healthy', '8936012492011', '1 hộp (320g)', 320, 415, 34.5, 48.0, 9.2],
  ['Súp bí đỏ kem tươi', 'Món canh', '8936012492028', '1 chén (250g)', 250, 175, 4.2, 21.5, 7.8],
  ['Sinh tố bơ chuối yến mạch', 'Ăn nhẹ', '8936012492035', '1 ly (300g)', 300, 310, 7.4, 38.0, 14.2],
];

const TEMPLATE_SAMPLE_ROWS_EN = [
  ['Brown Rice & Seared Chicken Breast', 'Eat Clean / Healthy', '8936012492011', '1 bento (320g)', 320, 415, 34.5, 48.0, 9.2],
  ['Creamy Pumpkin Soup', 'Soup', '8936012492028', '1 bowl (250g)', 250, 175, 4.2, 21.5, 7.8],
  ['Avocado Banana Oat Smoothie', 'Snack', '8936012492035', '1 cup (300g)', 300, 310, 7.4, 38.0, 14.2],
];

export function downloadFoodImportTemplate(format: 'xlsx' | 'csv', lang: Locale = 'vi'): void {
  const isEn = lang === 'en';
  const headers = isEn ? TEMPLATE_HEADERS_EN : TEMPLATE_HEADERS_VI;
  const sampleRows = isEn ? TEMPLATE_SAMPLE_ROWS_EN : TEMPLATE_SAMPLE_ROWS_VI;

  if (format === 'xlsx') {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
    ws['!cols'] = [
      { wch: 32 },
      { wch: 20 },
      { wch: 16 },
      { wch: 18 },
      { wch: 15 },
      { wch: 15 },
      { wch: 13 },
      { wch: 12 },
      { wch: 12 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, isEn ? 'DishCatalog' : 'DanhSachMonAn');

    const guideRows = isEn
      ? [
          ['Column', 'Required', 'Format Notes'],
          ['Dish Name', 'Yes (*)', 'Primary display name shown in Kallo app'],
          ['Category', 'No', 'e.g. Broth & Noodles, Main / Rice, Eat Clean / Healthy, Snack'],
          ['Barcode', 'No', 'EAN-13 string if packaged retail product'],
          ['Portion Label', 'No', 'e.g. 1 bowl (350g), 1 bento (320g)'],
          ['Weight (g)', 'No (Default 100g)', 'Positive number (> 0), used for per-100g nutrition conversion'],
          ['Calories (kcal)', 'No (Default 0)', 'Number >= 0 per standard portion'],
          ['Protein (g)', 'No (Default 0)', 'Number >= 0 per standard portion'],
          ['Carb (g)', 'No (Default 0)', 'Number >= 0 per standard portion'],
          ['Fat (g)', 'No (Default 0)', 'Sum of P + C + F cannot exceed Weight (g)'],
        ]
      : [
          ['Cột', 'Bắt buộc', 'Ghi chú định dạng'],
          ['Tên món ăn', 'Có (*)', 'Tên tiếng Việt hiển thị trên app Kallo'],
          ['Danh mục', 'Không', 'VD: Món nước, Món chính / Cơm, Eat Clean / Healthy, Ăn nhẹ'],
          ['Mã vạch', 'Không', 'Mã EAN-13 (chuỗi số) nếu là sản phẩm đóng gói'],
          ['Tên khẩu phần', 'Không', 'VD: 1 tô (350g), 1 hộp (320g)'],
          ['Khối lượng (g)', 'Không (Mặc định 100g)', 'Số nguyên dương (> 0), dùng để quy đổi dinh dưỡng trên 100g'],
          ['Calo (kcal)', 'Không (Mặc định 0)', 'Số >= 0 tính cho 1 khẩu phần'],
          ['Protein (g)', 'Không (Mặc định 0)', 'Số >= 0 tính cho 1 khẩu phần'],
          ['Carb (g)', 'Không (Mặc định 0)', 'Số >= 0 tính cho 1 khẩu phần'],
          ['Fat (g)', 'Không (Mặc định 0)', 'Tổng P + C + F không vượt quá Khối lượng (g)'],
        ];

    const guideWs = XLSX.utils.aoa_to_sheet(guideRows);
    guideWs['!cols'] = [{ wch: 18 }, { wch: 22 }, { wch: 56 }];
    XLSX.utils.book_append_sheet(wb, guideWs, isEn ? 'Guide' : 'HuongDan');

    XLSX.writeFile(wb, isEn ? 'kallo_food_import_template.xlsx' : 'kallo_mau_import_mon_an.xlsx');
    return;
  }

  const csvLines = [headers, ...sampleRows].map((row) =>
    row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
  );
  const blob = new Blob(['\ufeff' + csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = isEn ? 'kallo_food_import_template.csv' : 'kallo_mau_import_mon_an.csv';
  a.click();
  URL.revokeObjectURL(url);
}
