import { apiFetch, isRouteMissing } from '@/src/api/client';
import type { CatalogPage, CatalogQuery, Folder, FoldersResponse, NavResponse, Product } from '@/src/api/types';

export function visibleProduct(product: Product): boolean {
  return (product.available !== false || product.comingSoon === true) && product.code !== 'DPO-TEST' && !!(product.cardImage || product.imageUrl);
}

export function normalizeProduct(product: Product): Product {
  const assortment = product.assortment;
  return {
    ...product,
    label: product.label ?? assortment?.label ?? null,
    labelFr: product.labelFr ?? assortment?.labelFr ?? null,
    isPack: product.isPack ?? assortment?.isPack ?? false,
    pairCount: product.pairCount ?? assortment?.pairCount ?? null,
    packLabel: product.packLabel ?? assortment?.label ?? null,
    cardImage: product.cardImage || product.imageUrl,
    line: product.line ?? null,
  };
}

export function sizeFacets(sizes: CatalogPage['facets']['sizes']): { slug: string; name: string }[] {
  return (sizes ?? []).map((item) =>
    typeof item === 'string' ? { slug: item, name: item } : { slug: item.slug, name: item.name },
  );
}

function queryString(params: CatalogQuery): string {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.cat) search.set('cat', params.cat);
  if (params.sub) search.set('sub', params.sub);
  if (params.group) search.set('group', params.group);
  if (params.size) search.set('size', params.size);
  if (params.audience) search.set('audience', params.audience);
  if (params.max != null) search.set('max', String(params.max));
  search.set('page', String(params.page ?? 1));
  search.set('pageSize', String(params.pageSize ?? 24));
  return search.toString();
}

export async function fetchCatalog(params: CatalogQuery): Promise<CatalogPage> {
  const page = await apiFetch<CatalogPage>(`/api/catalog?${queryString(params)}`);
  return {
    ...page,
    products: (page.products ?? []).map(normalizeProduct).filter(visibleProduct),
  };
}

/**
 * Website folders are already curated per audience (Woman → Lifestyle) and few products carry an audience tag,
 * so inside a folder the audience only narrows it when that leaves something. Subcategories stay strict.
 */
export async function fetchFolderCatalog(params: CatalogQuery): Promise<CatalogPage> {
  const page = await fetchCatalog(params);
  if (!params.audience || !params.group || page.total > 0) return page;
  const { audience: _audience, ...rest } = params;
  return fetchCatalog(rest);
}

export async function fetchNav(): Promise<NavResponse> {
  return apiFetch<NavResponse>('/api/catalog/nav');
}

/** Folder keys built from catalog `sub` facets while /api/catalog/folders is not deployed. */
const SUB_PREFIX = 'sub:';
/** Folder keys that stand for a text search inside the category, e.g. the website's "Polyester" team tile. */
const SEARCH_PREFIX = 'q:';
/** Folder key for the whole category: its root folders, or every product when opened as a leaf. */
export const ALL_FOLDER = 'all';

export function isSubFolder(key: string): boolean {
  return key.startsWith(SUB_PREFIX);
}

export function isSearchFolder(key: string): boolean {
  return key.startsWith(SEARCH_PREFIX);
}

/** `sub:<slug>` for a whole subcategory, `sub:<slug>@<group>` for a subcategory inside a group (Jackets → Hoodies). */
export function subFolderKey(sub: string, group?: string): string {
  return group ? `${SUB_PREFIX}${sub}@${group}` : `${SUB_PREFIX}${sub}`;
}

export function searchFolderKey(q: string): string {
  return `${SEARCH_PREFIX}${q}`;
}

export function folderProductQuery(
  cat: string,
  key?: string,
  audience?: string,
): Pick<CatalogQuery, 'cat' | 'group' | 'sub' | 'q' | 'audience'> {
  const base = audience ? { cat, audience } : { cat };
  if (!key || key === ALL_FOLDER) return base;
  if (isSubFolder(key)) {
    const [sub, group] = key.slice(SUB_PREFIX.length).split('@');
    return group ? { ...base, sub, group } : { ...base, sub };
  }
  if (isSearchFolder(key)) return { ...base, q: key.slice(SEARCH_PREFIX.length) };
  return { ...base, group: key };
}

/** The website's names for the catalog's base product groups. */
const BASE_GROUP_NAMES: Record<string, string> = {
  shirts: 'Shirts',
  jackets: 'Jackets',
  shorts: 'Shorts',
  pants: 'Pants',
  dresses: 'Dresses',
  skirts: 'Skirts',
  bras: 'Sports Bras',
  shoes: 'Shoes',
  accessories: 'Accessories',
  equipment: 'Equipment',
  swimwear: 'Swimwear',
};

/** Base groups open their subcategories as folders on the website, e.g. Jackets → Hoodies, Jackets. */
export function isBaseGroup(key: string | undefined): key is string {
  return !!key && key in BASE_GROUP_NAMES;
}

/** Each sport's root also lists its teamwear lines, which live in the Sportswear teamwear tree. */
const TEAMWEAR_BRANCH: Record<string, string> = {
  football: 'tw-football',
  basketball: 'tw-basketball',
  rugby: 'tw-rugby',
  cricket: 'tw-cricket',
  swimming: 'tw-swimming',
};

/** "Shop by type" on a category hub: the base groups under the website's names, without the "More" bucket. */
export async function fetchHubTypes(cat: string): Promise<Folder[]> {
  const folders = await fetchFolders(cat);
  return folders
    .filter((folder) => folder.key !== 'general')
    .map((folder) => (BASE_GROUP_NAMES[folder.key] ? { ...folder, name: BASE_GROUP_NAMES[folder.key] } : folder));
}

/** Folders shown inside a folder, organised the way the website organises them. */
export async function fetchSiteFolders(cat: string, key?: string, _audience?: string): Promise<Folder[]> {
  if (!key || key === ALL_FOLDER) {
    const types = await fetchHubTypes(cat);
    const branch = TEAMWEAR_BRANCH[cat];
    if (!branch) return types;
    const teamwear = await fetchFolders('sportswear', branch);
    return [...types, ...teamwear.map((folder) => ({ ...folder, cat: 'sportswear' }))];
  }
  return fetchFolders(cat, key);
}

export async function fetchFolders(cat: string, group?: string): Promise<Folder[]> {
  if (group === ALL_FOLDER) group = undefined;
  if (group && (isSubFolder(group) || isSearchFolder(group))) return [];
  const search = new URLSearchParams({ cat });
  if (group) search.set('group', group);
  try {
    const data = await apiFetch<FoldersResponse>(`/api/catalog/folders?${search.toString()}`);
    return (data.folders ?? []).filter((folder) => folder.count > 0);
  } catch (error) {
    if (!isRouteMissing(error)) throw error;
    return [];
  }
}
