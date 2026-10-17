import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { FolderCard, Screen } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { menuImage, NAV_MENU_KEYS, type Menu } from '@/src/lib/menus';
import { useStorefront } from '@/src/lib/storefront';
import { space } from '@/src/theme';

export default function ShopScreen() {
  const { t } = useLocale();
  const { menus } = useStorefront();
  const navMenus = NAV_MENU_KEYS.map((key) => menus.find((menu) => menu.key === key)).filter((menu): menu is Menu => !!menu);
  const menuCells: (Menu | null)[] = navMenus.length % 2 === 1 ? [...navMenus, null] : navMenus;
  const menuRows: (Menu | null)[][] = [];
  for (let index = 0; index < menuCells.length; index += 2) menuRows.push(menuCells.slice(index, index + 2));

  return (
    <Screen title={t('tabs.shop')}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.menus}>
          {menuRows.map((row, rowIndex) => (
            <View key={rowIndex} style={styles.menuRow}>
              {row.map((menu) => (
                <View key={menu?.key ?? 'filler'} style={styles.menuCell}>
                  {menu ? (
                    <FolderCard
                      name={t(`shop.${menu.key}`)}
                      imageUrl={menuImage(menu.image)}
                      onPress={() => router.push({ pathname: '/menu/[menu]', params: { menu: menu.key } })}
                    />
                  ) : null}
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.screen, paddingBottom: 40 },
  menus: { gap: space.gap },
  menuRow: { flexDirection: 'row', gap: space.gap },
  menuCell: { flex: 1 },
});
