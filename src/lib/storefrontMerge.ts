type HomeTileLike = { key: string; image: string };
type MenuNodeLike = { key: string; image?: string; children?: MenuNodeLike[] };
type MenuLike = { key: string; image: string; nodes: MenuNodeLike[] };

export type StorefrontImages = {
  homeTiles?: Record<string, string>;
  menus?: Record<string, { image?: string; tiles: Record<string, string> }>;
  hubCovers?: Record<string, string>;
};

export function mergeHomeTiles<T extends HomeTileLike>(tiles: T[], images?: Record<string, string>): T[] {
  if (!images) return tiles;
  return tiles.map((tile) => (images[tile.key] ? { ...tile, image: images[tile.key] } : tile));
}

function overlayNodes<T extends MenuNodeLike>(nodes: T[], tiles?: Record<string, string>): T[] {
  if (!tiles) return nodes;
  return nodes.map((node) => ({
    ...node,
    image: tiles[node.key] ?? node.image,
    children: node.children ? overlayNodes(node.children as T[], tiles) : node.children,
  }));
}

export function mergeMenus<T extends MenuLike>(menus: T[], storefront?: StorefrontImages): T[] {
  if (!storefront?.menus) return menus;
  return menus.map((menu) => {
    const overlay = storefront.menus?.[menu.key];
    if (!overlay) return menu;
    return {
      ...menu,
      image: overlay.image ?? menu.image,
      nodes: overlayNodes(menu.nodes, overlay.tiles),
    };
  });
}
