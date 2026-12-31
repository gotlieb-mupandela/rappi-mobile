import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { openSitePage } from '@/src/api/account';
import { ApiError, isNetworkError, NETWORK_MESSAGE, shopUrl } from '@/src/api/client';
import { createPayment, fetchCheckoutQuote, openPaymentPage, waitForPaidPayment } from '@/src/api/checkout';
import type { BlackFridayOffer, CheckoutQuote, LaybyPlan, ShippingMethod } from '@/src/api/types';
import { LaybySignSheet, type LaybySigned } from '@/src/components/LaybySignSheet';
import { ActionSheet } from '@/src/components/settings';
import { EmptyState, Field, FormScroll, LabeledField, Screen, SecondaryButton, TextButton } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { useAuth } from '@/src/lib/auth';
import { useBag } from '@/src/lib/bag';
import { pressHaptic } from '@/src/lib/haptics';
import { LAYBY } from '@/src/lib/layby';
import { openLogin } from '@/src/lib/navigation';
import { fetchProfile, latestOrderId, waitForNewOrder } from '@/src/lib/orders';
import { usePendingPayment } from '@/src/lib/pendingPayment';
import { useStorefront } from '@/src/lib/storefront';
import { localText } from '@/src/lib/storefrontDoc';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { useToast } from '@/src/lib/toast';
import { fonts, radius } from '@/src/theme';

const FALLBACK_SHIPPING: { key: ShippingMethod; labelKey: 'checkout.standard' | 'checkout.express' | 'checkout.pickup' }[] = [
  { key: 'standard', labelKey: 'checkout.standard' },
  { key: 'express', labelKey: 'checkout.express' },
  { key: 'pickup', labelKey: 'checkout.pickup' },
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** The website's own wording for discount errors, translated. */
function discountErrorText(message: string, t: Translate) {
  if (message === 'That discount code is not valid.') return t('checkout.discountInvalid');
  if (message === 'Could not check the discount code.') return t('checkout.discountUnavailable');
  return message || t('checkout.discountInvalid');
}

function isShippingMethod(value: string): value is ShippingMethod {
  return value === 'standard' || value === 'express' || value === 'pickup';
}

export default function CheckoutScreen() {
  const { market, formatMoney, intlLocale, t } = useLocale();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { colors, sectionLabel } = useTheme();
  const styles = useStyles();
  const bag = useBag();
  const { doc } = useStorefront();
  const language = market === 'eu' ? 'fr' : 'en';
  const payments = usePendingPayment();
  const shippingOptions = doc?.checkout.shipping ?? [];
  const countries = useMemo(
    () => [...(doc?.checkout.countries ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [doc],
  );
  const profile = useQuery({
    queryKey: ['profile', session?.user.id],
    enabled: !!session?.user.id,
    queryFn: () => fetchProfile(session!.user.id),
  });
  const [name, setName] = useState('');
  const [email, setEmail] = useState(session?.user.email ?? '');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [shipping, setShipping] = useState<ShippingMethod>('standard');
  const [country, setCountry] = useState(market === 'eu' ? 'France' : 'Namibia');
  const [countryOpen, setCountryOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalChangedNotice, setTotalChangedNotice] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [charged, setCharged] = useState<CheckoutQuote | null>(null);
  const [discountInput, setDiscountInput] = useState('');
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [checkingCode, setCheckingCode] = useState(false);
  const [discountError, setDiscountError] = useState<string | null>(null);
  const [payMode, setPayMode] = useState<'full' | 'layby'>('full');
  const [signed, setSigned] = useState<LaybySigned | null>(null);
  const [signOpen, setSignOpen] = useState(false);
  const prefilled = useRef(false);
  const linesKey = bag.lines.map((line) => `${line.code}\t${line.size}\t${line.qty}`).join('\n');

  useEffect(() => {
    if (prefilled.current || !session) return;
    if (profile.isPending) return;
    prefilled.current = true;
    const fullName = profile.data?.full_name || (session.user.user_metadata?.full_name as string | undefined) || '';
    setName((current) => current || fullName);
    setEmail((current) => current || profile.data?.email || session.user.email || '');
  }, [profile.data, profile.isPending, session]);

  useEffect(() => {
    if (!session && payMode === 'layby') setPayMode('full');
  }, [session, payMode]);

  useEffect(() => {
    if (!countries.length) return;
    setCountry((current) =>
      countries.some((item) => item.name === current)
        ? current
        : (countries.find((item) => item.name === (market === 'eu' ? 'France' : 'Namibia'))?.name ?? countries[0].name),
    );
  }, [countries, market]);

  useEffect(() => {
    setCharged(null);
    setTotalChangedNotice(false);
  }, [country, linesKey, shipping, appliedCode, payMode]);

  const quoteLines = () => bag.lines.map((line) => ({ code: line.code, size: line.size, qty: line.qty }));
  const quote = useQuery({
    queryKey: ['checkout-quote', linesKey, shipping, country, appliedCode],
    queryFn: () =>
      fetchCheckoutQuote({ lines: quoteLines(), shippingMethod: shipping, country, discountCode: appliedCode ?? undefined }),
    enabled: bag.lines.length > 0 && !!country,
    staleTime: 0,
    retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
  });

  // A code that stops working (bag changed, code expired) is dropped with the server's reason.
  useEffect(() => {
    if (!appliedCode || !(quote.error instanceof ApiError) || quote.error.status < 400 || quote.error.status >= 500) return;
    setDiscountError(discountErrorText(quote.error.message, t));
    setAppliedCode(null);
  }, [appliedCode, quote.error, t]);

  const plan: LaybyPlan | null = quote.data?.layby ?? null;
  const laybyOn = !!session && payMode === 'layby' && !!plan?.eligible;
  useEffect(() => {
    if (payMode === 'layby' && plan && !plan.eligible) setPayMode('full');
    // The signed agreement states the total: sign again if it changed.
    if (signed && plan && plan.total !== signed.total) setSigned(null);
  }, [payMode, plan, signed]);

  const shown = charged ?? quote.data;
  const pickup = shipping === 'pickup';
  const offer: BlackFridayOffer | null = laybyOn ? null : (shown?.blackFriday ?? null);
  const discount = laybyOn ? null : (shown?.discount ?? null);

  const applyDiscount = async () => {
    const typed = discountInput.trim().toUpperCase();
    if (!typed || checkingCode) return;
    setCheckingCode(true);
    setDiscountError(null);
    try {
      const next = await fetchCheckoutQuote({ lines: quoteLines(), shippingMethod: shipping, country, discountCode: typed });
      if (!next.discount) {
        setDiscountError(t('checkout.discountInvalid'));
        return;
      }
      queryClient.setQueryData(['checkout-quote', linesKey, shipping, country, next.discount.code], next);
      setAppliedCode(next.discount.code);
      setDiscountInput(next.discount.code);
      toast.show(t('checkout.discountApplied'), { icon: 'pricetag' });
    } catch (err) {
      setDiscountError(
        err instanceof ApiError && err.status >= 400 && err.status < 500
          ? discountErrorText(err.message, t)
          : isNetworkError(err)
            ? NETWORK_MESSAGE
            : t('checkout.discountUnavailable'),
      );
    } finally {
      setCheckingCode(false);
    }
  };

  const canPay = useMemo(() => {
    if (!name.trim() || !EMAIL.test(email.trim()) || !phone.trim()) return false;
    if (!pickup && (!address.trim() || !city.trim())) return false;
    return bag.lines.length > 0 && !!shown && !quote.isFetching && !checkingCode;
  }, [address, bag.lines.length, checkingCode, city, email, name, phone, pickup, quote.isFetching, shown]);

  const pay = async () => {
    if (laybyOn && !session) {
      openLogin('/checkout');
      return;
    }
    if (laybyOn && !signed) {
      setError(t('layby.mustAccept'));
      setSignOpen(true);
      return;
    }
    setBusy(t('checkout.openingDpo'));
    setError(null);
    setTotalChangedNotice(false);

    let payment: Awaited<ReturnType<typeof createPayment>>;
    let previousOrder: string | null | undefined;
    try {
      if (session) {
        try {
          previousOrder = await latestOrderId();
        } catch {
          // Without a trustworthy baseline, never infer payment success from an existing order.
          previousOrder = undefined;
        }
      }
      payment = await createPayment({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: pickup ? 'Hub pickup' : address.trim(),
        city: pickup ? '—' : city.trim(),
        country,
        notes: notes.trim(),
        shippingMethod: shipping,
        lines: quoteLines(),
        reviewedTotal: laybyOn && signed ? signed.total : shown?.total,
        ...(laybyOn && signed
          ? {
              layby: true,
              acceptLayby: true,
              laybySignature: { name: signed.name, image: signed.image, termsVersion: signed.termsVersion },
            }
          : appliedCode
            ? { discountCode: appliedCode }
            : {}),
      });
      if (!payment?.paymentUrl) throw new ApiError("Payment couldn't be started. Try again.", 500);
      if (typeof payment.total === 'number' && typeof payment.subtotal === 'number' && payment.vat && typeof payment.shipping === 'number') {
        setCharged({
          subtotal: payment.subtotal,
          shipping: payment.shipping,
          discount: payment.discount ?? null,
          blackFriday: laybyOn ? null : (quote.data?.blackFriday ?? null),
          vat: payment.vat,
          total: payment.total,
          currency: payment.currency ?? 'NAD',
          layby: quote.data?.layby,
        });
      }
    } catch (err) {
      setBusy(null);
      if (err instanceof ApiError && err.status === 401) {
        openLogin('/checkout');
        return;
      }
      if (err instanceof ApiError && err.status === 409 && err.code === 'quote_changed' && err.quote) {
        const updated = err.quote as CheckoutQuote;
        setCharged({
          ...updated,
          blackFriday: laybyOn ? null : (updated.blackFriday ?? quote.data?.blackFriday ?? null),
          layby: updated.layby ?? quote.data?.layby,
        });
        setSigned(null);
        setTotalChangedNotice(true);
        void queryClient.invalidateQueries({ queryKey: ['cart-prices'] });
        toast.show(t('checkout.totalChangedToast'), { icon: 'alert-circle-outline' });
        return;
      }
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        if (/discount code/i.test(err.message)) {
          setAppliedCode(null);
          setDiscountError(discountErrorText(err.message, t));
        }
        if (/layby terms have been updated/i.test(err.message)) setSigned(null);
        bag.applyStockError(err.message);
        setError(err.message);
        return;
      }
      setError(isNetworkError(err) ? NETWORK_MESSAGE : "Payment couldn't be started. Try again.");
      return;
    }

    // Signed-in payments are tracked in pendingPayment & verified via /api/payments/dpo/status.
    // Guest payments redirect cleanly through DPO and send receipts + tracking by email.
    if (session) {
      await payments.start(payment.companyRef);
    }

    let outcome: Awaited<ReturnType<typeof openPaymentPage>>;
    try {
      setBusy(t('checkout.openingDpo'));
      outcome = await openPaymentPage(payment.paymentUrl);
    } catch {
      if (session) payments.finish('settled');
      setBusy(null);
      setError("Can't open the payment page.");
      return;
    }

    if (outcome === 'cancel') {
      if (session) payments.finish('settled');
      setBusy(null);
      router.replace({
        pathname: '/checkout/result',
        params: { status: 'cancel', ...(session ? {} : { guest: '1' }) },
      });
      return;
    }

    if (!session) {
      setBusy(null);
      if (outcome === 'return') {
        bag.clear();
        router.replace({
          pathname: '/checkout/result',
          params: { status: 'paid', ref: payment.companyRef ?? '', guest: '1', email: email.trim() },
        });
      } else {
        router.replace({
          pathname: '/checkout/result',
          params: { status: 'unknown', ref: payment.companyRef ?? '', guest: '1', email: email.trim() },
        });
      }
      return;
    }

    setBusy('Checking your order');
    let paymentStatus: Awaited<ReturnType<typeof waitForPaidPayment>> = null;
    let fallbackOrderId: string | null = null;
    try {
      paymentStatus = await waitForPaidPayment(payment.companyRef);
      if (!paymentStatus && previousOrder !== undefined) fallbackOrderId = await waitForNewOrder(previousOrder);
    } catch {
      // Treated as unconfirmed below; the saved payment is checked again when the app returns to the foreground.
    }
    setBusy(null);
    if (paymentStatus?.status === 'cancelled') {
      payments.finish('settled');
      router.replace({ pathname: '/checkout/result', params: { status: 'cancel' } });
      return;
    }
    if (paymentStatus?.status === 'failed' || paymentStatus?.status === 'error') {
      payments.finish('settled');
      router.replace({ pathname: '/checkout/result', params: { status: 'failed' } });
      return;
    }
    if (paymentStatus?.status === 'paid' || fallbackOrderId) {
      payments.finish('settled');
      bag.clear();
      router.replace({
        pathname: '/checkout/result',
        params: {
          status: 'paid',
          ref: payment.companyRef ?? '',
          orderId: paymentStatus?.orderId ?? fallbackOrderId ?? '',
          ...(payment.layby ? { layby: '1' } : {}),
        },
      });
      return;
    }
    payments.finish('unknown');
    router.replace({ pathname: '/checkout/result', params: { status: 'unknown' } });
  };

  if (bag.ready && bag.lines.length === 0 && !busy) {
    return (
      <Screen title={t('checkout.title')} back>
        <EmptyState message={t('bag.empty')} action={t('bag.browse')} onPress={() => router.navigate('/(tabs)/shop')} />
      </Screen>
    );
  }

  const payButtonLabel =
    busy ??
    (session && payments.pending
      ? t('payment.payAgain')
      : laybyOn && plan
        ? t('layby.payDeposit', { amount: formatMoney(plan.deposit) })
        : shown
          ? `${t('checkout.payDpo')} · ${formatMoney(shown.total)}`
          : t('checkout.payDpo'));

  return (
    <Screen title={t('checkout.title')} back>
      <View style={styles.backdrop}>
        <FormScroll gap={10}>
          {!session ? (
            <View style={styles.guestBanner}>
              <Text style={styles.guestBannerText}>
                {t('checkout.guestBanner')} <Text style={styles.guestBannerBold}>{t('checkout.guestLabel')}</Text>
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => openLogin('/checkout')}
                hitSlop={8}
                style={({ pressed }) => [styles.guestSignIn, pressed && styles.pressed]}>
                <Text style={styles.guestSignInText}>{t('checkout.signInLink')}</Text>
                <Ionicons name="chevron-forward" size={14} color={colors.text} />
              </Pressable>
            </View>
          ) : null}

          <Text style={sectionLabel}>{t('checkout.details').toUpperCase()}</Text>
          <View style={styles.section}>
            <LabeledField
              label={t('checkout.fullName')}
              placeholder="Jane Doe"
              autoComplete="name"
              textContentType="name"
              value={name}
              onChangeText={setName}
            />
            <LabeledField
              label={t('checkout.email')}
              placeholder="jane@example.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              value={email}
              onChangeText={setEmail}
            />
            <LabeledField
              label={t('checkout.phone')}
              placeholder="+264 81 123 4567"
              autoComplete="tel"
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              value={phone}
              onChangeText={setPhone}
            />
          </View>

          <Text style={[sectionLabel, styles.block]}>{t('checkout.delivery').toUpperCase()}</Text>
          <View style={styles.section}>
            {(shippingOptions.length ? shippingOptions : FALLBACK_SHIPPING).map((item) => {
              if (!isShippingMethod(item.key)) return null;
              const method = item.key;
              const selected = shipping === method;
              const label = 'title' in item ? localText(item.title, language) : t(item.labelKey);
              return (
                <Pressable
                  key={method}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setShipping(method)}
                  style={({ pressed }) => [styles.ship, selected && styles.shipOn, pressed && styles.pressed]}>
                  <View style={styles.shipCopy}>
                    <View style={[styles.radio, selected && styles.radioOn]}>{selected ? <View style={styles.radioDot} /> : null}</View>
                    <Text style={styles.shipLabel}>{label}</Text>
                  </View>
                </Pressable>
              );
            })}
            {!pickup ? (
              <>
                <LabeledField
                  label={t('checkout.address')}
                  placeholder="12 Independence Ave"
                  autoComplete="street-address"
                  textContentType="fullStreetAddress"
                  value={address}
                  onChangeText={setAddress}
                />
                <LabeledField
                  label={t('checkout.city')}
                  placeholder="Windhoek"
                  autoComplete="postal-address-locality"
                  textContentType="addressCity"
                  value={city}
                  onChangeText={setCity}
                />
              </>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('checkout.country')}
              onPress={() => setCountryOpen(true)}
              style={({ pressed }) => [styles.country, pressed && styles.pressed]}>
              <Text style={styles.rowLabel}>{t('checkout.country')}</Text>
              <View style={styles.countryRight}>
                <Text style={styles.rowValue}>{country}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.muted} />
              </View>
            </Pressable>
            <LabeledField label={t('checkout.notes')} optional placeholder={t('checkout.notesPlaceholder')} value={notes} onChangeText={setNotes} />
            <Text style={styles.note}>
              {t('checkout.clearingNote')}{' '}
              <Text style={styles.link} onPress={() => openSitePage('terms')}>
                {t('checkout.terms')}
              </Text>
            </Text>
          </View>

          {session && plan?.eligible ? (
            <>
              <Text style={[sectionLabel, styles.block]}>{t('layby.howPay').toUpperCase()}</Text>
              <View style={styles.section}>
                <PayOption
                  selected={payMode === 'full'}
                  title={t('layby.payFull')}
                  sub={t('layby.payFullSub')}
                  onPress={() => setPayMode('full')}
                />
                <PayOption
                  selected={payMode === 'layby'}
                  title={t('layby.option', { deposit: formatMoney(plan.deposit) })}
                  sub={t('layby.optionSub', { date: longDate(plan.finalDue, intlLocale) })}
                  onPress={() => setPayMode('layby')}
                />
                {laybyOn ? (
                  <View style={styles.plan}>
                    <Row label={t('layby.total')} value={formatMoney(plan.total)} />
                    <Row label={t('layby.today')} value={formatMoney(plan.deposit)} bold />
                    <Row label={t('layby.balance')} value={formatMoney(plan.balance)} />
                    <Row label={t('layby.monthly')} value={`${formatMoney(plan.monthly)} × ${LAYBY.TERM_MONTHS}`} />
                    <Row label={t('layby.payBy')} value={longDate(plan.finalDue, intlLocale)} />
                    {(['point1', 'point2', 'point3', 'point4'] as const).map((key) => (
                      <Text key={key} style={styles.bullet}>
                        •{'  '}
                        {t(`layby.${key}`, { min: formatMoney(LAYBY.MIN_PAYMENT) })}
                      </Text>
                    ))}
                    <Text style={styles.link} onPress={() => openSitePage('layby-terms')}>
                      {t('layby.agreementLink')}
                    </Text>
                    {signed ? (
                      <View style={styles.signedRow}>
                        <Ionicons name="checkmark-circle" size={20} color={colors.accentText} />
                        <Text style={[styles.signedText, styles.flex]}>{t('layby.signed', { name: signed.name })}</Text>
                        <TextButton label={t('layby.signAgain')} muted onPress={() => setSignOpen(true)} />
                      </View>
                    ) : (
                      <SecondaryButton label={t('layby.sign')} onPress={() => setSignOpen(true)} />
                    )}
                  </View>
                ) : null}
              </View>
            </>
          ) : !session && plan?.eligible ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => openLogin('/checkout')}
              style={({ pressed }) => [styles.laybyGuestHint, styles.block, pressed && styles.pressed]}>
              <Text style={[styles.laybyGuestHintText, styles.flex]}>{t('checkout.guestLaybyHint')}</Text>
              <Text style={styles.guestSignInText}>{t('checkout.signInLink')}</Text>
            </Pressable>
          ) : plan?.blockedBy?.length ? (
            <Text style={[styles.dashed, styles.block]}>
              {t('layby.blockedDeals', { items: plan.blockedBy.slice(0, 4).join(', ') + (plan.blockedBy.length > 4 ? '…' : '') })}
            </Text>
          ) : session && quote.data && quote.data.subtotal > 0 && quote.data.subtotal < LAYBY.MIN_ORDER && market !== 'eu' ? (
            <Text style={[styles.dashed, styles.block]}>{t('layby.notEligible', { min: formatMoney(LAYBY.MIN_ORDER) })}</Text>
          ) : null}

          {!laybyOn ? (
            <>
              <Text style={[sectionLabel, styles.block]}>{t('checkout.discountCode').toUpperCase()}</Text>
              <View style={styles.section}>
                <Text style={styles.hint}>{t('checkout.discountHint')}</Text>
                {appliedCode && discount ? (
                  <View style={styles.codeRow}>
                    <Ionicons name="pricetag" size={18} color={colors.accentText} />
                    <Text style={[styles.signedText, styles.flex]}>
                      {t('checkout.discountLine', { code: discount.code, rate: discount.rate })}
                    </Text>
                    <TextButton
                      label={t('checkout.removeDiscount')}
                      muted
                      onPress={() => {
                        setAppliedCode(null);
                        setDiscountInput('');
                        setDiscountError(null);
                      }}
                    />
                  </View>
                ) : (
                  <View style={styles.codeRow}>
                    <Field
                      style={styles.codeInput}
                      value={discountInput}
                      onChangeText={(v) => {
                        setDiscountInput(v);
                        setDiscountError(null);
                      }}
                      placeholder={t('checkout.discountPlaceholder')}
                      accessibilityLabel={t('checkout.discountCode')}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      returnKeyType="done"
                      onSubmitEditing={() => void applyDiscount()}
                    />
                    <Pressable
                      accessibilityRole="button"
                      disabled={!discountInput.trim() || checkingCode}
                      onPress={() => void applyDiscount()}
                      style={({ pressed }) => [styles.apply, (!discountInput.trim() || checkingCode) && styles.disabled, pressed && styles.pressed]}>
                      <Text style={styles.applyLabel}>{checkingCode ? t('checkout.checkingDiscount') : t('checkout.applyDiscount')}</Text>
                    </Pressable>
                  </View>
                )}
                {discountError ? <Text style={styles.error}>{discountError}</Text> : null}
              </View>
            </>
          ) : null}

          <Text style={[sectionLabel, styles.block]}>{t('checkout.summary').toUpperCase()}</Text>
          <View style={styles.section}>
            {shown ? (
              <>
                {offer?.gifts.map((gift) => (
                  <View key={`${gift.code}-${gift.name}-${gift.forCode ?? 'order'}`} style={styles.gift}>
                    <View style={styles.giftImage}>
                      <Image source={{ uri: `${shopUrl()}${gift.image}` }} style={styles.giftPhoto} contentFit="contain" />
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.giftTag}>{t('checkout.freeGift').toUpperCase()}</Text>
                      <Text style={styles.giftName}>
                        {gift.qty} × {gift.name}
                      </Text>
                      <Text style={styles.giftWhy}>{gift.forCode ? t('checkout.giftWith', { code: gift.forCode }) : `Black Friday · ${gift.reason}`}</Text>
                    </View>
                    <Text style={styles.giftFree}>{t('checkout.free').toUpperCase()}</Text>
                  </View>
                ))}
                {laybyOn && plan ? (
                  <>
                    <Row label={t('checkout.merchandise')} value={formatMoney(plan.subtotal)} />
                    <Row label={t('checkout.shipping')} value={formatMoney(plan.shipping)} />
                    <Row label={t('checkout.vat', { rate: plan.vat.rate })} value={formatMoney(plan.vat.amount)} />
                    <View style={styles.divider} />
                    <Row label={t('layby.total')} value={formatMoney(plan.total)} />
                    <Row label={t('layby.today')} value={formatMoney(plan.deposit)} bold />
                    <Text style={styles.hint}>{t('layby.point3')}</Text>
                  </>
                ) : (
                  <>
                    <Row label={t('checkout.merchandise')} value={formatMoney(shown.subtotal)} />
                    {offer?.discounts.map((d) => (
                      <Row key={d.label} label={t('checkout.bfLine', { label: d.label })} value={`-${formatMoney(d.amount)}`} green />
                    ))}
                    {discount ? (
                      <Row
                        label={t('checkout.discountLine', { code: discount.code, rate: discount.rate })}
                        value={discount.amount > 0 ? `-${formatMoney(discount.amount)}` : formatMoney(0)}
                        green
                      />
                    ) : null}
                    <Row label={t('checkout.shipping')} value={formatMoney(shown.shipping)} />
                    <Row label={t('checkout.vat', { rate: shown.vat.rate })} value={formatMoney(shown.vat.amount)} />
                    <View style={styles.divider} />
                    <Row label={t('checkout.total')} value={formatMoney(shown.total)} bold />
                  </>
                )}
              </>
            ) : (
              <Text style={styles.hint}>{quote.isError ? "Can't load the shop" : '…'}</Text>
            )}
            <Text style={styles.hint}>{t('checkout.totalsNote')}</Text>
          </View>

          {totalChangedNotice ? (
            <View style={styles.changedBanner}>
              <Ionicons name="alert-circle" size={18} color={colors.warn} />
              <Text style={styles.changedBannerText}>{t('checkout.totalChanged')}</Text>
            </View>
          ) : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {session && payments.pending && !busy ? (
            <View style={styles.pending}>
              <Text style={styles.pendingTitle}>{t('payment.pendingTitle')}</Text>
              <Text style={styles.pendingBody}>{t('payment.pendingBody')}</Text>
              <SecondaryButton
                label={t('payment.checkAgain')}
                disabled={payments.checking}
                onPress={() => void payments.recheck()}
              />
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            disabled={!canPay || !!busy || (!!session && payments.checking)}
            onPress={() => {
              pressHaptic();
              void pay();
            }}
            style={({ pressed }) => [
              styles.payBtn,
              (!canPay || !!busy || (!!session && payments.checking)) && styles.disabled,
              pressed && styles.pressed,
            ]}>
            <Ionicons name="lock-closed" size={16} color="#FFFFFF" />
            <Text style={styles.payBtnLabel}>{payButtonLabel}</Text>
          </Pressable>

          <Text style={styles.agree}>
            {t('checkout.agreeBefore')}{' '}
            <Text style={styles.link} onPress={() => openSitePage('terms')}>
              {t('checkout.terms')}
            </Text>{' '}
            {t('checkout.agreeAnd')}{' '}
            <Text style={styles.link} onPress={() => openSitePage('returns')}>
              {t('checkout.returnsPolicy')}
            </Text>
            {t('checkout.agreeAfter')}
          </Text>
        </FormScroll>
      </View>

      {session && plan?.eligible && signOpen ? (
        <LaybySignSheet
          visible
          plan={plan}
          email={email}
          namePlaceholder={name}
          onClose={() => setSignOpen(false)}
          onSigned={(next) => {
            setSigned(next);
            setSignOpen(false);
            setError(null);
          }}
        />
      ) : null}
      <ActionSheet
        visible={countryOpen}
        title={t('checkout.country')}
        onClose={() => setCountryOpen(false)}
        options={countries.map((item) => ({
          label: item.name,
          icon: country === item.name ? 'checkmark-circle' : 'ellipse-outline',
          onPress: () => setCountry(item.name),
        }))}
      />
    </Screen>
  );
}

function Row({ label, value, bold, green }: { label: string; value: string; bold?: boolean; green?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, styles.flex, bold && styles.bold, green && styles.green]}>{label}</Text>
      <Text style={[styles.rowValue, bold && styles.bold, green && styles.green]}>{value}</Text>
    </View>
  );
}

function PayOption({ selected, title, sub, onPress }: { selected: boolean; title: string; sub: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.ship, styles.payOption, selected && styles.shipOn, pressed && styles.pressed]}>
      <View style={[styles.radio, styles.radioTop, selected && styles.radioOn]}>{selected ? <View style={styles.radioDot} /> : null}</View>
      <View style={styles.flex}>
        <Text style={styles.shipLabel}>{title}</Text>
        <Text style={styles.optionSub}>{sub}</Text>
      </View>
    </Pressable>
  );
}

function longDate(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
}

const useStyles = makeStyles(({ colors }) => ({
  backdrop: {
    flex: 1,
    backgroundColor: '#F5F5F7',
  },
  guestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: colors.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginBottom: 8,
  },
  guestBannerText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.muted,
  },
  guestBannerBold: {
    fontFamily: fonts.bodySemi,
    color: colors.text,
  },
  guestSignIn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  guestSignInText: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    color: colors.text,
  },
  laybyGuestHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: colors.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  laybyGuestHintText: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  block: { marginTop: 18 },
  section: {
    gap: 14,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  ship: {
    minHeight: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bg,
  },
  shipOn: { borderWidth: 1.5, borderColor: '#111111', backgroundColor: '#FAFAFB' },
  pressed: { opacity: 0.85 },
  shipCopy: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: '#111111' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#111111' },
  shipLabel: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.text },
  country: {
    height: 48,
    borderRadius: radius.input,
    backgroundColor: '#F5F5F7',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countryRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 2 },
  rowLabel: { fontFamily: fonts.body, fontSize: 15, color: colors.muted },
  rowValue: { fontFamily: fonts.body, fontSize: 15, color: colors.text, fontVariant: ['tabular-nums'] },
  bold: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  hint: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, marginTop: 4, marginBottom: 4 },
  error: { fontFamily: fonts.body, fontSize: 14, color: colors.danger, marginBottom: 6 },
  changedBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#FFF7E6',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(196, 132, 12, 0.35)',
    marginTop: 4,
  },
  changedBannerText: {
    flex: 1,
    fontFamily: fonts.bodySemi,
    fontSize: 13.5,
    lineHeight: 19,
    color: '#8A5A00',
  },
  pending: { gap: 8, padding: 16, borderRadius: 16, backgroundColor: colors.bg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, marginBottom: 6 },
  pendingTitle: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.warn },
  pendingBody: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.text },
  flex: { flex: 1 },
  note: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.muted, backgroundColor: '#F5F5F7', borderRadius: 10, padding: 10 },
  link: { fontFamily: fonts.bodySemi, color: colors.text, textDecorationLine: 'underline' },
  agree: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.muted, textAlign: 'center', marginTop: 4, marginBottom: 24 },
  payBtn: {
    marginTop: 8,
    height: 54,
    borderRadius: radius.chip,
    backgroundColor: '#58B82C',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  payBtnLabel: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  payOption: { alignItems: 'flex-start', paddingVertical: 12, gap: 10, justifyContent: 'flex-start' },
  radioTop: { marginTop: 2 },
  optionSub: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.muted, marginTop: 2 },
  plan: { gap: 8, padding: 14, borderRadius: 12, backgroundColor: '#F5F5F7' },
  bullet: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.muted },
  signedRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  signedText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  dashed: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  codeInput: { flex: 1 },
  apply: { height: 48, paddingHorizontal: 18, borderRadius: radius.input, backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center' },
  applyLabel: { fontFamily: fonts.bodySemi, fontSize: 14, color: '#FFFFFF' },
  disabled: { opacity: 0.45 },
  green: { color: colors.accentText },
  gift: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  giftImage: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: colors.photo,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  giftPhoto: { width: 36, height: 36 },
  giftTag: { fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 0.8, color: colors.accentText },
  giftName: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  giftWhy: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  giftFree: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentText },
}));
