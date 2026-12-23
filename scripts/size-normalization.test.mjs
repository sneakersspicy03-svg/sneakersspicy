import assert from 'node:assert/strict';
import test from 'node:test';
import { areSizesEquivalent, buildSizeDistribution, normalizeShoeSize } from '../services/sizeUtils.js';

test('normalizes numeric and US shoe sizes to one canonical value', () => {
  assert.equal(normalizeShoeSize(9).key, normalizeShoeSize('9 US').key);
  assert.equal(normalizeShoeSize('  us   9 ').label, '9 US');
  assert.equal(areSizesEquivalent('9', ' 9 us '), true);
});

test('keeps explicit EU and CM systems distinct and displays them clearly', () => {
  assert.equal(normalizeShoeSize('eu 42.0').label, '42 EU');
  assert.equal(normalizeShoeSize('27 cm').label, '27 CM');
  assert.equal(areSizesEquivalent('42 EU', '9 US'), false);
});

test('counts equivalent sizes once per user in distribution percentages without mutating values', () => {
  const values = Object.freeze([9, '9 US']);
  const [size] = buildSizeDistribution(values);
  assert.deepEqual(size, { key: 'US:9', label: '9 US', count: 2, percentage: 100 });
  assert.deepEqual(values, [9, '9 US']);
});