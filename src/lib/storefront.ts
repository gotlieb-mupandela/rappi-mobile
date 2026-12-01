import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { ApiError } from '@/src/api/client';
import { loadStorefront } from '@/src/api/storefront';
import { setDisplayEurPerNad } from '@/src/lib/money';
import type { StoreNode, StoreProduct, StorefrontDocument } from '@/src/lib/storefrontDoc';

export function useStorefront() {
  const query = useQuery({
    queryKey: ['storefront-v1'],
    queryFn: loadStorefront,
    staleTime: 60_000,
    retry: (count, error) => {
      if (error instanceof ApiError && (error.status === 429 || error.status === 400)) return false;
      return count < 1;
    },
  });

  useEffect(() => {
    const rate = query.data?.checkout?.eurPerNad;
    if (typeof rate === 'number') setDisplayEurPerNad(rate);
  }, [query.data]);

  const index = useMemo(() => indexStorefront(query.data), [query.data]);

  return {
    doc: query.data,
    ...index,
    isPending: query.isPending && !query.data,
    isError: query.isError && !query.data,
    refetch: query.refetch,
  };
}

export function indexStorefront(doc: StorefrontDocument | undefined) {
  const byKey = new Map<string, StoreNode>();
  const byCode = new Map<string, StoreProduct>();
  if (!doc) return { byKey, byCode, homeTiles: [] as StoreNode[], menus: [] as StoreNode[] };
  for (const node of doc.nodes) byKey.set(node.key, node);
  for (const product of doc.products) {
    if (product.code && product.code !== 'DPO-TEST' && product.cardImage) byCode.set(product.code, product);
  }
  const home = byKey.get('home');
  const homeTiles = (home?.tiles ?? []).flatMap((key) => {
    const node = byKey.get(key);
    return node && !node.hidden ? [node] : [];
  });
  const menus = doc.menus.flatMap((key) => {
    const node = byKey.get(key);
    return node && !node.hidden ? [node] : [];
  });
  return { byKey, byCode, homeTiles, menus };
}
