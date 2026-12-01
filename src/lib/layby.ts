/** Layby maths, the same as the website's lib/layby.ts. Pure, so it is unit tested. */

export const LAYBY = {
  MIN_ORDER: 500,
  DEPOSIT_RATE: 0.2,
  MIN_PAYMENT: 100,
  TERM_MONTHS: 3,
  REMIND_DAYS: 7,
} as const;

export type LaybyRow = {
  id: string;
  order_id: string;
  status: string;
  total: number;
  paid: number;
  opened_at: string;
  final_due_at: string;
  last_payment_at: string | null;
  cancel_fee: number | null;
  refund_amount: number | null;
};

export type LaybyState = 'active' | 'overdue' | 'expired' | 'paid' | 'cancelled';

export const money = (n: number) => Math.round(n * 100) / 100;

export function addMonths(date: Date, months: number) {
  const d = new Date(date.getTime());
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() < day) d.setUTCDate(0);
  return d;
}

export function laybyPlan(total: number, openedAt = new Date()) {
  const deposit = money(total * LAYBY.DEPOSIT_RATE);
  const balance = money(total - deposit);
  const monthly = money(Math.ceil((balance / LAYBY.TERM_MONTHS) * 100) / 100);
  const dates = Array.from({ length: LAYBY.TERM_MONTHS }, (_, i) => addMonths(openedAt, i + 1));
  return { total: money(total), deposit, balance, monthly, dates };
}

export function laybyBalance(l: { total: number; paid: number }) {
  return Math.max(0, money(Number(l.total) - Number(l.paid)));
}

export function laybyPaymentLimits(l: { total: number; paid: number }) {
  const balance = laybyBalance(l);
  return { min: Math.min(LAYBY.MIN_PAYMENT, balance), max: balance };
}

export function validLaybyPayment(l: { total: number; paid: number }, amount: number) {
  const { min, max } = laybyPaymentLimits(l);
  return Number.isFinite(amount) && max > 0 && money(amount) >= min && money(amount) <= max;
}

export function laybySuggested(l: { total: number; paid: number; opened_at: string }, now = new Date()) {
  const plan = laybyPlan(Number(l.total), new Date(l.opened_at));
  const due = plan.dates.filter((d) => d.getTime() <= now.getTime() + LAYBY.REMIND_DAYS * 86_400_000).length;
  const shouldHavePaid = money(Math.min(Number(l.total), plan.deposit + plan.monthly * Math.max(1, due)));
  const behind = money(shouldHavePaid - Number(l.paid));
  const { min, max } = laybyPaymentLimits(l);
  return Math.min(max, Math.max(min, behind > 0 ? behind : Math.min(plan.monthly, max)));
}

export function laybyState(
  l: { status: string; total: number; paid: number; opened_at: string; final_due_at: string },
  now = new Date(),
): LaybyState {
  if (l.status === 'paid' || l.status === 'cancelled') return l.status;
  if (laybyBalance(l) <= 0) return 'paid';
  if (now.getTime() > new Date(l.final_due_at).getTime()) return 'expired';
  const plan = laybyPlan(Number(l.total), new Date(l.opened_at));
  const passed = plan.dates.filter((d) => d.getTime() < now.getTime()).length;
  const expected = money(Math.min(Number(l.total), plan.deposit + plan.monthly * passed));
  return Number(l.paid) + 0.01 < expected ? 'overdue' : 'active';
}

/** "Anna Shikongo": at least two words of letters, as the website checks a typed signature. */
export function validSignatureName(raw: string) {
  const name = raw.replace(/\s+/g, ' ').trim();
  if (name.length < 3 || name.length > 80) return false;
  if (!/^[\p{L}][\p{L}\p{M}'’.\- ]*$/u.test(name)) return false;
  return name.split(' ').filter((w) => /\p{L}/u.test(w)).length >= 2;
}
