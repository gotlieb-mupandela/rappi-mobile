import { ScrollView, StyleSheet, View } from 'react-native';

import { FolderCard, ErrorState, Screen, SkeletonGrid } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { openStoreNode } from '@/src/lib/openStorefront';
import { localText, nodeCover, type StoreNode } from '@/src/lib/storefrontDoc';
import { useStorefront } from '@/src/lib/storefront';
import { space } from '@/src/theme';

export default function ShopScreen() {
  const { market, t } = useLocale();
  const { doc, byKey, menus, isPending, isError, refetch } = useStorefront();
  const language = market === 'eu' ? 'fr' : 'en';
  const menuCells: (StoreNode | null)[] = menus.length % 2 === 1 ? [...menus, null] : menus;
  const menuRows: (StoreNode | null)[][] = [];
  for (let index = 0; index < menuCells.length; index += 2) menuRows.push(menuCells.slice(index, index + 2));

  return (
    <Screen title={t('tabs.shop')}>
      {isPending ? (
        <SkeletonGrid count={4} />
      ) : isError || !doc ? (
        <ErrorState message="Can't load the shop" onRetry={() => void refetch()} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.menus}>
            {menuRows.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.menuRow}>
                {row.map((menu) => (
                  <View key={menu?.key ?? 'filler'} style={styles.menuCell}>
                    {menu ? (
                      <FolderCard
                        name={localText(menu.title, language)}
                        imageUrl={nodeCover(byKey, menu)}
                        onPress={() => openStoreNode(doc, menu, language)}
                      />
                    ) : null}
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.screen, paddingBottom: 40 },
  menus: { gap: space.gap },
  menuRow: { flexDirection: 'row', gap: space.gap },
  menuCell: { flex: 1 },
});
