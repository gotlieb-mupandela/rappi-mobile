import { ApiError, apiFetch, isNetworkError } from '@/src/api/client';
import { readStoredJson, createQueuedJsonWriter } from '@/src/lib/deviceStorage';
import { isFeedVersion, isStorefrontDocument, type StorefrontDocument } from '@/src/lib/storefrontDoc';

const SHELL_KEY = 'storefront-v1';
const PRODUCTS_KEY = 'storefront-v1-products';
const writeShell = createQueuedJsonWriter(SHELL_KEY);
const writeProducts = createQueuedJsonWriter(PRODUCTS_KEY);

export type { StorefrontDocument } from '@/src/lib/storefrontDoc';

async function readCached(): Promise<StorefrontDocument | null> {
  const shell = await readStoredJson<unknown>(SHELL_KEY, null);
  if (!shell || typeof shell !== 'object') return null;
  const products = await readStoredJson<unknown>(PRODUCTS_KEY, []);
  const doc = { ...(shell as object), products: Array.isArray(products) ? products : [] };
  return isStorefrontDocument(doc) ? doc : null;
}

function saveStorefront(doc: StorefrontDocument): void {
  const { products, ...shell } = doc;
  writeShell(shell);
  writeProducts(products);
}

export async function fetchStorefrontDocument(version?: string): Promise<StorefrontDocument> {
  const v = version && isFeedVersion(version) ? version : undefined;
  const path = v ? `/api/mobile/v1/storefront?v=${encodeURIComponent(v)}` : '/api/mobile/v1/storefront';
  try {
    return await apiFetch<StorefrontDocument>(path, { cache: 'no-store', timeoutMs: 180_000 });
  } catch (error) {
    if (v && error instanceof ApiError && error.status === 400) {
      return apiFetch<StorefrontDocument>('/api/mobile/v1/storefront', { cache: 'no-store', timeoutMs: 180_000 });
    }
    throw error;
  }
}

/**
 * One version check, then the shop document when that version is new.
 * A 429 or a dropped connection keeps the saved copy. Callers should not loop.
 */
export async function loadStorefront(): Promise<StorefrontDocument> {
  const cached = await readCached();
  let version: string;
  try {
    const body = await apiFetch<{ version?: string }>('/api/mobile/v1/version', { cache: 'no-store' });
    version = typeof body.version === 'string' ? body.version : '';
  } catch (error) {
    if (cached && (isNetworkError(error) || (error instanceof ApiError && error.status === 429))) return cached;
    throw error;
  }
  if (!isFeedVersion(version)) {
    if (cached) return cached;
    throw new ApiError('Invalid version.', 400);
  }
  const productsMissing = (cached?.counts?.products ?? 0) > 0 && cached?.products.length === 0;
  if (cached?.version === version && !productsMissing) return cached;
  try {
    const doc = await fetchStorefrontDocument(cached?.version ?? version);
    if (!isStorefrontDocument(doc)) throw new ApiError("Can't load the shop", 502);
    saveStorefront(doc);
    return doc;
  } catch (error) {
    if (cached && (isNetworkError(error) || (error instanceof ApiError && error.status === 429))) return cached;
    throw error;
  }
}
