import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError, isNetworkError, NETWORK_MESSAGE } from '@/src/api/client';
import { fetchOrderTracking, type OrderTrackingResponse } from '@/src/api/tracking';
import { TrackingView } from '@/src/components/TrackingView';
import { FormScroll, LabeledField, Screen } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { useAuth } from '@/src/lib/auth';
import { shortOrderId } from '@/src/lib/orders';
import { makeStyles } from '@/src/lib/theme';
import { fonts, radius } from '@/src/theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function TrackOrderScreen() {
  const { t } = useLocale();
  const styles = useStyles();
  const { session } = useAuth();
  const params = useLocalSearchParams<{ orderId?: string; email?: string }>();

  const [orderId, setOrderId] = useState(params.orderId ?? '');
  const [email, setEmail] = useState(params.email ?? session?.user.email ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OrderTrackingResponse | null>(null);
  const autoQueried = useRef(false);

  const lookup = async (nextId?: string, nextEmail?: string) => {
    const cleanId = (nextId ?? orderId).trim();
    const cleanEmail = (nextEmail ?? email).trim();
    if (!cleanId || !EMAIL.test(cleanEmail)) {
      setError('Enter your order number and checkout email.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOrderTracking(cleanId, cleanEmail);
      setResult(data);
    } catch (err) {
      setResult(null);
      if (isNetworkError(err)) {
        setError(NETWORK_MESSAGE);
      } else if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("We couldn't find an order with that number and email.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (autoQueried.current) return;
    if (params.orderId && params.email) {
      autoQueried.current = true;
      void lookup(params.orderId, params.email);
    }
  }, [params.email, params.orderId]);

  const canSubmit = orderId.trim().length > 0 && EMAIL.test(email.trim()) && !loading;

  return (
    <Screen title={t('orders.trackTitle')} back>
      <View style={styles.backdrop}>
        <FormScroll gap={14}>
          <Text style={styles.intro}>{t('orders.trackHint')}</Text>

          <View style={styles.card}>
            <LabeledField
              label={t('orders.order')}
              placeholder={t('orders.trackOrderPlaceholder')}
              autoCapitalize="characters"
              autoCorrect={false}
              value={orderId}
              onChangeText={(value) => {
                setOrderId(value);
                setError(null);
              }}
            />
            <LabeledField
              label={t('checkout.email')}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                setError(null);
              }}
              onSubmitEditing={() => {
                if (canSubmit) void lookup();
              }}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable
              accessibilityRole="button"
              disabled={!canSubmit}
              onPress={() => void lookup()}
              style={({ pressed }) => [styles.trackBtn, !canSubmit && styles.disabled, pressed && styles.pressed]}>
              <Text style={styles.trackBtnLabel}>{loading ? 'Checking…' : t('orders.trackButton')}</Text>
            </Pressable>
          </View>

          {result ? (
            <View style={styles.resultWrap}>
              <Text style={styles.resultMeta}>
                {t('orders.order')} #{shortOrderId(result.id)}
              </Text>
              <TrackingView
                status={result.status}
                createdAt={result.createdAt}
                pickup={result.pickup}
                courier={result.courier}
                trackingNumber={result.trackingNumber}
                trackingUrl={result.trackingUrl}
                live={result.live}
              />
            </View>
          ) : null}
        </FormScroll>
      </View>
    </Screen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  backdrop: {
    flex: 1,
    backgroundColor: '#F5F5F7',
  },
  intro: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  card: {
    backgroundColor: colors.bg,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: 16,
    gap: 14,
  },
  error: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.danger,
  },
  trackBtn: {
    height: 50,
    borderRadius: radius.chip,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  trackBtnLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 15,
    color: '#FFFFFF',
  },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.85 },
  resultWrap: {
    gap: 8,
    marginTop: 4,
  },
  resultMeta: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    letterSpacing: 0.4,
    color: colors.muted,
    paddingHorizontal: 4,
  },
}));
