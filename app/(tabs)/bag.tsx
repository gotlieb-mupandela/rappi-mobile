import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';

import { fetchCartPrices } from '@/src/api/checkout';
import { BagQuotationSheet } from '@/src/components/BagQuotationSheet';
import { RemoteImage } from '@/src/components/RemoteImage';
import { EmptyState, PrimaryButton, Screen, SecondaryButton, SkeletonList } from '@/src/components/ui';
import { QtyStepper } from '@/src/components/QtyStepper';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { useBag } from '@/src/lib/bag';
import { IMAGE_WIDTH, sizedImage } from '@/src/lib/images';
import { displaySizeLabel } from '@/src/lib/shoeSizes';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { fonts, radius, space } from '@/src/theme';

export default function BagScreen() {
  const { formatShelfMoney, market, t } = useLocale();
  const { colors } = useTheme();
  const styles = useStyles();
  const { lines, ready, synced, setQty, remove, refresh } = useBag();
  const [quoteOpen, setQuoteOpen] = useState(false);
  const prices = useQuery({
    queryKey: ['cart-prices', lines.map((line) => `${line.code}\t${line.size}\t${line.qty}`).join('\n')],
    queryFn: () => fetchCartPrices(lines.map((line) => ({ code: line.code, size: line.size, qty: line.qty }))),
    enabled: lines.length > 0,
    staleTime: 0,
  });
  const priced = new Map((prices.data?.items ?? []).map((item) => [`${item.code}\t${item.size}`, item]));

  useFocusEffect(
    useCallback(() => {
      if (synced) void refresh();
    }, [refresh, synced]),
  );

  const checkout = () => {
    router.push('/checkout');
  };

  return (
    <Screen title={t('bag.title')}>
      {!ready ? (
        <SkeletonList count={4} />
      ) : lines.length === 0 ? (
        <EmptyState message={t('bag.empty')} action={t('bag.browse')} onPress={() => router.navigate('/(tabs)/shop')} />
      ) : (
        <View style={styles.flex}>
          <FlatList
            data={lines}
            keyExtractor={(line) => `${line.code}-${line.size}`}
            contentContainerStyle={styles.list}
            renderItem={({ item: line }) => {
              const quote = priced.get(`${line.code}\t${line.size}`);
              return (
              <Swipeable
                overshootRight={false}
                renderRightActions={() => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('bag.remove', { name: line.name })}
                    style={styles.deleteWrap}
                    onPress={() => remove(line.code, line.size)}>
                    {({ pressed }) => (
                      <View style={[styles.delete, pressed && styles.deletePressed]}>
                        <Ionicons name="trash-outline" size={20} color={colors.onDark} />
                      </View>
                    )}
                  </Pressable>
                )}>
                <View style={styles.card}>
                  <View style={styles.photo}>
                    <RemoteImage
                      uri={sizedImage(line.imageUrl, IMAGE_WIDTH.thumb)}
                      style={styles.fill}
                      contentFit="contain"
                      cachePolicy="memory-disk"
                      transition={150}
                    />
                  </View>
                  <View style={styles.body}>
                    <Text style={styles.name} numberOfLines={2}>
                      {line.name}
                    </Text>
                    <Text style={styles.meta}>{displaySizeLabel(line.size, market)}</Text>
                    {quote ? <Text style={styles.meta}>{formatShelfMoney(quote.unitPrice)}</Text> : null}
                    {quote ? <Text style={styles.total}>{formatShelfMoney(quote.lineTotal)}</Text> : null}
                    <QtyStepper value={line.qty} onChange={(qty) => setQty(line.code, line.size, qty)} />
                  </View>
                </View>
              </Swipeable>
              );
            }}
          />
          <View style={styles.footer}>
            <View style={styles.subRow}>
              <View style={styles.subLabelWrap}>
                <Text style={styles.subLabel}>{t('bag.subtotal')}</Text>
                <Text style={styles.subVat}>{t('product.inclVat')}</Text>
              </View>
              <Text style={styles.subValue}>{prices.data ? formatShelfMoney(prices.data.subtotal) : prices.isError ? '—' : '…'}</Text>
            </View>
            <PrimaryButton label={t('bag.checkout')} onPress={checkout} />
            <SecondaryButton label={t('bag.quotation')} onPress={() => setQuoteOpen(true)} />
          </View>
        </View>
      )}
      <BagQuotationSheet
        visible={quoteOpen && lines.length > 0}
        lines={lines.map((line) => ({ code: line.code, size: line.size, qty: line.qty }))}
        onClose={() => setQuoteOpen(false)}
      />
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, shadow }) => ({
  flex: { flex: 1 },
  list: { padding: space.screen, gap: space.gap, paddingBottom: 24 },
  card: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.bg,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: 12,
    ...shadow.card,
  },
  photo: { width: 72, height: 72, backgroundColor: colors.imageWell, borderRadius: 10, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  body: { flex: 1, gap: 4 },
  name: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  total: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.accentText, fontVariant: ['tabular-nums'] },
  deleteWrap: { justifyContent: 'center', paddingLeft: 10 },
  delete: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  deletePressed: { opacity: 0.85 },
  footer: {
    padding: space.screen,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
    gap: 12,
  },
  subRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  subLabelWrap: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  subLabel: { fontFamily: fonts.body, fontSize: 15, color: colors.muted },
  subVat: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  subValue: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text, fontVariant: ['tabular-nums'] },
}));
