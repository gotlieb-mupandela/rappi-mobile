import type { Assortment, Product, ProductSize, StockResponse } from '@/src/api/types';

export function productSizes(product: Product, stock?: StockResponse): ProductSize[] {
  const live = stock?.stock?.[product.code]?.sizes;
  if (live && live.length > 0) return live;
  if (product.sizes && product.sizes.length > 0) return product.sizes;
  if (product.sizeOptions?.length === 1) return [{ size: product.sizeOptions[0], stock: product.stockQty ?? 0 }];
  return [];
}

/** A lone "ONE"/"SKU" size is preselected and the picker hidden. */
export function isOneSize(sizes: ProductSize[]): boolean {
  return sizes.length === 1 && /^(ONE|SKU|ONE SIZE|OS)$/i.test(sizes[0].size.trim());
}

export function defaultSize(sizes: ProductSize[]): string | undefined {
  return sizes.length === 1 ? sizes[0].size : undefined;
}

export function isAvailable(product: Product, stock?: StockResponse): boolean {
  if (product.code === 'DPO-TEST') return false;
  if (product.comingSoon) return true;
  if (product.available === false) return false;
  return stock?.stock?.[product.code]?.available !== false;
}

export function isSoldOut(sizes: ProductSize[]): boolean {
  return sizes.length === 0 || sizes.every((item) => item.stock <= 0);
}

export function stockLine(count: number): { text: string; tone: 'danger' | 'warn' | 'muted' } {
  if (count <= 0) return { text: 'Sold out', tone: 'danger' };
  if (count <= 5) return { text: `Only ${count} left`, tone: 'warn' };
  return { text: `${count} in stock`, tone: 'muted' };
}

export function isPack(product: Product): boolean {
  return product.isPack === true || product.assortment?.isPack === true || product.sellAs === 'pack' || product.sellAs === 'assortment' || product.sellAs === 'multipack';
}

/**
 * What the pack is, in the words the website product page uses: "pack of 25", "assortment of 12 pairs".
 * Built from the title suffix (" · Pack of 25") first, then the badge label, so the sentence
 * "Sold as {label}." reads the same as on the site.
 */
export function packNoteLabel(
  product: { assortment?: Assortment | null; label?: string | null; labelFr?: string | null },
  language: 'en' | 'fr',
): string | null {
  const suffix = product.assortment?.titleSuffix?.replace(/^\s*·\s*/, '').trim();
  const labelFr = (product.labelFr || product.assortment?.labelFr)?.trim();
  const label = (product.label || product.assortment?.label)?.trim();
  // The title suffix is English copy, so French prefers the translated badge.
  const text = language === 'fr' ? labelFr || suffix || label : suffix || label;
  if (!text) return null;
  return text.replace(/^./, (c) => c.toLowerCase());
}

/** Size chip labels for an assortment, as the website shows them ("S25 · 8 pairs"). */
export function assortmentSizeLabels(product: Product): Record<string, string> {
  const labels: Record<string, string> = {};
  for (const row of product.assortment?.sizes ?? []) {
    const label = row.label?.trim();
    if (row.size && label && label !== row.size) labels[row.size] = label;
  }
  return labels;
}
