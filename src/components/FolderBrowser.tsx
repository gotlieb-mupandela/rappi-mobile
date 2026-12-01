import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { fetchSiteFolders, folderProductQuery, isSubFolder } from '@/src/api/catalog';
import type { Folder } from '@/src/api/types';
import { FolderProducts } from '@/src/components/FolderProducts';
import { EmptyState, ErrorState, FolderCard, PathTrail, Screen, SkeletonGrid } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { categoryName } from '@/src/lib/categories';
import { goBack } from '@/src/lib/navigation';
import { catalogQueryFromTarget } from '@/src/lib/storefrontDoc';
import { space } from '@/src/theme';

export type TrailStep = { key: string; name: string };

export function parseTrail(raw: string | string[] | undefined): TrailStep[] {
  if (typeof raw !== 'string' || !raw) return [];
  try {
    const parsed = JSON.parse(raw) as TrailStep[];
    return Array.isArray(parsed) ? parsed.filter((step) => step && typeof step.key === 'string' && typeof step.name === 'string') : [];
  } catch {
    return [];
  }
}

export function parseCrumbs(raw: string | string[] | undefined): string[] | undefined {
  if (typeof raw !== 'string' || !raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((label): label is string => typeof label === 'string') : undefined;
  } catch {
    return undefined;
  }
}

type OpenFolder = {
  cat: string;
  folder: string;
  name: string;
  audience?: string;
  /** Labels of the screens already on the stack before this folder, one per screen. */
  crumbs?: string[];
  trail?: TrailStep[];
  leaf?: boolean;
};

export function openCatalogFolder({ cat, folder, name, audience, crumbs, trail = [], leaf = false }: OpenFolder) {
  router.push({
    pathname: '/category/[slug]/[group]',
    params: {
      slug: cat,
      group: folder,
      trail: JSON.stringify([...trail, { key: folder, name }]),
      leaf: leaf ? '1' : '0',
      ...(audience ? { audience } : {}),
      ...(crumbs ? { crumbs: JSON.stringify(crumbs) } : {}),
    },
  });
}

type Props = {
  slug: string;
  /** Folders from the category root down to and including the current one. */
  trail: TrailStep[];
  /** True when the parent already said this folder has no children. */
  leaf: boolean;
  audience?: string;
  /** Breadcrumb labels for the screens before `trail`; defaults to the category name. */
  crumbs?: string[];
  /** Site path from a storefront node. Product pages use this instead of rebuilding a slug. */
  target?: string;
  title?: string;
};

export function FolderBrowser({ slug, trail, leaf, audience, crumbs, target, title: titleOverride }: Props) {
  const { folderName, market } = useLocale();
  const language = market === 'eu' ? 'fr' : 'en';
  const current = trail[trail.length - 1];
  const title = titleOverride || (current ? folderName(current.key, current.name) : categoryName(slug, language));
  const listing = target ? catalogQueryFromTarget(target) : null;
  const rootCrumbs = crumbs ?? [categoryName(slug, language)];

  const folders = useQuery({
    queryKey: ['site-folders', slug, current?.key ?? null, audience ?? null],
    queryFn: () => fetchSiteFolders(slug, current?.key, audience),
    enabled: !listing && !leaf,
    staleTime: 60_000,
  });
  const visibleFolders = folders.data;

  const labels = [...rootCrumbs, ...trail.map((step) => folderName(step.key, step.name))];
  const parts = labels.map((label, index) => {
    const pops = labels.length - 1 - index;
    return {
      label,
      onPress: pops > 0 ? () => (router.canDismiss() ? router.dismiss(pops) : router.back()) : undefined,
    };
  });

  const openFolder = (folder: Folder) =>
    openCatalogFolder({
      cat: folder.cat ?? slug,
      folder: folder.key,
      name: folderName(folder.key, folder.name),
      audience,
      crumbs,
      trail,
      leaf: false,
    });

  const back = { label: 'Back', onPress: goBack };
  const productQuery = listing ?? folderProductQuery(slug, current?.key, audience);
  const showProducts = !!listing || leaf || (folders.data && folders.data.length === 0);
  const cells: (Folder | null)[] = visibleFolders
    ? visibleFolders.length % 2 === 1
      ? [...visibleFolders, null]
      : visibleFolders
    : [];

  return (
    <Screen title={title} back>
      {listing ? null : <PathTrail parts={parts} />}
      {showProducts ? (
        <FolderProducts
          query={productQuery}
          byLine={listing ? !!listing.group || !!listing.sub : !!current && isSubFolder(current.key)}
          emptyAction={back}
        />
      ) : folders.isPending ? (
        <SkeletonGrid />
      ) : folders.isError && !folders.data ? (
        <ErrorState message="Can't load the shop" onRetry={() => folders.refetch()} />
      ) : folders.data ? (
        <FlatList
          data={cells}
          keyExtractor={(item) => item?.key ?? 'filler'}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.list}
          refreshing={folders.isRefetching}
          onRefresh={() => folders.refetch()}
          renderItem={({ item }) => (
            <View style={styles.cell}>
              {item ? (
                <FolderCard
                  name={folderName(item.key, item.name)}
                  imageUrl={item.imageUrl}
                  onPress={() => openFolder(item)}
                />
              ) : null}
            </View>
          )}
          ListEmptyComponent={<EmptyState message="Nothing here right now." action="Back" onPress={goBack} />}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.screen, gap: space.gap },
  row: { gap: space.gap },
  cell: { flex: 1 },
});
