import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFoodJsonText, validateImportRows } from './foodImportParser';
import { FoodItem, ImportFoodRow } from '../types/kallo';

const SAMPLE_FOODS: FoodItem[] = [
  {
    id: '#FOD-1001',
    name: 'Phở bò tái chín Kallo',
    englishName: 'Beef Pho',
    category: 'Món nước',
    source: 'system',
    barcode: '8936012490001',
    image: '',
    portionLabel: '1 tô',
    portionGrams: 550,
    kcalPer100g: 87,
    proteinPer100g: 5.2,
    carbPer100g: 10.6,
    fatPer100g: 2.6,
    fiberPer100g: 0.4,
    sodiumPer100g: 310,
    meals: ['Sáng'],
    allergens: [],
    ingredients: [],
    hidden: false,
    updatedAt: '20/05/2025',
  },
];

test('parseFoodJsonText parses valid, duplicate, price, and error rows accurately', () => {
  const jsonText = JSON.stringify([
    {
      name: 'Cơm gà xé Hội An',
      category: 'Món chính / Cơm',
      price: 52000,
      portionLabel: '1 dĩa (380g)',
      portionGrams: 380,
      kcal: 540,
      protein: 28.5,
      carb: 68.0,
      fat: 14.2,
    },
    {
      name: 'Phở bò tái chín Kallo',
      portionGrams: 550,
      kcal: 478,
      protein: 28,
      carb: 58,
      fat: 14,
    },
    {
      name: '',
      portionGrams: 100,
      kcal: 120,
      protein: 10,
      carb: 10,
      fat: 5,
    },
  ]);

  const result = parseFoodJsonText(jsonText, SAMPLE_FOODS, 'vi');
  assert.equal(result.rows.length, 3);
  assert.equal(result.rows[0].status, 'valid');
  assert.equal(result.rows[0].price, 52000);
  assert.equal(result.rows[1].status, 'duplicate');
  assert.equal(result.rows[2].status, 'error');
});

test('validateImportRows flags macro sum exceeding portion weight', () => {
  const rows: ImportFoodRow[] = [
    {
      rowNum: 1,
      name: 'Món lỗi macro',
      category: 'Eat Clean / Healthy',
      barcode: '',
      portionLabel: '1 phần (100g)',
      portionGrams: 100,
      kcal: 500,
      protein: 50,
      carb: 40,
      fat: 25,
      status: 'valid',
    },
  ];
  const validated = validateImportRows(rows, SAMPLE_FOODS, 'en');
  assert.equal(validated[0].status, 'error');
  assert.ok(validated[0].issueMessage?.includes('exceed portion weight'));
});
