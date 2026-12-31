import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { Image as ExpoImage } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, isUnavailableStatus } from '@/src/api/client';
import { fetchProduct } from '@/src/api/product';
import { fetchStock } from '@/src/api/stock';
import { subscribeStockNotification } from '@/src/api/stockNotify';
import { HeartButton } from '@/src/components/HeartButton';
import { BlackFridayProductDeal, LaybyProductNote } from '@/src/components/PromoBits';
import { QtyStepper } from '@/src/components/QtyStepper';
import { RemoteImage } from '@/src/components/RemoteImage';
import { SizePicker } from '@/src/components/SizePicker';
import { EmptyState, ErrorState, PressableScale, Screen } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { useAuth } from '@/src/lib/auth';
import { useBag } from '@/src/lib/bag';
import { categoryName } from '@/src/lib/categories';
import { IMAGE_WIDTH, sizedImage } from '@/src/lib/images';
import { useContentWidth } from '@/src/lib/layout';
import { goBack } from '@/src/lib/navigation';
import {
  isProductGone,
  liveComingSoon,
  liveProductCover,
  liveProductDescription,
  liveProductImages,
  liveProductName,
  liveProductPrice,
} from '@/src/lib/productLive';
import { displaySizeLabel, isShoeSizeRun, marketShoeSize } from '@/src/lib/shoeSizes';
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
import { useStorefront } from '@/src/lib/storefront';
import { assortmentBadge, localText } from '@/src/lib/storefrontDoc';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { useToast } from '@/src/lib/toast';
import { useWishlist, useWishlistActions } from '@/src/lib/wishlist';
import { fonts, space } from '@/src/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ProductScreen() {
  const { formatShelfMoney, market, t } = useLocale();
  const { colors } = useTheme();
  const styles = useStyles();
  const language = market === 'eu' ? 'fr' : 'en';
  const { user } = useAuth();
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

  // Coming soon stock alert state
  const [notifyEmail, setNotifyEmail] = useState(user?.email ?? '');
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [notifyState, setNotifyState] = useState<'idle' | 'saved' | 'already'>('idle');
  const [notifyError, setNotifyError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.email) setNotifyEmail((cur) => cur || user.email || '');
  }, [user?.email]);

  useEffect(() => {
    setNotifyState('idle');
    setNotifyError(null);
  }, [code]);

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
    toast.show('Added to bag', {
      icon: 'bag-check-outline',
      action: { label: 'View bag', onPress: () => router.navigate('/(tabs)/bag') },
    });
  };

  const submitNotify = async () => {
    if (notifyBusy) return;
    const cleanEmail = notifyEmail.trim();
    const targetEmail = cleanEmail || user?.email?.trim() || '';
    if (!EMAIL_RE.test(targetEmail)) {
      setNotifyError(t('product.notifyInvalidEmail'));
      return;
    }
    setNotifyBusy(true);
    setNotifyError(null);
    try {
      const res = await subscribeStockNotification({
        email: targetEmail,
        productCode: code,
        productName: name || code,
      });
      setNotifyState(res.alreadySubscribed ? 'already' : 'saved');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      setNotifyError(err instanceof ApiError ? err.message : "Couldn't save your alert. Try again.");
    } finally {
      setNotifyBusy(false);
    }
  };

  const line = stockLine(soldOut ? 0 : stockCount);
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

  // Build size labels: assortment labels take priority, then Namibian UK shoe sizes when in NA market.
  const isShoes = useMemo(() => isShoeSizeRun(sizes), [sizes]);
  const sizeLabels = useMemo(() => {
    const base = product.data ? assortmentSizeLabels(product.data) : {};
    const out: Record<string, string> = { ...base };
    for (const s of sizes) {
      if (!out[s.size]) {
        const mapped = displaySizeLabel(s.size, market);
        if (mapped !== s.size) out[s.size] = mapped;
      }
    }
    return out;
  }, [market, product.data, sizes]);
  const selectedShoeHint = selected ? marketShoeSize(selected.size, market) : null;

  const noteLabel = product.data ? packNoteLabel(product.data, language) : stored ? packNoteLabel(stored, language) : null;
  const packNote = pack ? (noteLabel ? t('product.packNote', { label: noteLabel }) : t('product.packNoteGeneric')) : null;
  const needsSize = !comingSoon && !soldOut && !oneSize && sizes.length > 1 && !selected;
  const heroHeight = Math.min(Math.round(width * 0.96), 410);
  const ctaPrice = unitPrice != null ? formatShelfMoney(unitPrice * qty) : null;

  if (gone) {
    return (
      <Screen title={categoryTitle} back right={saved ? <HeartButton code={code} id={product.data?.id} name={name} /> : null}>
        <EmptyState
          icon={saved ? 'heart-dislike-outline' : 'bag-handle-outline'}
          message={saved ? 'This item from your wishlist is no longer sold.' : 'This product is no longer available.'}
          action={saved ? 'Remove from wishlist' : 'Browse shop'}
          onPress={saved ? () => removeWithUndo(code) : () => router.navigate('/(tabs)/shop')}
        />
      </Screen>
    );
  }

  if (product.isError && !stored) {
    return (
      <Screen title={categoryTitle} back>
        <ErrorState message="Can't load the shop" onRetry={() => product.refetch()} />
      </Screen>
    );
  }

  if (product.isPending && !stored) {
    return (
      <Screen title={categoryTitle} back>
        <View>
          <View style={[styles.skelImage, { width, height: heroHeight }]} />
          <View style={styles.skelLine} />
          <View style={[styles.skelLine, styles.skelShort]} />
        </View>
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {/* Full-bleed studio hero with floating translucent glass navigation */}
        <View style={[styles.studio, { height: heroHeight + insets.top }]}>
          <View style={[styles.floatNav, { top: Math.max(insets.top + 8, 14) }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              onPress={goBack}
              style={({ pressed }) => [styles.glassBtn, pressed && styles.pressed]}>
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </Pressable>
            <View style={styles.glassBtn}>
              <HeartButton code={code} id={product.data?.id} name={name} />
            </View>
          </View>

          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(event) => {
              setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
            }}>
            {images.length > 0 ? (
              images.map((uri, slideIndex) => (
                <View key={uri} style={[styles.slide, { width, height: heroHeight + insets.top, paddingTop: insets.top + 28 }]}>
                  <RemoteImage
                    uri={sizedImage(uri, IMAGE_WIDTH.full)}
                    placeholder={slideIndex === 0 && stored?.cardImage ? { uri: sizedImage(stored.cardImage, IMAGE_WIDTH.card) } : undefined}
                    placeholderContentFit="contain"
                    priority={slideIndex === 0 ? 'high' : 'normal'}
                    style={styles.slideImg}
                    contentFit="contain"
                    cachePolicy="memory-disk"
                    transition={150}
                  />
                </View>
              ))
            ) : (
              <View style={{ width, height: heroHeight + insets.top }} />
            )}
          </ScrollView>

          {comingSoon ? (
            <View style={styles.floatPill}>
              <Text style={styles.floatPillText}>{t('product.comingSoon')}</Text>
            </View>
          ) : null}

          {images.length > 1 ? (
            <View style={styles.pagePill}>
              <Text style={styles.pagePillText}>
                {Math.min(index + 1, images.length)} / {images.length}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Minimal editorial product sheet */}
        <View style={styles.sheet}>
          <Text style={styles.kicker}>
            {categoryTitle}
            {lineName && lineName.toLowerCase() !== categoryTitle.toLowerCase() ? ` · ${lineName}` : ''}
          </Text>
          <Text style={styles.title}>{name}</Text>

          <View style={styles.priceLine}>
            {unitPrice != null ? <Text style={styles.price}>{formatShelfMoney(unitPrice)}</Text> : null}
            <Text style={styles.vat}>
              {t('product.inclVat')}
              {packLabel ? ` · ${packLabel}` : ''}
            </Text>
            <Text style={styles.sku} selectable>
              {code}
            </Text>
          </View>

          {packNote ? <Text style={styles.note}>{packNote}</Text> : null}

          <BlackFridayProductDeal product={product.data} />

          {comingSoon ? (
            <View style={styles.notifySection}>
              <Text style={styles.comingNote}>{t('product.comingSoonNote')}</Text>
              <View style={styles.notifyPill}>
                <TextInput
                  value={notifyEmail}
                  onChangeText={(v) => {
                    setNotifyEmail(v);
                    if (notifyError) setNotifyError(null);
                  }}
                  placeholder={t('product.notifyPlaceholder')}
                  placeholderTextColor="#8E8E93"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!notifyBusy}
                  onSubmitEditing={() => void submitNotify()}
                  style={styles.notifyInput}
                />
                <PressableScale
                  accessibilityRole="button"
                  disabled={notifyBusy}
                  onPress={() => void submitNotify()}
                  style={[styles.notifyBtn, notifyBusy && styles.disabled]}>
                  <Ionicons name="notifications-outline" size={14} color={colors.onInverse} />
                  <Text style={styles.notifyBtnText}>
                    {notifyBusy ? t('product.notifySending') : t('product.notifyAction')}
                  </Text>
                </PressableScale>
              </View>
              {notifyError ? <Text style={styles.notifyErr}>{notifyError}</Text> : null}
              {notifyState !== 'idle' ? (
                <View style={styles.notifyOk}>
                  <View style={styles.notifyOkIcon}>
                    <Ionicons name="checkmark" size={12} color={colors.accentText} />
                  </View>
                  <Text style={styles.notifyOkText}>
                    {notifyState === 'already' ? t('product.notifyAlready') : t('product.notifySaved')}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : (
            <>
              {!oneSize && sizes.length > 0 ? (
                <View style={styles.sizeBlock}>
                  <View style={styles.sizeHeader}>
                    <Text style={styles.sizeLabel}>
                      {isShoes && market === 'na' ? t('product.selectSizeUk') : t('product.selectSizeLabel')}
                    </Text>
                    {selectedShoeHint ? (
                      <Text style={styles.sizeHint}>
                        EU {selectedShoeHint.eu} = UK {selectedShoeHint.uk}
                      </Text>
                    ) : needsSize ? (
                      <Text style={styles.sizeWarn}>{t('product.selectSize')}</Text>
                    ) : null}
                  </View>
                  <SizePicker sizes={sizes} value={size} onChange={setSize} labels={sizeLabels} />
                </View>
              ) : null}

              <Text style={[styles.stock, { color: line.tone === 'danger' ? colors.danger : colors.muted }]}>
                <Text style={line.tone === 'muted' ? styles.stockStrong : undefined}>{line.text}</Text>
              </Text>

              <LaybyProductNote product={product.data} soldOut={soldOut} />
            </>
          )}

          {description ? <Text style={styles.desc}>{description}</Text> : null}
        </View>
      </ScrollView>

      {/* Clean sticky bottom action bar */}
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        {comingSoon ? (
          <Pressable
            accessibilityRole="button"
            disabled={notifyBusy || notifyState !== 'idle'}
            onPress={() => void submitNotify()}
            style={({ pressed }) => [
              styles.ctaFull,
              notifyState !== 'idle' ? styles.ctaQuiet : styles.ctaDark,
              pressed && styles.pressed,
            ]}>
            <Ionicons
              name={notifyState !== 'idle' ? 'checkmark-circle' : 'notifications-outline'}
              size={16}
              color={notifyState !== 'idle' ? colors.accentText : colors.onInverse}
            />
            <Text style={[styles.ctaText, notifyState !== 'idle' && styles.ctaQuietText]}>
              {notifyState !== 'idle' ? t('product.notifyActive') : t('product.comingSoon')}
            </Text>
          </Pressable>
        ) : (
          <>
            {!soldOut ? <QtyStepper value={qty} max={maxQty} onChange={setQty} /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canAdd }}
              disabled={!canAdd}
              onPress={add}
              style={({ pressed }) => [
                styles.ctaFull,
                styles.ctaDark,
                !canAdd && styles.disabled,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.ctaText}>
                {soldOut ? t('product.soldOut') : ctaPrice ? `${t('product.addToBag')} · ${ctaPrice}` : t('product.addToBag')}
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { paddingBottom: 32 },
  studio: {
    backgroundColor: '#F4F4F6',
    position: 'relative',
  },
  floatNav: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  glassBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 28,
  },
  slideImg: {
    width: '100%',
    height: '100%',
  },
  floatPill: {
    position: 'absolute',
    left: 20,
    bottom: 16,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(17,17,17,0.86)',
  },
  floatPillText: {
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.onInverse,
  },
  pagePill: {
    position: 'absolute',
    right: 20,
    bottom: 16,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  pagePillText: {
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  sheet: {
    paddingHorizontal: space.screen,
    paddingTop: 20,
  },
  kicker: {
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  title: {
    marginTop: 5,
    fontFamily: fonts.bodyBold,
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: -0.4,
    color: colors.text,
  },
  priceLine: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 8,
  },
  price: {
    fontFamily: fonts.bodySemi,
    fontSize: 20,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  vat: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: colors.muted,
  },
  sku: {
    marginLeft: 'auto',
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: '#9CA3AF',
    fontVariant: ['tabular-nums'],
  },
  note: {
    marginTop: 8,
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.muted,
  },
  sizeBlock: { marginTop: 22 },
  sizeHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sizeLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 13,
    color: colors.text,
  },
  sizeHint: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.muted,
  },
  sizeWarn: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.warn,
  },
  stock: {
    marginTop: 14,
    fontFamily: fonts.body,
    fontSize: 13,
  },
  stockStrong: {
    fontFamily: fonts.bodySemi,
    color: colors.text,
  },
  notifySection: { marginTop: 16 },
  comingNote: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.muted,
  },
  notifyPill: {
    marginTop: 14,
    height: 50,
    borderRadius: 999,
    backgroundColor: '#F5F5F7',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
    paddingLeft: 16,
    paddingRight: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notifyInput: {
    flex: 1,
    height: 44,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.text,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  notifyBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: colors.inverse,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  notifyBtnText: {
    fontFamily: fonts.bodySemi,
    fontSize: 13,
    color: colors.onInverse,
  },
  notifyErr: {
    marginTop: 8,
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: colors.danger,
  },
  notifyOk: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notifyOkIcon: {
    width: 18,
    height: 18,
    borderRadius: 999,
    backgroundColor: colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifyOkText: {
    flex: 1,
    fontFamily: fonts.bodySemi,
    fontSize: 12.5,
    color: colors.accentText,
  },
  desc: {
    marginTop: 18,
    fontFamily: fonts.body,
    fontSize: 14.5,
    lineHeight: 22,
    color: colors.text,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: space.screen,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.06)',
    backgroundColor: colors.bg,
  },
  ctaFull: {
    flex: 1,
    height: 52,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaDark: {
    backgroundColor: colors.inverse,
  },
  ctaQuiet: {
    backgroundColor: '#F5F5F7',
  },
  ctaText: {
    fontFamily: fonts.bodySemi,
    fontSize: 15,
    color: colors.onInverse,
  },
  ctaQuietText: {
    color: colors.text,
  },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.75 },
  skelImage: { backgroundColor: colors.surface },
  skelLine: { height: 18, marginTop: 16, marginHorizontal: space.screen, borderRadius: 6, backgroundColor: colors.surface },
  skelShort: { width: '40%' },
}));
