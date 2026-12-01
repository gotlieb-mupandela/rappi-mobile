import { apiFetch } from '@/src/api/client';
import type { ProductSize, StockResponse } from '@/src/api/types';
import { stockQuery } from '@/src/lib/storefrontDoc';

export async function fetchStock(codes: string[]): Promise<StockResponse> {
  const query = stockQuery(codes);
  if (!query) return { stock: {} };
  return apiFetch<StockResponse>(`/api/stock?${query}`, {
    fallbackMessage: 'Stock is unavailable.',
    cache: 'no-store',
  });
}

export function sizesFromStock(code: string, stock: StockResponse | undefined, fallback: ProductSize[]): ProductSize[] {
  return stock?.stock?.[code]?.sizes ?? fallback;
}
