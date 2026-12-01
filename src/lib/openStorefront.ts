import { router } from 'expo-router';

import { localText, resolveTarget, type StoreNode, type StorefrontDocument } from '@/src/lib/storefrontDoc';

export function openListing(target: string, title: string) {
  router.push({
    pathname: '/category/[slug]/[group]',
    params: { slug: 'browse', group: 'items', leaf: '1', target, title },
  });
}

/** Opens a node by its `target`. A home tile follows the menu or category that owns that path. */
export function openStoreNode(doc: StorefrontDocument, node: StoreNode, language: 'en' | 'fr') {
  if (node.hidden) return;
  if (node.kind === 'category') {
    router.push({ pathname: '/category/[slug]', params: { slug: node.key } });
    return;
  }
  if (node.tiles?.length) {
    router.push({ pathname: '/menu/[menu]', params: { menu: node.key } });
    return;
  }
  const dest = resolveTarget(doc.nodes, node.target);
  if (dest && dest.key !== node.key && (dest.kind === 'category' || (dest.tiles?.length ?? 0) > 0)) {
    openStoreNode(doc, dest, language);
    return;
  }
  openListing(node.target, localText(node.title, language));
}
