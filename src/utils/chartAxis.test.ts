import test from 'node:test';
import assert from 'node:assert/strict';
import { formatChartAxisLabel, getVisibleTickIndices } from './chartAxis';

test('formatChartAxisLabel formats ISO YYYY-MM-DD dates as DD/MM and preserves other labels', () => {
  assert.equal(formatChartAxisLabel('2026-12-06'), '06/12');
  assert.equal(formatChartAxisLabel(' 2026-01-15 '), '15/01');
  assert.equal(formatChartAxisLabel('W1'), 'W1');
  assert.equal(formatChartAxisLabel('—'), '—');
});

test('getVisibleTickIndices keeps all ticks for <= 8 points and spaces larger ranges evenly', () => {
  assert.deepEqual([...getVisibleTickIndices(0)], []);
  assert.deepEqual([...getVisibleTickIndices(1)], [0]);
  assert.deepEqual([...getVisibleTickIndices(7)], [0, 1, 2, 3, 4, 5, 6]);

  const ticks30 = [...getVisibleTickIndices(30, 6)];
  assert.equal(ticks30.length, 6);
  assert.equal(ticks30[0], 0);
  assert.equal(ticks30[ticks30.length - 1], 29);

  const ticks90 = [...getVisibleTickIndices(90, 6)];
  assert.equal(ticks90.length, 6);
  assert.equal(ticks90[0], 0);
  assert.equal(ticks90[ticks90.length - 1], 89);
});
