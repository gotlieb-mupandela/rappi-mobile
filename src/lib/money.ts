import type { Market } from '@/src/i18n/market';

/** Display-only euro rate from the storefront document. Charging stays in NAD on the server. */
let eurPerNad = 0.05;

export function setDisplayEurPerNad(rate: number): void {
  if (Number.isFinite(rate) && rate > 0 && rate < 10) eurPerNad = rate;
}

export function nadToEur(nad: number): number {
  return Math.round(nad * eurPerNad * 100) / 100;
}

export function eurToNad(eur: number): number {
  return Math.round(eur / eurPerNad);
}

/** Default VAT rate for shelf display (Namibia 15%, France 20%), matching rappi-webapp/lib/vat.ts. */
export function marketVatRate(market: Market = 'na'): number {
  return market === 'eu' ? 20 : 15;
}

/** Shelf price: adds market VAT to a net (ex-VAT) NAD catalog price so phone matches website shelf prices. */
export function withVat(net: number, rate: number): number {
  const safe = Number.isFinite(net) ? net : 0;
  return Math.round(safe * (1 + rate / 100) * 100) / 100;
}

export function shelfPrice(netNad: number, market: Market = 'na'): number {
  return withVat(netNad, marketVatRate(market));
}

export function formatMoney(amount: number, market: Market = 'na'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  if (market === 'eu') {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(nadToEur(safeAmount));
  }

  const rounded = Math.round(safeAmount * 100) / 100;
  const whole = Math.abs(rounded - Math.round(rounded)) < 1e-9;
  return `N$${new Intl.NumberFormat('en-NA', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rounded)}`;
}
