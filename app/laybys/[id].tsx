import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { openWhatsApp } from '@/src/api/account';
import { ApiError, isNetworkError, NETWORK_MESSAGE } from '@/src/api/client';
import { openPaymentPage, waitForPaidPayment } from '@/src/api/checkout';
import { downloadLaybyAgreement, fetchLayby, payLayby } from '@/src/api/layby';
import { LaybyProgress, LaybyStatusPill } from '@/src/components/LaybyBits';
import { EmptyState, ErrorState, Field, PrimaryButton, Screen, SecondaryButton, SkeletonList } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { useAuth } from '@/src/lib/auth';
import { laybyBalance, laybyPaymentLimits, laybySuggested } from '@/src/lib/layby';
import { openLogin } from '@/src/lib/navigation';
import { sharePdf } from '@/src/lib/sharePdf';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { useToast } from '@/src/lib/toast';
import { fonts, radius, space } from '@/src/theme';

export default function LaybyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { formatMoney, intlLocale, t } = useLocale();
  const { colors, sectionLabel } = useTheme();
  const styles = useStyles();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const query = useQuery({ queryKey: ['layby', id], enabled: !!session && !!id, queryFn: () => fetchLayby(String(id)), staleTime: 0 });
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const layby = query.data?.layby;

  useEffect(() => {
    if (layby?.status === 'active' && !amount) setAmount(laybySuggested(layby).toFixed(2));
  }, [amount, layby]);

  const day = (iso: string) => new Intl.DateTimeFormat(intlLocale, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));

  if (!session) {
    return (
      <Screen title={t('layby.pageTitle')} back>
        <EmptyState message="Sign in to see your laybys." action="Sign in" onPress={() => openLogin(`/laybys/${id}`)} />
      </Screen>
    );
  }
  if (query.isPending) {
    return (
      <Screen title={String(id).toUpperCase()} back>
        <SkeletonList count={3} />
      </Screen>
    );
  }
  if (query.isError) {
    return (
      <Screen title={String(id).toUpperCase()} back>
        <ErrorState message="Can't load your laybys" onRetry={() => query.refetch()} />
      </Screen>
    );
  }
  if (!layby || !query.data) {
    return (
      <Screen title={String(id).toUpperCase()} back>
        <EmptyState message={t('layby.notFound')} />
      </Screen>
    );
  }

  const balance = laybyBalance(layby);
  const limits = laybyPaymentLimits(layby);
  const suggested = laybySuggested(layby);
  const value = Number(amount);
  const valid = Number.isFinite(value) && value >= limits.min && value <= limits.max;

  const pay = async () => {
    if (!valid || busy) return;
    setError(null);
    setBusy(t('layby.paying'));
    try {
      const payment = await payLayby(layby.id, Math.round(value * 100) / 100);
      const outcome = await openPaymentPage(payment.paymentUrl);
      if (outcome === 'cancel') {
        setBusy(null);
        return;
      }
      setBusy('Checking your payment');
      const status = await waitForPaidPayment(payment.companyRef);
      setBusy(null);
      void queryClient.invalidateQueries({ queryKey: ['layby', id] });
      void queryClient.invalidateQueries({ queryKey: ['laybys'] });
      if (status?.status === 'paid') {
        router.push({ pathname: '/checkout/result', params: { status: 'paid', ref: payment.companyRef, layby: 'instalment' } });
      } else if (status?.status === 'failed' || status?.status === 'error') {
        setError(t('payment.failedBody'));
      } else if (status?.status !== 'cancelled') {
        setError(t('payment.unknownBody'));
      }
    } catch (err) {
      setBusy(null);
      setError(isNetworkError(err) ? NETWORK_MESSAGE : err instanceof ApiError ? err.message : 'Could not start the payment.');
    }
  };

  const agreement = async () => {
    setDownloading(true);
    try {
      const pdf = await downloadLaybyAgreement(layby.id);
      await sharePdf(pdf.bytes, pdf.filename);
      toast.show(t('layby.agreementSaved'), { icon: 'download-outline' });
    } catch (err) {
      toast.show(err instanceof Error && err.message ? err.message : "Couldn't download the agreement.", { icon: 'alert-circle-outline' });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Screen title={layby.id} back>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => query.refetch()} tintColor={colors.accent} />}>
        <View style={styles.head}>
          <LaybyStatusPill layby={layby} />
          <Text style={styles.meta}>
            {t('layby.openedOn', { date: day(layby.opened_at) })} · {t('layby.payByDate', { date: day(layby.final_due_at) })}
          </Text>
        </View>
        <LaybyProgress paid={layby.paid} total={layby.total} />
        {layby.status === 'active' ? <Text style={styles.left}>{t('layby.left', { amount: formatMoney(balance) })}</Text> : null}

        {layby.status === 'active' ? (
          <View style={styles.card}>
            <Text style={sectionLabel}>{t('layby.payNow')}</Text>
            <Text style={styles.meta}>
              {t('layby.suggested', { amount: formatMoney(suggested) })} · {t('layby.minMax', { min: formatMoney(limits.min), max: formatMoney(limits.max) })}
            </Text>
            <Field
              value={amount}
              onChangeText={(v) => setAmount(v.replace(/[^\d.]/g, ''))}
              keyboardType="decimal-pad"
              accessibilityLabel={t('layby.amount')}
              placeholder={t('layby.amount')}
            />
            <View style={styles.chips}>
              {[limits.min, suggested, balance]
                .filter((v, i, all) => v > 0 && all.indexOf(v) === i)
                .map((v) => (
                  <Pressable key={v} onPress={() => setAmount(v.toFixed(2))} style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
                    <Text style={styles.chipText}>{formatMoney(v)}</Text>
                  </Pressable>
                ))}
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <PrimaryButton
              label={busy ?? t('layby.pay', { amount: valid ? formatMoney(value) : '' })}
              disabled={!valid || !!busy}
              onPress={() => void pay()}
            />
          </View>
        ) : layby.status === 'paid' ? (
          <Text style={[styles.notice, styles.noticeOk]}>{t('layby.paidDone')}</Text>
        ) : (
          <Text style={styles.notice}>
            {t('layby.cancelledInfo', { fee: formatMoney(Number(layby.cancel_fee ?? 0)), refund: formatMoney(Number(layby.refund_amount ?? 0)) })}
          </Text>
        )}

        <Text style={[sectionLabel, styles.block]}>{t('layby.items')}</Text>
        <View style={styles.card}>
          {query.data.items.map((item) => (
            <View key={`${item.code}-${item.size}`} style={styles.row}>
              <View style={styles.flex}>
                <Text style={styles.name}>{item.name.replace(/\s*·\s*[\w.-]+$/, '')}</Text>
                <Text style={styles.meta}>
                  {item.code} · {item.size} · ×{item.qty}
                </Text>
              </View>
              <Text style={styles.price}>{formatMoney(item.unit_price * item.qty)}</Text>
            </View>
          ))}
        </View>

        <Text style={[sectionLabel, styles.block]}>{t('layby.history')}</Text>
        <View style={styles.card}>
          {query.data.payments.map((p) => (
            <View key={p.id} style={styles.row}>
              <Text style={[styles.meta, styles.flex]}>
                {day(p.created_at)} · {p.kind === 'deposit' ? t('layby.deposit') : t('layby.payment')} ({p.method})
              </Text>
              <Text style={styles.price}>{formatMoney(p.amount)}</Text>
            </View>
          ))}
        </View>
        <SecondaryButton label={downloading ? '…' : t('layby.agreement')} disabled={downloading} onPress={() => void agreement()} />
        <Text style={styles.help} onPress={openWhatsApp}>
          {t('layby.help')}
        </Text>
      </ScrollView>
    </Screen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  content: { padding: space.screen, gap: 12, paddingBottom: 40 },
  head: { gap: 8, alignItems: 'flex-start' },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  left: { fontFamily: fonts.bodyBold, fontSize: 22, color: colors.text },
  block: { marginTop: 10 },
  card: {
    gap: 10,
    padding: 16,
    borderRadius: radius.card,
    backgroundColor: colors.elevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.bg },
  chipText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.text },
  pressed: { opacity: 0.8 },
  error: { fontFamily: fonts.body, fontSize: 14, color: colors.danger },
  notice: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.text, padding: 14, borderRadius: radius.card, backgroundColor: colors.surface },
  noticeOk: { backgroundColor: colors.accentMuted },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  flex: { flex: 1 },
  name: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  price: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text, fontVariant: ['tabular-nums'] },
  help: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, marginTop: 4 },
}));
