import { useQuery } from '@tanstack/react-query';
import { Image as ExpoImage } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isUnavailableStatus } from '@/src/api/client';
import { fetchProduct } from '@/src/api/product';
import { fetchStock } from '@/src/api/stock';
import { HeartButton } from '@/src/components/HeartButton';
import { BlackFridayProductDeal, LaybyProductNote } from '@/src/components/PromoBits';
import { RemoteImage } from '@/src/components/RemoteImage';
import { QtyStepper } from '@/src/components/QtyStepper';
import { SizePicker } from '@/src/components/SizePicker';
import { EmptyState, ErrorState, PrimaryButton, Screen } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { useBag } from '@/src/lib/bag';
import { categoryName } from '@/src/lib/categories';
import { IMAGE_WIDTH, sizedImage } from '@/src/lib/images';
import { useContentWidth } from '@/src/lib/layout';
import {
  isProductGone,
  liveComingSoon,
  liveProductCover,
  liveProductDescription,
  liveProductImages,
  liveProductName,
  liveProductPrice,
} from '@/src/lib/productLive';
import { assortmentBadge, localText } from '@/src/lib/storefrontDoc';
import { useStorefront } from '@/src/lib/storefront';
import {
  assortmentSizeLabels,
  defaultSize,
  isOneSize,
  isPack,
  isSoldOut,
  packNoteLabel,
  productSizes,
  stockLine,
} from '@/src/lib/sizes';
import { useToast } from '@/src/lib/toast';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { useWishlist, useWishlistActions } from '@/src/lib/wishlist';
import { fonts, space } from '@/src/theme';

export default function ProductScreen() {
  const { formatMoney, market, t } = useLocale();
  const { colors } = useTheme();
  const styles = useStyles();
  const language = market === 'eu' ? 'fr' : 'en';
  const { code: raw } = useLocalSearchParams<{ code: string }>();
  const code = useMemo(() => {
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }, [raw]);
  const width = useContentWidth();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const bag = useBag();
  const { byCode, byKey } = useStorefront();
  const stored = byCode.get(code);
  const wishlist = useWishlist();
  const { removeWithUndo } = useWishlistActions();
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState<string>();
  const [qty, setQty] = useState(1);

  const product = useQuery({
    queryKey: ['product', code],
    queryFn: () => fetchProduct(code),
    staleTime: 30_000,
    retry: (count, error) => !isUnavailableStatus(error) && count < 1,
  });

  const stock = useQuery({
    queryKey: ['stock', code],
    queryFn: () => fetchStock([code]),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    enabled: false,
  });
  const refetchStock = stock.refetch;
  const refetchProduct = product.refetch;

  useFocusEffect(
    useCallback(() => {
      void refetchStock();
      void refetchProduct();
    }, [refetchProduct, refetchStock]),
  );

  const comingSoon = liveComingSoon(product.data, stored);
  const gone = isProductGone({
    code,
    live: product.data,
    stored,
    stock: stock.data,
    productUnavailable: isUnavailableStatus(product.error),
  });
  const { learnIds } = wishlist;
  useEffect(() => {
    if (product.data?.id) learnIds({ [product.data.code]: product.data.id });
  }, [learnIds, product.data]);

  const sizes = useMemo(() => {
    const live = stock.data?.stock?.[code]?.sizes;
    if (live && live.length > 0) return live;
    return product.data ? productSizes(product.data, stock.data) : [];
  }, [code, product.data, stock.data]);
  const oneSize = isOneSize(sizes);

  useEffect(() => {
    setSize((current) => (current && sizes.some((item) => item.size === current) ? current : defaultSize(sizes)));
  }, [sizes]);

  const selected = sizes.find((item) => item.size === size);
  const stockPending = !stock.data && (stock.isPending || stock.isFetching);
  const soldOut = !stockPending && isSoldOut(sizes);
  const stockCount = selected ? selected.stock : sizes.reduce((sum, item) => sum + Math.max(0, item.stock), 0);
  const maxQty = Math.max(1, Math.min(99, selected?.stock ?? 99));

  useEffect(() => {
    setQty((current) => Math.min(current, maxQty));
  }, [maxQty]);

  const images = useMemo(() => liveProductImages(product.data, stored), [product.data, stored]);

  useEffect(() => {
    setIndex(0);
  }, [code]);

  useEffect(() => {
    const urls = images
      .slice(0, 4)
      .map((u) => sizedImage(u, IMAGE_WIDTH.full))
      .filter((u): u is string => Boolean(u));
    if (urls.length > 0) void ExpoImage.prefetch(urls).catch(() => {});
  }, [images]);

  const canAdd = !!(product.data || stored) && !gone && !comingSoon && !soldOut && !!selected && selected.stock > 0;
  const unitPrice = liveProductPrice(product.data, stored);
  const name = liveProductName(product.data, stored);
  const description = liveProductDescription(product.data, language);

  const add = () => {
    if ((!product.data && !stored) || !selected || !canAdd) return;
    bag.add({
      id: product.data?.id,
      code,
      size: selected.size,
      name: name || code,
      imageUrl: liveProductCover(product.data, stored) ?? '',
      price: unitPrice ?? 0,
      qty,
    });
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toast.show('Added to bag', { icon: 'bag-check-outline', action: { label: 'View bag', onPress: () => router.navigate('/(tabs)/bag') } });
  };

  const line = comingSoon && soldOut ? { text: t('product.comingSoonNote'), tone: 'muted' as const } : stockLine(soldOut ? 0 : stockCount);
  const pack = (product.data ? isPack(product.data) : false) || Boolean(stored?.isPack);
  const saved = wishlist.has(code);
  const packLabel = product.data
    ? assortmentBadge(product.data, language)
    : stored
      ? assortmentBadge(stored, language)
      : null;
  const lineName = product.data?.line || stored?.line;
  const categorySlug = product.data?.category || stored?.category;
  const categoryTitle = categorySlug
    ? localText(byKey.get(categorySlug)?.title, language) || categoryName(categorySlug, language)
    : t('product.product');
  const sizeLabels = product.data ? assortmentSizeLabels(product.data) : {};
  // Same sentence as the website product page; the generic line only when the pack is not described.
  const noteLabel = product.data ? packNoteLabel(product.data, language) : stored ? packNoteLabel(stored, language) : null;
  const packNote = pack ? (noteLabel ? t('product.packNote', { label: noteLabel }) : t('product.packNoteGeneric')) : null;
  const needsSize = !comingSoon && !soldOut && !oneSize && sizes.length > 1 && !selected;

  return (
    <Screen
      title={categoryTitle}
      back
      right={gone && !saved ? null : <HeartButton code={code} id={product.data?.id} name={name} />}>
      {gone ? (
        <EmptyState
          icon={saved ? 'heart-dislike-outline' : 'bag-handle-outline'}
          message={saved ? 'This item from your wishlist is no longer sold.' : 'This product is no longer available.'}
          action={saved ? 'Remove from wishlist' : 'Browse shop'}
          onPress={saved ? () => removeWithUndo(code) : () => router.navigate('/(tabs)/shop')}
        />
      ) : product.isError && !stored ? (
        <ErrorState message="Can't load the shop" onRetry={() => product.refetch()} />
      ) : product.isPending && !stored ? (
        <View>
          <View style={[styles.skelImage, { width, height: width }]} />
          <View style={styles.skelLine} />
          <View style={[styles.skelLine, styles.skelShort]} />
        </View>
      ) : product.data || stored ? (
        <>
          <ScrollView contentContainerStyle={styles.body}>
            <View style={styles.gallery}>
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={(event) => {
                  setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
                }}>
                {images.length > 0 ? (
                  images.map((uri, slideIndex) => (
                    <RemoteImage
                      key={uri}
                      uri={sizedImage(uri, IMAGE_WIDTH.full)}
                      placeholder={slideIndex === 0 && stored?.cardImage ? { uri: sizedImage(stored.cardImage, IMAGE_WIDTH.card) } : undefined}
                      placeholderContentFit="contain"
                      priority={slideIndex === 0 ? 'high' : 'normal'}
                      style={{ width, height: width }}
                      contentFit="contain"
                      cachePolicy="memory-disk"
                      transition={150}
                    />
                  ))
                ) : (
                  <View style={{ width, height: width }} />
                )}
              </ScrollView>
              {images.length > 1 ? (
                <View style={styles.dots}>
                  {images.map((uri, i) => (
                    <View key={uri} style={[styles.dot, i === index && styles.dotOn]} />
                  ))}
                </View>
              ) : null}
            </View>
            <Text style={styles.eyebrow}>{lineName || categoryTitle}</Text>
            <Text style={styles.title}>{name}</Text>
            <Text style={styles.code} selectable>
              {code}
            </Text>
            <View style={styles.priceRow}>
              {unitPrice != null ? <Text style={styles.price}>{formatMoney(unitPrice)}</Text> : null}
              {comingSoon ? (
                <View style={[styles.pill, styles.comingPill]}>
                  <Text style={styles.comingPillText}>{t('product.comingSoon')}</Text>
                </View>
              ) : packLabel ? (
                <View style={styles.pill}>
                  <Text style={styles.pillText}>{packLabel}</Text>
                </View>
              ) : null}
            </View>
            {packNote ? <Text style={styles.note}>{packNote}</Text> : null}
            <View style={styles.promo}>
              <BlackFridayProductDeal product={product.data} />
            </View>
            {!comingSoon && !oneSize && sizes.length > 0 ? (
              <View style={styles.sizeBlock}>
                <View style={styles.sizeHeader}>
                  <Text style={styles.sizeLabel}>{t('common.size').toUpperCase()}</Text>
                  {needsSize ? <Text style={styles.sizeHint}>{t('product.selectSize')}</Text> : null}
                </View>
                <SizePicker sizes={sizes} value={size} onChange={setSize} labels={sizeLabels} />
              </View>
            ) : null}
            <Text style={[styles.stock, { color: colors[line.tone] }]}>{line.text}</Text>
            <View style={styles.promo}>
              <LaybyProductNote product={product.data} soldOut={soldOut || comingSoon} />
            </View>
            {description ? <Text style={styles.desc}>{description}</Text> : null}
          </ScrollView>
          <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            {!soldOut && !comingSoon ? <QtyStepper value={qty} max={maxQty} onChange={setQty} /> : null}
            <View style={styles.grow}>
              <PrimaryButton
                label={comingSoon ? t('product.comingSoon') : soldOut ? t('product.soldOut') : t('product.addToBag')}
                disabled={!canAdd}
                onPress={add}
              />
            </View>
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  body: { paddingBottom: 24 },
  gallery: { backgroundColor: colors.imageWell },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.18)' },
  dotOn: { backgroundColor: colors.accent },
  eyebrow: {
    marginTop: 16,
    paddingHorizontal: space.screen,
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.accentText,
  },
  title: {
    paddingHorizontal: space.screen,
    marginTop: 6,
    fontFamily: fonts.bodySemi,
    fontSize: 22,
    lineHeight: 28,
    color: colors.text,
  },
  code: {
    paddingHorizontal: space.screen,
    marginTop: 4,
    fontFamily: fonts.body,
    fontSize: 12,
    letterSpacing: 0.4,
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: space.screen,
    marginTop: 10,
  },
  price: {
    fontFamily: fonts.bodyBold,
    fontSize: 22,
    color: colors.accentText,
    fontVariant: ['tabular-nums'],
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  comingPill: {
    backgroundColor: colors.inverse,
  },
  pillText: {
    fontFamily: fonts.displayBold,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.onAccent,
  },
  comingPillText: {
    fontFamily: fonts.displayBold,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.onDark,
  },
  promo: { paddingHorizontal: space.screen },
  note: { paddingHorizontal: space.screen, marginTop: 8, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted },
  sizeBlock: { paddingHorizontal: space.screen, marginTop: 20 },
  sizeHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 },
  sizeLabel: {
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 0.6,
    color: colors.muted,
  },
  sizeHint: { fontFamily: fonts.body, fontSize: 12, color: colors.warn },
  stock: { paddingHorizontal: space.screen, marginTop: 12, fontFamily: fonts.body, fontSize: 13 },
  desc: { paddingHorizontal: space.screen, marginTop: 16, fontFamily: fonts.body, fontSize: 15, color: colors.text, lineHeight: 22 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: space.screen,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  grow: { flex: 1 },
  skelImage: { backgroundColor: colors.surface },
  skelLine: { height: 18, marginTop: 16, marginHorizontal: space.screen, borderRadius: 6, backgroundColor: colors.surface },
  skelShort: { width: '40%' },
}));
