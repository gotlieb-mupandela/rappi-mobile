import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { FolderProducts } from '@/src/components/FolderProducts';
import { NodeGrid, nodeChildren } from '@/src/components/MenuGrid';
import { EmptyState, ErrorState, PathTrail, Screen, SkeletonGrid } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { goBack } from '@/src/lib/navigation';
import { ancestorChain, catalogQueryFromTarget, localText } from '@/src/lib/storefrontDoc';
import { useStorefront } from '@/src/lib/storefront';
import { space } from '@/src/theme';

export default function MenuScreen() {
  const params = useLocalSearchParams<{ menu: string }>();
  const { market } = useLocale();
  const { doc, byKey, isPending, refetch } = useStorefront();
  const language = market === 'eu' ? 'fr' : 'en';
  const node = byKey.get(params.menu);
  const children = nodeChildren(byKey, node);
  const chain = ancestorChain(byKey, params.menu);

  if (isPending) {
    return (
      <Screen title="Shop" back>
        <SkeletonGrid />
      </Screen>
    );
  }

  if (!doc) {
    return (
      <Screen title="Shop" back>
        <ErrorState message="Can't load the shop" onRetry={() => void refetch()} />
      </Screen>
    );
  }

  if (!node) {
    return (
      <Screen title="Shop" back>
        <EmptyState message="This page isn't available." action="Back" onPress={goBack} />
      </Screen>
    );
  }

  if (children.length === 0) {
    const query = catalogQueryFromTarget(node.target);
    return (
      <Screen title={localText(node.title, language)} back>
        <FolderProducts query={query} byLine={!!query.group || !!query.sub} emptyAction={{ label: 'Back', onPress: goBack }} />
      </Screen>
    );
  }

  const crumbs = chain.map((step) => localText(step.title, language));
  const parts = crumbs.map((label, index) => {
    const pops = crumbs.length - 1 - index;
    return {
      label,
      onPress: pops > 0 ? () => (router.canDismiss() ? router.dismiss(pops) : router.back()) : undefined,
    };
  });

  return (
    <Screen title={localText(node.title, language)} back>
      <PathTrail parts={parts} />
      <ScrollView contentContainerStyle={styles.content}>
        <NodeGrid nodes={children} language={language} doc={doc} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.screen, paddingBottom: 40 },
});
