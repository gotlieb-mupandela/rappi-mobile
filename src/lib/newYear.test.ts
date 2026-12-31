import assert from 'node:assert/strict';
import test from 'node:test';

import { countdownParts, newYearPhase } from './newYear.ts';

test('activates New Year countdown 27-31 Dec and celebration 1-7 Jan in Windhoek time', () => {
  // 26 Dec 23:59 CAT (21:59 UTC) -> not active yet
  assert.equal(newYearPhase(Date.UTC(2026, 11, 26, 21, 59), ''), null);

  // 27 Dec 00:00 CAT (26 Dec 22:00 UTC) -> countdown to 2027
  const dec27 = newYearPhase(Date.UTC(2026, 11, 26, 22, 0), '');
  assert.equal(dec27?.phase, 'countdown');
  assert.equal(dec27?.year, 2027);

  // 31 Dec 23:59:59 CAT (21:59:59 UTC) -> 1 second left
  const dec31 = newYearPhase(Date.UTC(2026, 11, 31, 21, 59, 59), '');
  assert.equal(dec31?.phase, 'countdown');
  if (dec31?.phase === 'countdown') {
    assert.deepEqual(countdownParts(dec31.target - Date.UTC(2026, 11, 31, 21, 59, 59)), {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 1,
    });
  }

  // 1 Jan 00:00 CAT (31 Dec 22:00 UTC) -> celebrate 2027
  const jan1 = newYearPhase(Date.UTC(2026, 11, 31, 22, 0, 0), '');
  assert.deepEqual(jan1, { phase: 'celebrate', year: 2027 });

  // 7 Jan 23:59 CAT (21:59 UTC) -> still celebrate
  assert.deepEqual(newYearPhase(Date.UTC(2027, 0, 7, 21, 59), ''), { phase: 'celebrate', year: 2027 });

  // 8 Jan 00:00 CAT (7 Jan 22:00 UTC) -> auto-hidden
  assert.equal(newYearPhase(Date.UTC(2027, 0, 7, 22, 0), ''), null);

  // Override flag works
  assert.equal(newYearPhase(Date.UTC(2026, 11, 31, 18, 0), 'off'), null);
  assert.equal(newYearPhase(Date.UTC(2026, 5, 15, 12, 0), 'on')?.phase, 'countdown');
});

test('breaks milliseconds into days, hours, minutes and seconds cleanly', () => {
  assert.deepEqual(countdownParts(90_061_000), { days: 1, hours: 1, minutes: 1, seconds: 1 });
  assert.deepEqual(countdownParts(-5000), { days: 0, hours: 0, minutes: 0, seconds: 0 });
});
