import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/src/api/client';
import type { Product } from '@/src/api/types';

export type DealGroup = 'shoes' | 'swim' | 'clothing' | 'kids' | 'teams' | 'equipment';

export type Deal = {
  code: string;
  title: string;
  label: string;
  offer: string;
  kind: 'gift' | 'discount';
  group: DealGroup;
  price: number;
  inStock: boolean;
  /** Cut-out photo; null means use the product photo. */
  image: string | null;
  product: Product;
};

export type LaybyTermsSection = { number: number; title: string; items: string[] };

export type LaybyRules = {
  MIN_ORDER: number;
  DEPOSIT_RATE: number;
  MIN_PAYMENT: number;
  TERM_MONTHS: number;
  FEE_RATE: number;
  FREE_CANCEL_DAYS: number;
};

export type Promos = {
  blackFriday: {
    live: boolean;
    dates: string;
    endsAt: string;
    banner: { code: string; tag: string; image: string }[];
    deals: Deal[];
  };
  layby: {
    rules: LaybyRules;
    termsVersion: string;
    intro: string[];
    sections: LaybyTermsSection[];
  };
};

/** Same rules as the website (lib/layby.ts), used until the promos feed has loaded. */
export const LAYBY_DEFAULTS: LaybyRules = {
  MIN_ORDER: 500,
  DEPOSIT_RATE: 0.2,
  MIN_PAYMENT: 100,
  TERM_MONTHS: 3,
  FEE_RATE: 0.3,
  FREE_CANCEL_DAYS: 7,
};

export function fetchPromos(): Promise<Promos> {
  return apiFetch<Promos>('/api/mobile/v1/promos', { fallbackMessage: "Can't load the deals" });
}

/** Black Friday and layby info from the website. The sale end date is also checked on the phone. */
export function usePromos() {
  const query = useQuery({ queryKey: ['promos'], queryFn: fetchPromos, staleTime: 5 * 60_000 });
  const bf = query.data?.blackFriday;
  const live = !!bf?.live && Date.now() < Date.parse(bf.endsAt);
  return {
    ...query,
    blackFridayLive: live,
    laybyRules: query.data?.layby.rules ?? LAYBY_DEFAULTS,
  };
}

/** Layby maths from the website's lib/layby.ts. */
export function laybyPreview(total: number, rules: LaybyRules = LAYBY_DEFAULTS) {
  const money = (n: number) => Math.round(n * 100) / 100;
  const deposit = money(total * rules.DEPOSIT_RATE);
  const balance = money(total - deposit);
  const monthly = money(Math.ceil((balance / rules.TERM_MONTHS) * 100) / 100);
  return { deposit, balance, monthly };
}
