import { useQuery } from '@tanstack/react-query';

import { fetchStorefront } from '@/src/api/storefront';
import { HOME_TILES } from '@/src/lib/categories';
import { MENUS } from '@/src/lib/menus';
import { mergeHomeTiles, mergeMenus } from '@/src/lib/storefrontMerge';

export { mergeHomeTiles, mergeMenus } from '@/src/lib/storefrontMerge';

export function useStorefront() {
  const query = useQuery({
    queryKey: ['storefront'],
    queryFn: fetchStorefront,
    staleTime: 60_000,
  });
  return {
    homeTiles: mergeHomeTiles(HOME_TILES, query.data?.homeTiles),
    menus: mergeMenus(MENUS, query.data),
    hubCovers: query.data?.hubCovers,
    overlays: query.data?.menus,
  };
}
