import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';

import { usePromos, type Deal, type DealGroup } from '@/src/api/promos';
import { Chip, EmptyState, ErrorState, Screen, SkeletonGrid } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { IMAGE_WIDTH, sizedImage } from '@/src/lib/images';
import { cardImageOf } from '@/src/lib/storefrontDoc';
import { makeStyles } from '@/src/lib/theme';
import { fonts, radius, space } from '@/src/theme';

const INK = '#0c110b';
const LIME = '#5eff38';
const GROUPS: (DealGroup | 'all')[] = ['all', 'shoes', 'swim', 'clothing', 'equipment', 'kids', 'teams'];

/** The website's /black-friday page: every deal, filterable, each opening its product. */
export default function DealsScreen() {
  const { t, formatMoney } = useLocale();
  const styles = useStyles();
  const promos = usePromos();
  const [group, setGroup] = useState<DealGroup | 'all'>('all');
  const bf = promos.data?.blackFriday;
  const deals = promos.blackFridayLive ? (bf?.deals ?? []) : [];
  const shown = group === 'all' ? deals : deals.filter((d) => d.group === group);

  const header = (
    <View>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>{bf ? t('deals.eyebrow', { dates: bf.dates }).toUpperCase() : ' '}</Text>
        <Text style={styles.heading}>
          BLACK FRIDAY <Text style={{ color: LIME }}>DEALS</Text>
        </Text>
        <Text style={styles.intro}>{t('deals.intro')}</Text>
        {(['step1', 'step2', 'step3', 'step4'] as const).map((key, i) => (
          <View key={key} style={styles.step}>
            <Text style={styles.stepNo}>{i + 1}</Text>
            <Text style={styles.stepText}>{t(`deals.${key}`)}</Text>
          </View>
        ))}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {GROUPS.map((g) => {
          const n = g === 'all' ? deals.length : deals.filter((d) => d.group === g).length;
          if (!n) return null;
          return <Chip key={g} label={`${t(`deals.${g}`)} · ${n}`} selected={group === g} onPress={() => setGroup(g)} />;
        })}
      </ScrollView>
    </View>
  );

  return (
    <Screen title={t('deals.title')} back>
      {promos.isPending ? (
        <SkeletonGrid count={6} />
      ) : promos.isError ? (
        <ErrorState message="Can't load the deals" onRetry={() => promos.refetch()} />
      ) : !promos.blackFridayLive ? (
        <EmptyState icon="pricetags-outline" message={t('deals.ended')} action={t('bag.browse')} onPress={() => router.navigate('/(tabs)/shop')} />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(d) => d.code}
          numColumns={2}
          ListHeaderComponent={header}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.list}
          refreshing={promos.isRefetching}
          onRefresh={() => promos.refetch()}
          renderItem={({ item }) => <DealCard deal={item} price={formatMoney(item.price)} soldOut={t('deals.soldOut')} />}
          ListFooterComponent={<Text style={styles.fine}>{t('deals.fine')}</Text>}
        />
      )}
    </Screen>
  );
}

function DealCard({ deal, price, soldOut }: { deal: Deal; price: string; soldOut: string }) {
  const styles = useStyles();
  const image = deal.image ?? sizedImage(cardImageOf(deal.product), IMAGE_WIDTH.card);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${deal.title}, ${deal.offer}, ${price}`}
      onPress={() => router.push({ pathname: '/product/[code]', params: { code: deal.code } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.well}>
        {image ? <Image source={{ uri: image }} style={[styles.image, !deal.inStock && styles.faded]} contentFit="contain" transition={200} /> : null}
        <Text style={styles.badge}>{deal.label.toUpperCase()}</Text>
      </View>
      <Text style={styles.title} numberOfLines={2}>
        {deal.title}
      </Text>
      <Text style={styles.offer} numberOfLines={2}>
        {deal.offer}
      </Text>
      <Text style={styles.price}>{deal.inStock ? price : soldOut}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  list: { paddingBottom: 32, gap: space.gap },
  row: { gap: space.gap, paddingHorizontal: space.screen },
  hero: { backgroundColor: INK, padding: space.screen, paddingVertical: 24, gap: 8 },
  eyebrow: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.8, color: LIME },
  heading: { fontFamily: fonts.displayBold, fontSize: 44, lineHeight: 44, color: '#ffffff' },
  intro: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: 'rgba(255,255,255,0.8)', marginBottom: 6 },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  stepNo: { fontFamily: fonts.bodyBold, fontSize: 14, color: LIME },
  stepText: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: 'rgba(255,255,255,0.88)' },
  filters: { gap: 8, paddingHorizontal: space.screen, paddingVertical: 14 },
  card: { flex: 1, maxWidth: '50%', gap: 4 },
  pressed: { opacity: 0.85 },
  well: { aspectRatio: 1, borderRadius: radius.card, backgroundColor: colors.photo, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  image: { width: '82%', height: '82%' },
  faded: { opacity: 0.4 },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: LIME,
    color: INK,
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 0.5,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  title: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text, marginTop: 4 },
  offer: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, color: colors.accentText },
  price: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  fine: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.muted, paddingHorizontal: space.screen, paddingTop: 12 },
}));
