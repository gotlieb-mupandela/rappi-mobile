import assert from 'node:assert/strict';
import test from 'node:test';

import { eurToNad, formatMoney, marketVatRate, nadToEur, shelfPrice, withVat } from './money.ts';

test('formats whole and fractional Namibian dollar values', () => {
  assert.equal(formatMoney(304), 'N$304');
  assert.equal(formatMoney(1250), 'N$1,250');
  assert.equal(formatMoney(304.5), 'N$304.50');
  assert.equal(formatMoney(304.567), 'N$304.57');
});

test('converts NAD to display-only euros at the configured fixed rate', () => {
  assert.equal(nadToEur(304), 15.2);
  assert.equal(eurToNad(15.2), 304);
  assert.match(formatMoney(304, 'eu'), /^15,20\s€$/u);
});

test('computes VAT-inclusive shelf prices per market', () => {
  assert.equal(marketVatRate('na'), 15);
  assert.equal(marketVatRate('eu'), 20);
  assert.equal(withVat(304, 15), 349.6);
  assert.equal(withVat(100, 20), 120);
  assert.equal(withVat(0, 15), 0);
  assert.equal(shelfPrice(304, 'na'), 349.6);
  assert.equal(formatMoney(shelfPrice(304, 'na'), 'na'), 'N$349.60');
  assert.equal(shelfPrice(304, 'eu'), 364.8);
});

