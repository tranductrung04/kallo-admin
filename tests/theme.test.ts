import test from 'node:test';
import assert from 'node:assert/strict';
import { getNextTheme, resolveInitialTheme, THEME_STORAGE_KEY } from '../src/utils/theme.ts';

test('THEME_STORAGE_KEY is stable', () => {
  assert.equal(THEME_STORAGE_KEY, 'kallo_theme');
});

test('resolveInitialTheme defaults to dark when unset or unknown', () => {
  assert.equal(resolveInitialTheme(null), 'dark');
  assert.equal(resolveInitialTheme(undefined), 'dark');
  assert.equal(resolveInitialTheme(''), 'dark');
  assert.equal(resolveInitialTheme('system'), 'dark');
  assert.equal(resolveInitialTheme('dark'), 'dark');
});

test('resolveInitialTheme honors explicit light preference', () => {
  assert.equal(resolveInitialTheme('light'), 'light');
});

test('getNextTheme toggles between dark and light', () => {
  assert.equal(getNextTheme('dark'), 'light');
  assert.equal(getNextTheme('light'), 'dark');
});
