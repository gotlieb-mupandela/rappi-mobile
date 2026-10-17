import { apiFetch, isRouteMissing, isUnavailableStatus } from '@/src/api/client';

export type StorefrontMenu = {
  image?: string;
  tiles: Record<string, string>;
};

export type Storefront = {
  homeTiles: Record<string, string>;
  menus: Record<string, StorefrontMenu>;
  hubCovers: Record<string, string>;
};

export const EMPTY_STOREFRONT: Storefront = { homeTiles: {}, menus: {}, hubCovers: {} };

export async function fetchStorefront(): Promise<Storefront> {
  try {
    return await apiFetch<Storefront>('/api/mobile/storefront', { cache: 'no-store' });
  } catch (error) {
    if (isRouteMissing(error) || isUnavailableStatus(error)) return EMPTY_STOREFRONT;
    throw error;
  }
}
