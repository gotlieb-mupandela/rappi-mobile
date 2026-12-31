import type { CatalogQuery } from '@/src/api/types';

export type LocalText = { en?: string; fr?: string };

export type StoreAudience = {
  id: string;
  label: LocalText;
  count: number;
  target: string;
};

export type StoreKind = 'menu' | 'folder' | 'category' | 'audience' | 'tile';

export type StoreNode = {
  key: string;
  kind: StoreKind;
  title: LocalText;
  description?: LocalText;
  parent: string | null;
  tiles: string[];
  image: string | null;
  count?: number;
  group?: string | null;
  order?: number;
  target: string;
  span?: 1 | 2 | null;
  tone?: 'dark' | 'light' | null;
  audiences?: StoreAudience[];
  hidden?: boolean;
};

export type StoreProduct = {
  code: string;
  name: string;
  label: string | null;
  labelFr: string | null;
  packLabel: string | null;
  pairCount: number | null;
  isPack: boolean;
  price: number;
  priceLabel?: string;
  cardImage: string;
  images: string[];
  line: string;
  category: string;
  subcategory: string;
  audience?: string;
  comingSoon?: boolean;
};

export type StoreShipping = {
  key: string;
  title: LocalText;
  amountNad: number;
};

export type StoreCountry = {
  name: string;
  code: string;
  vatRate: number;
};

export type StorefrontDocument = {
  version: string;
  nodes: StoreNode[];
  menus: string[];
  categoryOrder: string[];
  products: StoreProduct[];
  checkout: {
    countries: StoreCountry[];
    eurPerNad: number;
    shipping: StoreShipping[];
  };
  counts?: {
    categories?: Record<string, number>;
    products?: number;
  };
};

const AUDIENCE_SEGMENTS = new Set(['men', 'women', 'kids']);

/** Feed versions are short tokens ending in `.8`, the current document shape. */
export function isFeedVersion(value: string): boolean {
  return value.length > 0 && value.length <= 64 && value.endsWith('.8') && /^[A-Za-z0-9._-]+$/.test(value);
}

export function isStorefrontDocument(value: unknown): value is StorefrontDocument {
  if (!value || typeof value !== 'object') return false;
  const doc = value as StorefrontDocument;
  return isFeedVersion(doc.version) && Array.isArray(doc.nodes) && Array.isArray(doc.products) && Array.isArray(doc.menus);
}

export function localText(text: LocalText | null | undefined, language: 'en' | 'fr'): string {
  if (!text) return '';
  if (language === 'fr') return text.fr || text.en || '';
  return text.en || text.fr || '';
}

export function tileSpan(node: Pick<StoreNode, 'span'>): 'full' | 'half' {
  return node.span === 2 ? 'full' : 'half';
}

/** Catalog filters for a site path. Audience hubs are not categories. */
export function catalogQueryFromTarget(target: string): CatalogQuery {
  let url: URL;
  try {
    url = new URL(target, 'https://www.rappisportshub.com');
  } catch {
    return {};
  }
  const parts = url.pathname.split('/').filter(Boolean);
  const head = parts[0];
  const segment = head === 'shop' || head === 'category' ? parts[1] : undefined;
  const query: CatalogQuery = {};
  const group = url.searchParams.get('group');
  const q = url.searchParams.get('q');
  const audience = url.searchParams.get('audience');
  const sub = url.searchParams.get('sub');
  if (group) query.group = group;
  if (q) query.q = q;
  if (sub) query.sub = sub;
  if (audience) query.audience = audience;
  if (segment && AUDIENCE_SEGMENTS.has(segment)) {
    if (!query.audience) query.audience = segment;
  } else if (segment) {
    query.cat = segment;
  }
  return query;
}

function destinationRank(node: StoreNode): number {
  if (node.kind === 'menu') return 0;
  if (node.kind === 'category') return 1;
  if (node.kind === 'folder' && node.tiles?.length) return 2;
  if (node.tiles?.length) return 3;
  if (node.kind === 'tile') return 5;
  return 4;
}

/** Home tiles share a path with the menu they open. Prefer the menu or category. */
export function resolveTarget(nodes: StoreNode[], target: string): StoreNode | undefined {
  const matches = nodes.filter((node) => node.target === target && !node.hidden);
  matches.sort((a, b) => destinationRank(a) - destinationRank(b));
  return matches[0];
}

export function childNodes(byKey: Map<string, StoreNode>, node: StoreNode | undefined): StoreNode[] {
  if (!node?.tiles?.length) return [];
  return node.tiles.flatMap((key) => {
    const child = byKey.get(key);
    return child && !child.hidden ? [child] : [];
  });
}

/** The node's own picture, or the first visible child's picture, as the website does for menu covers. */
export function nodeCover(byKey: Map<string, StoreNode>, node: StoreNode | undefined): string | undefined {
  if (!node) return undefined;
  if (node.image) return node.image;
  const seen = new Set<string>([node.key]);
  const queue = childNodes(byKey, node);
  while (queue.length) {
    const child = queue.shift()!;
    if (seen.has(child.key)) continue;
    seen.add(child.key);
    if (child.image) return child.image;
    queue.push(...childNodes(byKey, child));
  }
  return undefined;
}

export function ancestorChain(byKey: Map<string, StoreNode>, key: string): StoreNode[] {
  const chain: StoreNode[] = [];
  const seen = new Set<string>();
  let current = byKey.get(key);
  while (current && !seen.has(current.key)) {
    seen.add(current.key);
    chain.unshift(current);
    current = current.parent ? byKey.get(current.parent) : undefined;
  }
  return chain.filter((node) => node.key !== 'home');
}

export type PricedLine = {
  code: string;
  size: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
};

export function priceLines(lines: { code: string; size: string; qty: number }[]): { code: string; size: string; qty: number }[] {
  return lines.map((line) => ({
    code: line.code,
    size: line.size,
    qty: Math.min(99, Math.max(1, Math.trunc(Number(line.qty)))),
  }));
}

export function stockQuery(codes: string[]): string {
  const params = new URLSearchParams();
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const code of codes) {
    if (!code || seen.has(code)) continue;
    seen.add(code);
    unique.push(code);
    if (unique.length === 50) break;
  }
  for (const code of unique) params.append('code', code);
  return params.toString();
}

export function assortmentBadge(
  product: { label?: string | null; labelFr?: string | null },
  language: 'en' | 'fr',
): string | null {
  const text = language === 'fr' ? product.labelFr || product.label : product.label;
  const trimmed = text?.trim();
  return trimmed ? trimmed : null;
}

export function cardImageOf(product: { cardImage?: string | null; imageUrl?: string | null }): string | undefined {
  return product.cardImage || product.imageUrl || undefined;
}

export function sectionLine(product: { line?: string | null }): string {
  const line = product.line?.trim();
  return line || 'More';
}
