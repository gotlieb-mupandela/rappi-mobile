import assert from 'node:assert/strict';
import test from 'node:test';

import { laybyPlan, laybyState, laybySuggested, validLaybyPayment, validSignatureName } from './layby.ts';

test('plan matches the website (N$1,279 + 15% VAT)', () => {
  const plan = laybyPlan(1470.85);
  assert.equal(plan.deposit, 294.17);
  assert.equal(plan.monthly, 392.23);
});

test('payment limits and suggestion', () => {
  const l = { total: 1000, paid: 200, opened_at: new Date().toISOString() };
  assert.equal(validLaybyPayment(l, 99), false);
  assert.equal(validLaybyPayment(l, 100), true);
  assert.equal(validLaybyPayment(l, 801), false);
  assert.equal(laybySuggested(l), 266.67);
});

test('state', () => {
  const opened = new Date(Date.now() - 40 * 86_400_000).toISOString();
  const due = new Date(Date.now() + 50 * 86_400_000).toISOString();
  assert.equal(laybyState({ status: 'active', total: 1000, paid: 200, opened_at: opened, final_due_at: due }), 'overdue');
  assert.equal(laybyState({ status: 'active', total: 1000, paid: 1000, opened_at: opened, final_due_at: due }), 'paid');
});

test('signature names', () => {
  assert.equal(validSignatureName('Anna Shikongo'), true);
  assert.equal(validSignatureName('Anna'), false);
  assert.equal(validSignatureName('Jean-Luc O’Neill'), true);
});
