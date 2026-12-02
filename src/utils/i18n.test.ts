import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getNextLocale,
  getNumberLocale,
  resolveInitialLocale,
  TRANSLATIONS,
  translate,
  translateDomainLabel,
  TranslationKey,
} from './i18n';

test('resolveInitialLocale defaults to vi and respects stored en', () => {
  assert.equal(resolveInitialLocale(null), 'vi');
  assert.equal(resolveInitialLocale(undefined), 'vi');
  assert.equal(resolveInitialLocale(''), 'vi');
  assert.equal(resolveInitialLocale('vi'), 'vi');
  assert.equal(resolveInitialLocale('en'), 'en');
  assert.equal(resolveInitialLocale('fr'), 'vi');
});

test('getNextLocale toggles between vi and en', () => {
  assert.equal(getNextLocale('vi'), 'en');
  assert.equal(getNextLocale('en'), 'vi');
});

test('getNumberLocale maps vi -> vi-VN and en -> en-US', () => {
  assert.equal(getNumberLocale('vi'), 'vi-VN');
  assert.equal(getNumberLocale('en'), 'en-US');
});

test('vi and en dictionaries have identical non-empty keys and matching interpolation tokens', () => {
  const viKeys = Object.keys(TRANSLATIONS.vi) as TranslationKey[];
  const enKeys = Object.keys(TRANSLATIONS.en) as TranslationKey[];

  assert.deepEqual(enKeys.sort(), [...viKeys].sort());

  const placeholderRegex = /\{([a-zA-Z0-9_]+)\}/g;
  for (const key of viKeys) {
    const viVal = TRANSLATIONS.vi[key];
    const enVal = TRANSLATIONS.en[key];
    assert.ok(viVal.trim().length > 0, `Empty vi translation for ${key}`);
    assert.ok(enVal.trim().length > 0, `Empty en translation for ${key}`);

    const viVars = Array.from(viVal.matchAll(placeholderRegex)).map((m) => m[1]).sort();
    const enVars = Array.from(enVal.matchAll(placeholderRegex)).map((m) => m[1]).sort();
    assert.deepEqual(enVars, viVars, `Placeholder mismatch for ${key}`);
  }
});

test('translate interpolates multiple occurrences of parameters', () => {
  assert.equal(translate('vi', 'header.pendingReview', { count: 27 }), 'Chờ duyệt (27)');
  assert.equal(translate('en', 'header.pendingReview', { count: 27 }), 'Pending (27)');
  assert.equal(translate('en', 'foodImport.parsedTitle', { count: 4, name: 'foods.xlsx' }), 'Parsed 4 rows from "foods.xlsx"');
});

test('translateDomainLabel translates known categories in en and preserves in vi', () => {
  assert.equal(translateDomainLabel('Đi bộ', 'vi'), 'Đi bộ');
  assert.equal(translateDomainLabel('Đi bộ', 'en'), 'Walking');
  assert.equal(translateDomainLabel('Món nước', 'en'), 'Broth & Noodles');
  assert.equal(translateDomainLabel('Custom Category', 'en'), 'Custom Category');
});
