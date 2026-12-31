import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import { shopUrl } from '@/src/api/client';
import {
  checkCreatorSlugAvailable,
  claimCreatorLink,
  fetchCreatorDashboard,
  renameCreatorLink,
} from '@/src/api/creator';
import { EmptyState, ErrorState, Screen } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { useAuth } from '@/src/lib/auth';
import {
  CREATOR_COOKIE_DAYS,
  CREATOR_DEFAULT_RATE,
  CREATOR_HOLD_DAYS,
  creatorLast30Total,
  creatorLink,
  isCreatorSlug,
  sanitizeCreatorSlug,
  type CreatorCommissionStatus,
} from '@/src/lib/creator';
import { openLogin } from '@/src/lib/navigation';
import { formatOrderDate } from '@/src/lib/orders';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { useToast } from '@/src/lib/toast';
import { fonts, radius, space } from '@/src/theme';

const STATUS_STYLE: Record<CreatorCommissionStatus, { bg: string; fg: string; key: string }> = {
  pending: { bg: '#FFF4DC', fg: '#8A5A00', key: 'creator.statusPending' },
  approved: { bg: 'rgba(88, 184, 44, 0.14)', fg: '#24800b', key: 'creator.statusApproved' },
  paid: { bg: '#F0F0F2', fg: '#3A3E3A', key: 'creator.statusPaid' },
  void: { bg: '#F0F0F2', fg: '#8E8E93', key: 'creator.statusVoid' },
};

export default function CreatorScreen() {
  const { formatMoney, intlLocale, t } = useLocale();
  const { colors, sectionLabel } = useTheme();
  const styles = useStyles();
  const { session, ready } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [renaming, setRenaming] = useState(false);

  const dashboard = useQuery({
    queryKey: ['creator-dashboard', session?.user.id],
    queryFn: fetchCreatorDashboard,
    enabled: !!session?.user.id,
    staleTime: 0,
  });

  const data = dashboard.data;
  const siteBase = (() => {
    try {
      return shopUrl();
    } catch {
      return 'https://www.rappisportshub.com';
    }
  })();
  const link = data ? creatorLink(siteBase, data.slug) : '';
  const last30 = data ? creatorLast30Total(data.sales) : 0;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['creator-dashboard'] });
  };

  const shareLink = async () => {
    if (!link) return;
    try {
      await Share.share({
        title: 'Rappi Sports Hub',
        message: `${t('creator.shareText')} ${link}`,
        url: link,
      });
    } catch {
      // User dismissed share sheet.
    }
  };

  const copyLink = async () => {
    if (!link) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(link);
        toast.show(t('creator.copied'), { icon: 'checkmark-circle' });
        return;
      } catch {
        // Fall back to share sheet below.
      }
    }
    await shareLink();
  };

  return (
    <Screen title={t('creator.title')} back>
      <View style={styles.backdrop}>
        {ready && !session ? (
          <EmptyState
            icon="link-outline"
            message={t('creator.getBody', { rate: CREATOR_DEFAULT_RATE })}
            action={t('auth.signIn')}
            onPress={() => openLogin('/creator')}
          />
        ) : dashboard.isPending ? (
          <View style={styles.content}>
            <View style={[styles.skeleton, { height: 180 }]} />
            <View style={[styles.skeleton, { height: 130 }]} />
          </View>
        ) : dashboard.isError ? (
          <ErrorState message="Can't load your creator link" onRetry={() => dashboard.refetch()} />
        ) : !data ? (
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <SlugForm mode="create" siteBase={siteBase} onDone={refresh} />
          </ScrollView>
        ) : (
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl refreshing={dashboard.isRefetching} onRefresh={() => dashboard.refetch()} tintColor={colors.accent} />
            }>
            <View style={styles.statusRow}>
              <View style={[styles.statusPill, data.active ? styles.statusActive : styles.statusPaused]}>
                <View style={[styles.statusDot, { backgroundColor: data.active ? '#58B82C' : '#8E8E93' }]} />
                <Text style={[styles.statusText, { color: data.active ? '#24800b' : colors.muted }]}>
                  {data.active ? t('creator.active') : t('creator.paused')}
                </Text>
              </View>
              <Text style={styles.rateMeta}>{Number(data.rate)}% {t('creator.commission').toLowerCase()}</Text>
            </View>

            {!data.active ? (
              <View style={styles.pausedBanner}>
                <Text style={styles.pausedBannerText}>{t('creator.pausedNote')}</Text>
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.cardLabel}>{t('creator.yourLink')}</Text>
              <View style={styles.urlBox}>
                <Text style={styles.urlText} selectable numberOfLines={1} adjustsFontSizeToFit>
                  {link.replace(/^https?:\/\//, '')}
                </Text>
              </View>

              <View style={styles.actionRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void copyLink()}
                  style={({ pressed }) => [styles.actionDark, pressed && styles.pressed]}>
                  <Ionicons name="copy-outline" size={15} color="#FFFFFF" />
                  <Text style={styles.actionDarkText}>{t('creator.copy')}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void shareLink()}
                  style={({ pressed }) => [styles.actionSoft, pressed && styles.pressed]}>
                  <Ionicons name="share-outline" size={16} color={colors.text} />
                  <Text style={styles.actionSoftText}>{t('creator.share')}</Text>
                </Pressable>
                {!renaming ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setRenaming(true)}
                    style={({ pressed }) => [styles.actionSoft, pressed && styles.pressed]}>
                    <Ionicons name="pencil-outline" size={15} color={colors.text} />
                    <Text style={styles.actionSoftText}>{t('creator.change')}</Text>
                  </Pressable>
                ) : null}
              </View>

              {renaming ? (
                <SlugForm
                  mode="rename"
                  current={data.slug}
                  siteBase={siteBase}
                  onDone={() => {
                    setRenaming(false);
                    refresh();
                  }}
                  onCancel={() => setRenaming(false)}
                />
              ) : null}

              <Text style={styles.hint}>
                {t('creator.linkHint', { days: CREATOR_COOKIE_DAYS, rate: Number(data.rate) })}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardLabel}>{t('creator.last30')}</Text>
              <Text style={styles.bigAmount}>{formatMoney(last30)}</Text>
              <View style={styles.metricsRow}>
                <View style={styles.metric}>
                  <Text style={styles.metricLabel}>{t('creator.clicks')}</Text>
                  <Text style={styles.metricVal}>{data.clicks}</Text>
                  <Text style={styles.metricSub}>{t('creator.clicks30d', { n: data.clicks30d })}</Text>
                </View>
                <View style={[styles.metric, styles.metricBorder]}>
                  <Text style={styles.metricLabel}>{t('creator.orders')}</Text>
                  <Text style={styles.metricVal}>{data.orders}</Text>
                </View>
                <View style={[styles.metric, styles.metricBorder]}>
                  <Text style={styles.metricLabel}>{t('creator.commission')}</Text>
                  <Text style={styles.metricVal}>{Number(data.rate)}%</Text>
                </View>
              </View>
            </View>

            <View style={styles.card}>
              <BalanceRow
                label={t('creator.readyToPay')}
                hint={t('creator.readyHint')}
                value={formatMoney(Number(data.approved))}
                accent
              />
              <View style={styles.divider} />
              <BalanceRow
                label={t('creator.pending')}
                hint={t('creator.pendingHint', { days: CREATOR_HOLD_DAYS })}
                value={formatMoney(Number(data.pending))}
              />
              <View style={styles.divider} />
              <BalanceRow label={t('creator.paidOut')} value={formatMoney(Number(data.paid))} />
            </View>

            <Text style={[sectionLabel, styles.block]}>{t('creator.sales').toUpperCase()}</Text>
            <View style={styles.card}>
              {data.sales.length === 0 ? (
                <Text style={styles.hint}>{t('creator.noSales')}</Text>
              ) : (
                data.sales.map((sale, index) => {
                  const st = STATUS_STYLE[sale.status] ?? STATUS_STYLE.pending;
                  return (
                    <View key={`${sale.created_at}-${index}`} style={[styles.saleRow, index > 0 && styles.saleBorder]}>
                      <View style={styles.flex}>
                        <Text style={styles.saleDate}>{formatOrderDate(sale.created_at, intlLocale)}</Text>
                        <Text style={styles.saleMeta}>
                          {t('creator.saleLabel')} {formatMoney(Number(sale.base_amount))}
                          {sale.is_layby ? ` · ${t('creator.layby')}` : ''}
                        </Text>
                        {sale.status === 'pending' ? (
                          <Text style={styles.saleMeta}>
                            {sale.available_at
                              ? t('creator.payableFrom', { date: formatOrderDate(sale.available_at, intlLocale) })
                              : t('creator.whenLaybyPaid')}
                          </Text>
                        ) : null}
                      </View>
                      <View style={styles.saleRight}>
                        <Text style={[styles.saleAmount, sale.status === 'void' && styles.saleVoid]}>
                          {formatMoney(Number(sale.amount))}
                        </Text>
                        <View style={[styles.badge, { backgroundColor: st.bg }]}>
                          <Text style={[styles.badgeText, { color: st.fg }]}>{t(st.key)}</Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            {data.payouts.length > 0 ? (
              <>
                <Text style={[sectionLabel, styles.block]}>{t('creator.payouts').toUpperCase()}</Text>
                <View style={styles.card}>
                  {data.payouts.map((payout, index) => (
                    <View key={`${payout.created_at}-${index}`} style={[styles.saleRow, index > 0 && styles.saleBorder]}>
                      <View style={styles.flex}>
                        <Text style={styles.saleDate}>{formatOrderDate(payout.created_at, intlLocale)}</Text>
                        {payout.reference ? <Text style={styles.saleMeta}>{payout.reference}</Text> : null}
                      </View>
                      <Text style={styles.saleAmount}>{formatMoney(Number(payout.amount))}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </ScrollView>
        )}
      </View>
    </Screen>
  );
}

function BalanceRow({ label, hint, value, accent }: { label: string; hint?: string; value: string; accent?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.balRow}>
      <View style={styles.flex}>
        <Text style={styles.balLabel}>{label}</Text>
        {hint ? <Text style={styles.balHint}>{hint}</Text> : null}
      </View>
      <Text style={[styles.balValue, accent && styles.balAccent]}>{value}</Text>
    </View>
  );
}

function SlugForm({
  mode,
  current = '',
  siteBase,
  onDone,
  onCancel,
}: {
  mode: 'create' | 'rename';
  current?: string;
  siteBase: string;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const styles = useStyles();
  const toast = useToast();
  const [slug, setSlug] = useState(current);
  const [checked, setChecked] = useState<{ slug: string; available: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = isCreatorSlug(slug);
  const same = mode === 'rename' && slug === current;

  useEffect(() => {
    if (!valid || same) return;
    let alive = true;
    const timer = setTimeout(() => {
      void checkCreatorSlugAvailable(slug)
        .then((available) => {
          if (alive) setChecked({ slug, available });
        })
        .catch(() => {
          // Leave checking state quiet on transient failure.
        });
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [slug, valid, same]);

  const state = !slug
    ? 'empty'
    : !valid
      ? 'invalid'
      : same
        ? 'same'
        : checked?.slug !== slug
          ? 'checking'
          : checked.available
            ? 'available'
            : 'taken';

  const submit = async () => {
    if (state !== 'available' || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = mode === 'create' ? await claimCreatorLink(slug) : await renameCreatorLink(slug);
      if (res.ok) {
        toast.show(t(mode === 'create' ? 'creator.created' : 'creator.renamed'), { icon: 'checkmark-circle' });
        onDone();
        return;
      }
      if (res.code === 'taken') {
        setChecked({ slug, available: false });
        setError(t('creator.taken'));
      } else if (res.code === 'confirm_email') {
        setError(t('creator.confirmEmail'));
      } else if (res.code === 'exists' || res.code === 'missing') {
        onDone();
      } else {
        setError(t('creator.createFailed'));
      }
    } finally {
      setBusy(false);
    }
  };

  const preview = creatorLink(siteBase, slug).replace(/^https?:\/\//, '');

  return (
    <View style={mode === 'create' ? styles.card : styles.renameWrap}>
      {mode === 'create' ? (
        <>
          <Text style={styles.createTitle}>{t('creator.getTitle')}</Text>
          <Text style={styles.createBody}>{t('creator.getBody', { rate: CREATOR_DEFAULT_RATE })}</Text>
        </>
      ) : null}

      <Text style={styles.fieldLabel}>{t(mode === 'create' ? 'creator.linkName' : 'creator.newLinkName')}</Text>
      <View style={styles.slugInputWrap}>
        <Text style={styles.slugPrefix}>/r/</Text>
        <TextInput
          value={slug}
          onChangeText={(raw) => {
            setSlug(sanitizeCreatorSlug(raw));
            setError(null);
          }}
          placeholder="yourname"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
          style={styles.slugInput}
        />
      </View>

      <View style={styles.stateRow}>
        {state === 'available' ? <Ionicons name="checkmark-circle" size={16} color="#24800b" /> : null}
        {state === 'taken' || state === 'invalid' ? <Ionicons name="close-circle" size={16} color={colors.danger} /> : null}
        <Text
          style={[
            styles.stateText,
            state === 'available' && styles.stateAvailable,
            (state === 'taken' || state === 'invalid') && styles.stateError,
          ]}>
          {state === 'available'
            ? `${t('creator.available')}: ${preview}`
            : state === 'taken'
              ? t('creator.taken')
              : state === 'invalid'
                ? t('creator.invalid')
                : state === 'checking'
                  ? t('creator.checking')
                  : state === 'same'
                    ? t('creator.renameHint')
                    : t(mode === 'create' ? 'creator.linkNameHint' : 'creator.renameHint')}
        </Text>
      </View>

      {error ? <Text style={styles.errText}>{error}</Text> : null}

      <View style={styles.formButtons}>
        <Pressable
          accessibilityRole="button"
          disabled={state !== 'available' || busy}
          onPress={() => void submit()}
          style={({ pressed }) => [
            styles.primaryPill,
            (state !== 'available' || busy) && styles.disabled,
            pressed && styles.pressed,
          ]}>
          <Text style={styles.primaryPillText}>
            {busy ? t('creator.creating') : t(mode === 'create' ? 'creator.create' : 'creator.saveLink')}
          </Text>
        </Pressable>
        {onCancel ? (
          <Pressable
            accessibilityRole="button"
            onPress={onCancel}
            style={({ pressed }) => [styles.cancelPill, pressed && styles.pressed]}>
            <Text style={styles.cancelPillText}>{t('common.cancel')}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  backdrop: { flex: 1, backgroundColor: '#F5F5F7' },
  content: { padding: space.screen, gap: 14, paddingBottom: 48 },
  skeleton: { borderRadius: 16, backgroundColor: '#E8E8EC' },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusActive: { backgroundColor: 'rgba(88, 184, 44, 0.14)' },
  statusPaused: { backgroundColor: '#E8E8EC' },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontFamily: fonts.bodySemi, fontSize: 12 },
  rateMeta: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.muted },
  pausedBanner: {
    backgroundColor: '#FFF4DC',
    borderRadius: 14,
    padding: 14,
  },
  pausedBannerText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: '#8A5A00' },
  card: {
    backgroundColor: colors.bg,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  cardLabel: { fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 0.4, color: colors.muted },
  urlBox: {
    backgroundColor: '#F5F5F7',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  urlText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionDark: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: radius.chip,
    backgroundColor: '#111111',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionDarkText: { fontFamily: fonts.bodySemi, fontSize: 13.5, color: '#FFFFFF' },
  actionSoft: {
    height: 40,
    paddingHorizontal: 15,
    borderRadius: radius.chip,
    backgroundColor: '#F5F5F7',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionSoftText: { fontFamily: fonts.bodySemi, fontSize: 13.5, color: colors.text },
  hint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.muted },
  bigAmount: {
    fontFamily: fonts.bodyBold,
    fontSize: 34,
    letterSpacing: -0.8,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  metricsRow: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: 12,
  },
  metric: { flex: 1, gap: 2 },
  metricBorder: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.border,
    paddingLeft: 12,
  },
  metricLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  metricVal: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.text, fontVariant: ['tabular-nums'] },
  metricSub: { fontFamily: fonts.body, fontSize: 11, color: colors.muted },
  balRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 2 },
  balLabel: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.text },
  balHint: { fontFamily: fonts.body, fontSize: 12.5, color: colors.muted, marginTop: 2 },
  balValue: { fontFamily: fonts.bodyBold, fontSize: 20, color: colors.text, fontVariant: ['tabular-nums'] },
  balAccent: { color: '#24800b' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  block: { marginTop: 8 },
  saleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  saleBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 12 },
  saleDate: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  saleMeta: { fontFamily: fonts.body, fontSize: 12.5, color: colors.muted, marginTop: 2 },
  saleRight: { alignItems: 'flex-end', gap: 4 },
  saleAmount: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text, fontVariant: ['tabular-nums'] },
  saleVoid: { color: colors.muted, textDecorationLine: 'line-through' },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontFamily: fonts.bodySemi, fontSize: 11 },
  flex: { flex: 1 },
  createTitle: { fontFamily: fonts.bodyBold, fontSize: 22, letterSpacing: -0.3, color: colors.text },
  createBody: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted },
  renameWrap: { gap: 10, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  fieldLabel: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.text, marginTop: 2 },
  slugInputWrap: {
    height: 48,
    borderRadius: radius.chip,
    backgroundColor: '#F5F5F7',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  slugPrefix: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.muted },
  slugInput: {
    flex: 1,
    height: 44,
    fontFamily: fonts.bodySemi,
    fontSize: 15,
    color: colors.text,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  stateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stateText: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  stateAvailable: { fontFamily: fonts.bodySemi, color: '#24800b' },
  stateError: { color: colors.danger },
  errText: { fontFamily: fonts.body, fontSize: 13, color: colors.danger },
  formButtons: { flexDirection: 'row', gap: 10, marginTop: 4 },
  primaryPill: {
    flex: 1,
    height: 48,
    borderRadius: radius.chip,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryPillText: { fontFamily: fonts.bodySemi, fontSize: 14.5, color: '#FFFFFF' },
  cancelPill: {
    height: 48,
    borderRadius: radius.chip,
    backgroundColor: '#F5F5F7',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  cancelPillText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.8 },
}));
