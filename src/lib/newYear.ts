/**
 * New Year season in Windhoek time (UTC+2, no DST):
 * - 27 Dec..31 Dec: live countdown to 1 Jan 00:00 CAT
 * - 1 Jan..7 Jan: Happy New Year celebration
 * - 8 Jan..26 Dec: hidden automatically
 * Matches rappi-webapp/lib/new-year.ts 1:1.
 */
const WINDHOEK_OFFSET_MS = 2 * 3_600_000;

export type NewYearPhase =
  | { phase: 'countdown'; target: number; year: number }
  | { phase: 'celebrate'; year: number }
  | null;

export function newYearPhase(now = Date.now(), override?: string): NewYearPhase {
  const flag = (override ?? process.env.EXPO_PUBLIC_NEW_YEAR_THEME ?? '').trim().toLowerCase();
  if (flag === 'off' || flag === 'false' || flag === '0') return null;

  const local = new Date(now + WINDHOEK_OFFSET_MS);
  const month = local.getUTCMonth();
  const day = local.getUTCDate();
  const year = local.getUTCFullYear();

  if (month === 11 && day >= 27) {
    const target = Date.UTC(year + 1, 0, 1) - WINDHOEK_OFFSET_MS;
    return { phase: 'countdown', target, year: year + 1 };
  }
  if (month === 0 && day <= 7) {
    return { phase: 'celebrate', year };
  }
  if (flag === 'on' || flag === 'true' || flag === '1') {
    const target = Date.UTC(year + 1, 0, 1) - WINDHOEK_OFFSET_MS;
    return { phase: 'countdown', target, year: year + 1 };
  }
  return null;
}

export function countdownParts(msLeft: number) {
  let s = Math.max(0, Math.floor(msLeft / 1000));
  const days = Math.floor(s / 86_400);
  s -= days * 86_400;
  const hours = Math.floor(s / 3_600);
  s -= hours * 3_600;
  const minutes = Math.floor(s / 60);
  return { days, hours, minutes, seconds: s - minutes * 60 };
}
