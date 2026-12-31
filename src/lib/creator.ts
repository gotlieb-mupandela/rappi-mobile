export const CREATOR_COOKIE_DAYS = 365;
export const CREATOR_HOLD_DAYS = 14;
export const CREATOR_DEFAULT_RATE = 5;

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,28}[a-z0-9])?$/;

export type CreatorCommissionStatus = 'pending' | 'approved' | 'paid' | 'void';

export type CreatorSale = {
  created_at: string;
  base_amount: number;
  amount: number;
  status: CreatorCommissionStatus;
  available_at: string | null;
  is_layby: boolean;
};

export type CreatorPayout = {
  created_at: string;
  amount: number;
  reference: string | null;
};

export type CreatorDashboard = {
  name: string;
  slug: string;
  rate: number;
  active: boolean;
  clicks: number;
  clicks30d: number;
  orders: number;
  pending: number;
  approved: number;
  paid: number;
  sales: CreatorSale[];
  payouts: CreatorPayout[];
};

export function sanitizeCreatorSlug(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30);
}

/** Matches rappi-webapp/lib/creators.ts and the database creators_normalize trigger 1:1. */
export function isCreatorSlug(value: string): boolean {
  return SLUG_RE.test(value);
}

export function creatorLink(siteUrl: string, slug: string): string {
  return `${siteUrl.replace(/\/+$/, '')}/r/${slug}`;
}

export function creatorLast30Total(sales: readonly CreatorSale[], nowMs = Date.now()): number {
  const cutoff = nowMs - 30 * 24 * 60 * 60 * 1000;
  let sum = 0;
  for (const s of sales) {
    if (s.status === 'void') continue;
    const t = Date.parse(s.created_at);
    if (!Number.isNaN(t) && t >= cutoff) sum += Number(s.amount) || 0;
  }
  return Math.round(sum * 100) / 100;
}
