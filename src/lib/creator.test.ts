import assert from 'node:assert/strict';
import test from 'node:test';

import { creatorLast30Total, creatorLink, isCreatorSlug, sanitizeCreatorSlug } from './creator.ts';

test('sanitizes and validates creator slugs identically to the website', () => {
  assert.equal(sanitizeCreatorSlug('  Floyd_NA!! 2026  '), 'floydna2026');
  assert.equal(sanitizeCreatorSlug('A'.repeat(40)).length, 30);

  assert.equal(isCreatorSlug('floyd'), true);
  assert.equal(isCreatorSlug('rappi-pro-7'), true);
  assert.equal(isCreatorSlug('a'), true);
  assert.equal(isCreatorSlug(''), false);
  assert.equal(isCreatorSlug('a'.repeat(31)), false);
  assert.equal(isCreatorSlug('-floyd'), false);
  assert.equal(isCreatorSlug('floyd-'), false);
  assert.equal(isCreatorSlug('FLOYD'), false);
});

test('builds clean /r/ creator referral links', () => {
  assert.equal(creatorLink('https://www.rappisportshub.com/', 'floyd'), 'https://www.rappisportshub.com/r/floyd');
  assert.equal(creatorLink('https://www.rappisportshub.com', 'coach-1'), 'https://www.rappisportshub.com/r/coach-1');
});

test('sums non-void creator earnings from the last 30 days', () => {
  const now = Date.parse('2026-12-31T12:00:00Z');
  const total = creatorLast30Total(
    [
      { created_at: '2026-12-30T10:00:00Z', base_amount: 1000, amount: 50, status: 'pending', available_at: null, is_layby: false },
      { created_at: '2026-12-10T10:00:00Z', base_amount: 500, amount: 25.5, status: 'approved', available_at: null, is_layby: false },
      { created_at: '2026-12-20T10:00:00Z', base_amount: 800, amount: 40, status: 'void', available_at: null, is_layby: false },
      { created_at: '2026-11-01T10:00:00Z', base_amount: 2000, amount: 100, status: 'paid', available_at: null, is_layby: false },
    ],
    now,
  );
  assert.equal(total, 75.5);
});
