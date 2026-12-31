import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import { openSitePage } from '@/src/api/account';
import { OPENING } from '@/src/api/opening';
import { usePromos } from '@/src/api/promos';
import type { Product } from '@/src/api/types';
import { NewYearCard } from '@/src/components/NewYearCard';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { LAYBY, laybyPlan } from '@/src/lib/layby';
import { makeStyles } from '@/src/lib/theme';
import { fonts, radius } from '@/src/theme';

/** Website colours for Black Friday: near-black with lime. */
const INK = '#0c110b';
const LIME = '#5eff38';
/** Namibian VAT, added at checkout on top of the shelf price. */
const NA_VAT = 0.15;

/** Saved by the opening screen once the customer has their coupon. */
export const OPENING_CODE_KEY = 'rappi.opening.coupon';
let openingShownThisLaunch = false;

/** The website's store-opening pop-up: once per app launch, 2.5 s after Home opens, until the end of January. */
export function OpeningPopup() {
  const { t } = useLocale();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    if (openingShownThisLaunch || Date.now() >= OPENING.PROMO_ENDS_AT) return;
    const timer = setTimeout(() => {
      openingShownThisLaunch = true;
      void AsyncStorage.getItem(OPENING_CODE_KEY)
        .catch(() => null)
        .then((saved) => {
          setCode(saved);
          setOpen(true);
        });
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  const go = () => {
    setOpen(false);
    router.push('/opening');
  };

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <Pressable style={styles.scrim} onPress={() => setOpen(false)} accessibilityLabel={t('common.close')} />
      <View style={styles.popup} accessibilityViewIsModal>
        <Pressable onPress={() => setOpen(false)} hitSlop={12} style={styles.popupClose} accessibilityRole="button" accessibilityLabel={t('common.close')}>
          <Ionicons name="close" size={22} color="#ffffff" />
        </Pressable>
        <Text style={styles.popupEyebrow}>{t('opening.popupEyebrow').toUpperCase()}</Text>
        <Text style={styles.popupTitle}>
          {code ? (
            t('opening.popupReadyTitle').toUpperCase()
          ) : (
            <>
              GET <Text style={{ color: LIME }}>5% OFF</Text>
              {'\n'}
              {t('opening.popupTitleTail').toUpperCase()}
            </>
          )}
        </Text>
        <Text style={styles.popupBody}>{code ? t('opening.popupReadyBody', { code }) : t('opening.popupBody')}</Text>
        <Pressable onPress={go} style={({ pressed }) => [styles.popupCta, pressed && styles.pressed]} accessibilityRole="button">
          <Text style={styles.popupCtaText}>{(code ? t('opening.popupReadyCta') : t('opening.popupCta')).toUpperCase()}</Text>
        </Pressable>
        <Pressable onPress={() => setOpen(false)} accessibilityRole="button" style={styles.popupNo}>
          <Text style={styles.popupNoText}>{t('opening.popupNo')}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

/** Home banner while Black Friday is on, otherwise the store-opening invitation. Layby strip under it. */
export function HomePromos() {
  const { market } = useLocale();
  const promos = usePromos();
  return (
    <View style={{ gap: 10, marginBottom: 12 }}>
      <OpeningPopup />
      {promos.blackFridayLive ? <BlackFridayBanner /> : <NewYearCard />}
      {!promos.blackFridayLive && Date.now() < OPENING.PROMO_ENDS_AT ? <OpeningStrip /> : null}
      {market !== 'eu' ? <LaybyStrip /> : null}
    </View>
  );
}

export function BlackFridayBanner() {
  const { t } = useLocale();
  const styles = useStyles();
  const promos = usePromos();
  const bf = promos.data?.blackFriday;
  if (!promos.blackFridayLive || !bf) return null;
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push('/deals')} style={({ pressed }) => [styles.banner, pressed && styles.pressed]}>
      <Text style={styles.bannerDates}>{bf.dates.toUpperCase()}</Text>
      <Text style={styles.bannerTitle}>
        BLACK <Text style={{ color: LIME }}>FRIDAY</Text>
      </Text>
      <Text style={styles.bannerSub}>{t('deals.bannerSub')}</Text>
      <View style={styles.tiles}>
        {bf.banner.slice(0, 4).map((d) => (
          <View key={d.code} style={styles.tile}>
            <Image source={{ uri: d.image }} style={styles.tileImage} contentFit="contain" />
            <Text style={styles.tileTag}>{d.tag.toUpperCase()}</Text>
          </View>
        ))}
      </View>
      <View style={styles.cta}>
        <Text style={styles.ctaText}>{t('deals.shopAll').toUpperCase()} →</Text>
      </View>
    </Pressable>
  );
}

function OpeningStrip() {
  const { t } = useLocale();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push('/opening')} style={({ pressed }) => [styles.strip, pressed && styles.pressed]}>
      <Text style={styles.stripLime}>{t('opening.stripTitle').toUpperCase()}</Text>
      <View style={styles.stripCta}>
        <Text style={styles.stripCtaText}>{t('opening.stripCta').toUpperCase()} →</Text>
      </View>
    </Pressable>
  );
}

function LaybyStrip() {
  const { t } = useLocale();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="link" onPress={() => openSitePage('layby-terms')} style={({ pressed }) => [styles.layby, pressed && styles.pressed]}>
      <Ionicons name="calendar-outline" size={16} color="#3fae2a" />
      <Text style={styles.laybyTitle}>{t('layby.stripTitle').toUpperCase()}</Text>
      <Text style={styles.laybyBody} numberOfLines={1}>
        {t('layby.stripBody')}
      </Text>
      <Text style={styles.laybyLink}>{t('layby.howItWorks')}</Text>
    </Pressable>
  );
}

/** The deal box under the price, as on the website's product page. */
export function BlackFridayProductDeal({ product }: { product: Product | undefined }) {
  const { t } = useLocale();
  const styles = useStyles();
  const promos = usePromos();
  const deal = product?.blackFridayDeal;
  if (!deal || (promos.data && !promos.blackFridayLive)) return null;
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push('/deals')} style={({ pressed }) => [styles.deal, pressed && styles.pressed]}>
      {deal.giftImage ? (
        <View style={styles.dealGift}>
          <Image source={{ uri: deal.giftImage }} style={styles.dealGiftImage} contentFit="contain" />
        </View>
      ) : null}
      <View style={styles.flex}>
        <Text style={styles.dealEyebrow}>{t('deals.productEyebrow').toUpperCase()}</Text>
        <Text style={styles.dealTitle}>{deal.title.toUpperCase()}</Text>
        <Text style={styles.dealDetail}>
          {deal.detail} · {t('deals.productTail')} →
        </Text>
      </View>
    </Pressable>
  );
}

/** "Or layby it: N$… today" for items that can go on layby on their own. */
export function LaybyProductNote({ product, soldOut }: { product: Product | undefined; soldOut: boolean }) {
  const { t, market, formatMoney } = useLocale();
  const styles = useStyles();
  if (!product || market === 'eu' || soldOut || !(product.price >= LAYBY.MIN_ORDER) || product.blackFridayDeal) return null;
  const plan = laybyPlan(product.price * (1 + NA_VAT));
  return (
    <View style={styles.note}>
      <Ionicons name="calendar-outline" size={20} color="#41d113" />
      <Text style={[styles.noteText, styles.flex]}>
        <Text style={styles.noteTitle}>{t('layby.pdpTitle', { deposit: formatMoney(plan.deposit) })}</Text>
        {'\n'}
        {t('layby.pdpBody', { n: LAYBY.TERM_MONTHS, monthly: formatMoney(plan.monthly) })}{' '}
        <Text style={styles.noteLink} onPress={() => openSitePage('layby-terms')}>
          {t('layby.howItWorks')}
        </Text>
      </Text>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  flex: { flex: 1 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' },
  popup: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 32,
    backgroundColor: INK,
    borderRadius: 24,
    padding: 22,
    gap: 10,
    maxWidth: 480,
    alignSelf: 'center',
  },
  popupClose: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  popupEyebrow: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.6, color: LIME },
  popupTitle: { fontFamily: fonts.displayBold, fontSize: 36, lineHeight: 38, color: '#ffffff' },
  popupBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: 'rgba(255,255,255,0.85)' },
  popupCta: { marginTop: 6, backgroundColor: LIME, borderRadius: 999, paddingVertical: 16, alignItems: 'center' },
  popupCtaText: { fontFamily: fonts.bodyBold, fontSize: 14, letterSpacing: 0.8, color: INK },
  popupNo: { alignItems: 'center', paddingVertical: 6 },
  popupNoText: { fontFamily: fonts.body, fontSize: 14, color: 'rgba(255,255,255,0.65)' },
  pressed: { opacity: 0.88 },
  banner: { backgroundColor: INK, borderRadius: 18, padding: 18, gap: 4 },
  bannerDates: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.6, color: LIME },
  bannerTitle: { fontFamily: fonts.displayBold, fontSize: 40, lineHeight: 42, color: '#ffffff' },
  bannerSub: { fontFamily: fonts.body, fontSize: 14, color: 'rgba(255,255,255,0.8)' },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 12, marginBottom: 10 },
  tile: { flex: 1, aspectRatio: 1, backgroundColor: '#ffffff', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tileImage: { width: '78%', height: '78%' },
  tileTag: {
    position: 'absolute',
    bottom: -8,
    backgroundColor: LIME,
    color: INK,
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  cta: { marginTop: 8, alignSelf: 'flex-start', backgroundColor: LIME, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12 },
  ctaText: { fontFamily: fonts.bodyBold, fontSize: 13, letterSpacing: 0.6, color: INK },
  strip: {
    backgroundColor: INK,
    borderRadius: radius.card,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stripLime: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 0.8, color: LIME, flexShrink: 1 },
  stripCta: { backgroundColor: LIME, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  stripCtaText: { fontFamily: fonts.bodyBold, fontSize: 12, color: INK },
  layby: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: '#d9eed2',
    backgroundColor: '#f3fbf0',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  laybyTitle: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 0.5, color: '#1f3d17' },
  laybyBody: { flex: 1, fontFamily: fonts.body, fontSize: 12, color: '#1f3d17' },
  laybyLink: { fontFamily: fonts.bodySemi, fontSize: 12, color: '#1f3d17', textDecorationLine: 'underline' },
  deal: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14, backgroundColor: INK, borderRadius: 18, padding: 14 },
  dealGift: { width: 64, height: 64, borderRadius: 12, borderWidth: 3, borderColor: LIME, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  dealGiftImage: { width: 48, height: 48 },
  dealEyebrow: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.6, color: LIME },
  dealTitle: { fontFamily: fonts.display, fontSize: 19, lineHeight: 22, color: '#ffffff', marginTop: 3 },
  dealDetail: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  note: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
    padding: 14,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.elevated,
  },
  noteText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted },
  noteTitle: { fontFamily: fonts.bodySemi, color: colors.text },
  noteLink: { fontFamily: fonts.bodySemi, color: colors.text, textDecorationLine: 'underline' },
}));
