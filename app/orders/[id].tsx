import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { fetchOrderTracking } from '@/src/api/tracking';
import { TrackingView } from '@/src/components/TrackingView';
import { EmptyState, ErrorState, Screen } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { useAuth } from '@/src/lib/auth';
import { openLogin } from '@/src/lib/navigation';
import { downloadInvoice, fetchOrder, formatOrderDate, shippingLabel, shortOrderId } from '@/src/lib/orders';
import { sharePdf } from '@/src/lib/sharePdf';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { useToast } from '@/src/lib/toast';
import { fonts, radius, space } from '@/src/theme';

export default function OrderDetailScreen() {
  const { formatMoney, intlLocale, market, t } = useLocale();
  const { colors, sectionLabel } = useTheme();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, ready } = useAuth();
  const order = useQuery({
    queryKey: ['order', id],
    queryFn: () => fetchOrder(id),
    enabled: !!session && !!id,
    staleTime: 0,
  });

  const data = order.data;
  const tracking = useQuery({
    queryKey: ['order-tracking', data?.id, data?.email],
    queryFn: () => fetchOrderTracking(data!.id, data!.email),
    enabled: !!data?.id && !!data?.email,
    staleTime: 60_000,
    retry: false,
  });

  const toast = useToast();
  const [downloading, setDownloading] = useState(false);

  const invoice = async () => {
    if (!data || downloading) return;
    setDownloading(true);
    try {
      const pdf = await downloadInvoice(data.id);
      await sharePdf(pdf.bytes, pdf.filename);
      toast.show(t('orders.invoiceSaved'), { icon: 'download-outline' });
    } catch {
      toast.show(t('orders.invoiceFailed'), { icon: 'alert-circle-outline' });
    } finally {
      setDownloading(false);
    }
  };

  const language = market === 'eu' ? 'fr' : 'en';
  const refreshing = order.isRefetching || tracking.isRefetching;
  const refreshAll = () => {
    void order.refetch();
    if (data?.id && data?.email) void tracking.refetch();
  };

  const effectiveStatus = tracking.data?.status ?? data?.status ?? 'reserved';
  const effectiveCourier = tracking.data?.courier ?? data?.courier ?? null;
  const effectiveTrackingNumber = tracking.data?.trackingNumber ?? data?.tracking_number ?? null;
  const effectiveTrackingUrl = tracking.data?.trackingUrl ?? null;

  return (
    <Screen title={data ? `#${shortOrderId(data.id)}` : t('orders.order')} back>
      {ready && !session ? (
        <EmptyState message="Sign in to see this order." action="Sign in" onPress={() => openLogin(`/orders/${id}`)} />
      ) : order.isPending ? (
        <View style={styles.content}>
          <View style={[styles.skeleton, { height: 180 }]} />
          <View style={[styles.skeleton, { height: 130 }]} />
        </View>
      ) : order.isError ? (
        <ErrorState message="Can't load this order" onRetry={() => order.refetch()} />
      ) : !data ? (
        <EmptyState message="Order not found." />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshAll} tintColor={colors.accent} />}>
          <TrackingView
            status={effectiveStatus}
            createdAt={data.created_at}
            pickup={tracking.data?.pickup ?? data.shipping_method === 'pickup'}
            courier={effectiveCourier}
            trackingNumber={effectiveTrackingNumber}
            trackingUrl={effectiveTrackingUrl}
            live={tracking.data?.live}
            loading={tracking.isPending && !!effectiveTrackingNumber}
          />

          <Text style={[sectionLabel, styles.block]}>{t('orders.items').toUpperCase()}</Text>
          <View style={styles.card}>
            {(data.order_items ?? []).map((item, index) => (
              <View key={`${item.code}-${item.size}-${index}`} style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.dim}>
                    {t('common.size')} {item.size} · ×{item.qty}
                  </Text>
                </View>
                <Text style={styles.price}>{formatMoney(item.unit_price * item.qty)}</Text>
              </View>
            ))}
            <View style={styles.divider} />
            <Line label={t('bag.subtotal')} value={formatMoney(data.subtotal)} />
            {data.discount_code && Number(data.discount_amount) > 0 ? (
              <Line label={t('orders.discount', { code: data.discount_code })} value={`-${formatMoney(Number(data.discount_amount))}`} />
            ) : null}
            <Line label={t('checkout.shipping')} value={formatMoney(data.shipping_cost)} />
            <Line
              label={t('checkout.vat', { rate: Math.round((data.vat_rate > 1 ? data.vat_rate : data.vat_rate * 100) || 15) })}
              value={formatMoney(data.vat_amount)}
            />
            <Line label={t('checkout.total')} value={formatMoney(data.total)} bold />
          </View>

          <Text style={[sectionLabel, styles.block]}>{t('orders.delivery').toUpperCase()}</Text>
          <View style={styles.card}>
            <Text style={styles.name}>{data.full_name}</Text>
            <Text style={styles.dim}>
              {shippingLabel(data.shipping_method, language)} · {formatOrderDate(data.created_at, intlLocale)}
            </Text>
            {data.shipping_method !== 'pickup' ? (
              <>
                <Text style={styles.dim}>{data.address}</Text>
                <Text style={styles.dim}>
                  {data.city}, {data.country}
                </Text>
              </>
            ) : null}
            {data.phone ? <Text style={styles.dim}>{data.phone}</Text> : null}
            {data.notes ? <Text style={styles.dim}>{data.notes}</Text> : null}
          </View>

          {effectiveStatus !== 'cancelled' ? (
            <Pressable
              accessibilityRole="button"
              disabled={downloading}
              onPress={() => void invoice()}
              style={({ pressed }) => [styles.invoiceBtn, downloading && styles.disabled, pressed && styles.pressed]}>
              <Ionicons name="document-text-outline" size={18} color={colors.text} />
              <Text style={styles.invoiceBtnText}>
                {downloading ? t('orders.invoicePreparing') : t('orders.invoice')}
              </Text>
            </Pressable>
          ) : null}
        </ScrollView>
      )}
    </Screen>
  );
}

function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.line}>
      <Text style={[styles.lineLabel, bold && styles.bold]}>{label}</Text>
      <Text style={[styles.lineValue, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  content: { padding: space.screen, gap: 10, paddingBottom: 48 },
  skeleton: { borderRadius: 18, backgroundColor: '#F5F5F7' },
  block: { marginTop: 14 },
  card: {
    backgroundColor: colors.bg,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  flex: { flex: 1 },
  name: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.text },
  dim: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 2 },
  price: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text, fontVariant: ['tabular-nums'] },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 2 },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  lineLabel: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  lineValue: { fontFamily: fonts.body, fontSize: 14, color: colors.text, fontVariant: ['tabular-nums'] },
  bold: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  invoiceBtn: {
    marginTop: 8,
    height: 50,
    borderRadius: radius.chip,
    backgroundColor: '#F5F5F7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  invoiceBtnText: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    color: colors.text,
  },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
}));
