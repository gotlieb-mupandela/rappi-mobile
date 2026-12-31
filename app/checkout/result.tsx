import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { PrimaryButton, Screen, SecondaryButton } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { useAuth } from '@/src/lib/auth';
import { usePendingPayment } from '@/src/lib/pendingPayment';
import { askAndRegisterPush } from '@/src/lib/push';
import { makeStyles } from '@/src/lib/theme';
import { fonts, space } from '@/src/theme';

export default function CheckoutResultScreen() {
  const { t } = useLocale();
  const styles = useStyles();
  const { session } = useAuth();
  const { status, ref, orderId, layby, guest, email } = useLocalSearchParams<{
    status?: string;
    ref?: string;
    orderId?: string;
    /** "1": a layby deposit; "instalment": a layby payment. */
    layby?: string;
    guest?: string;
    email?: string;
  }>();
  const queryClient = useQueryClient();
  const payments = usePendingPayment();
  const isGuest = guest === '1' || !session;
  const kind =
    status === 'paid' ? 'paid' : status === 'cancel' ? 'cancel' : status === 'failed' ? 'failed' : 'unknown';
  const copy = {
    paid: { title: t('payment.paidTitle'), body: t('payment.paidBody') },
    cancel: { title: t('payment.cancelTitle'), body: t('payment.cancelBody') },
    failed: { title: t('payment.failedTitle'), body: t('payment.failedBody') },
    unknown: { title: t('payment.unknownTitle'), body: t('payment.unknownBody') },
  }[kind];
  if (kind === 'paid' && layby === '1') Object.assign(copy, { title: t('layby.openedTitle'), body: t('layby.openedBody') });
  if (kind === 'paid' && layby === 'instalment') Object.assign(copy, { title: t('layby.paidTitle'), body: t('layby.paidBody') });

  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: ['orders'] });
    void queryClient.invalidateQueries({ queryKey: ['laybys'] });
    void queryClient.invalidateQueries({ queryKey: ['layby'] });
    if (kind === 'paid' && !isGuest) void askAndRegisterPush();
  }, [isGuest, kind, queryClient]);

  const leave = (path: '/orders' | '/track' | '/(tabs)/bag' | '/(tabs)') => {
    if (router.canDismiss()) router.dismissAll();
    if (path === '/orders') router.push('/orders');
    else if (path === '/track') router.push({ pathname: '/track', params: email ? { email } : {} });
    else router.navigate(path);
  };

  return (
    <Screen title={t('payment.title')}>
      <View style={styles.box}>
        <Text style={styles.title}>{copy.title}</Text>
        <Text style={styles.body}>{copy.body}</Text>
        {kind === 'paid' && ref ? <Text style={styles.ref}>{t('payment.reference', { ref })}</Text> : null}
        <View style={styles.actions}>
          {!isGuest && kind === 'unknown' && payments.pending ? (
            <PrimaryButton
              label={t('payment.checkAgain')}
              disabled={payments.checking}
              onPress={() => void payments.recheck()}
            />
          ) : null}
          {isGuest ? (
            <PrimaryButton label={t('orders.trackOrder')} onPress={() => leave('/track')} />
          ) : kind === 'paid' && layby ? (
            <PrimaryButton
              label={t('layby.viewLayby')}
              onPress={() => {
                if (router.canDismiss()) router.dismissAll();
                router.push('/laybys');
              }}
            />
          ) : kind === 'paid' && orderId ? (
            <PrimaryButton
              label={t('payment.viewOrder')}
              onPress={() => {
                if (router.canDismiss()) router.dismissAll();
                router.push({ pathname: '/orders/[id]', params: { id: orderId } });
              }}
            />
          ) : kind === 'unknown' && payments.pending ? (
            <SecondaryButton label={t('orders.title')} onPress={() => leave('/orders')} />
          ) : (
            <PrimaryButton label={t('orders.title')} onPress={() => leave('/orders')} />
          )}
          {kind === 'paid' ? (
            <SecondaryButton label={t('payment.keepShopping')} onPress={() => leave('/(tabs)')} />
          ) : (
            <SecondaryButton label={t('payment.backToBag')} onPress={() => leave('/(tabs)/bag')} />
          )}
        </View>
      </View>
    </Screen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  box: { flex: 1, padding: space.screen, justifyContent: 'center', gap: 12 },
  title: { fontFamily: fonts.displayBold, fontSize: 26, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.muted },
  ref: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.accentText },
  actions: { marginTop: 16, gap: 12 },
}));
