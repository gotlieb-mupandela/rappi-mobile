import type { Product, StockResponse } from '@/src/api/types';
import type { StoreProduct } from '@/src/lib/storefrontDoc';

/**
 * Pure receiver helpers for the product detail screen.
 * Live `/api/products/{code}` data always overrides the cached storefront feed
 * so updated prices, full-res galleries, descriptions, and removals appear immediately.
 */

export function liveProductPrice(live: Product | undefined, stored: StoreProduct | undefined): number | undefined {
  if (typeof live?.price === 'number' && Number.isFinite(live.price)) return live.price;
  if (typeof live?.unitPrice === 'number' && Number.isFinite(live.unitPrice)) return live.unitPrice;
  if (typeof stored?.price === 'number' && Number.isFinite(stored.price)) return stored.price;
  return undefined;
}

export function liveProductImages(live: Product | undefined, stored: StoreProduct | undefined): string[] {
  const fromLive = live?.images?.filter(Boolean) ?? [];
  if (fromLive.length > 0) return [...new Set(fromLive)];
  const liveCover = live?.imageUrl || live?.cardImage;
  if (liveCover) return [liveCover];
  const fromStore = stored?.images?.filter(Boolean) ?? [];
  if (fromStore.length > 0) return [...new Set(fromStore)];
  if (stored?.cardImage) return [stored.cardImage];
  return [];
}

export function liveProductCover(live: Product | undefined, stored: StoreProduct | undefined): string | undefined {
  return live?.imageUrl || live?.cardImage || live?.images?.find(Boolean) || stored?.cardImage || stored?.images?.find(Boolean);
}

export function liveProductName(live: Product | undefined, stored: StoreProduct | undefined): string | undefined {
  return live?.displayName || live?.name || stored?.name || undefined;
}

export function liveProductDescription(live: Product | undefined, language: 'en' | 'fr'): string | null {
  if (!live) return null;
  const text = language === 'fr' ? live.descriptionFr || live.description : live.description;
  const trimmed = text?.trim();
  return trimmed ? trimmed : null;
}

export function liveComingSoon(live: Product | undefined, stored: StoreProduct | undefined): boolean {
  return Boolean(live?.comingSoon ?? stored?.comingSoon);
}

export function isProductGone(args: {
  code: string;
  live: Product | undefined;
  stored: StoreProduct | undefined;
  stock: StockResponse | undefined;
  productUnavailable: boolean;
}): boolean {
  const { code, live, stored, stock, productUnavailable } = args;
  if (code === 'DPO-TEST') return true;
  if (liveComingSoon(live, stored)) return false;
  if (productUnavailable) return true;
  if (stock?.stock?.[code]?.available === false) return true;
  if (live && live.available === false) return true;
  return false;
}
