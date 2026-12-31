import Ionicons from '@expo/vector-icons/Ionicons';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { trackingStage, type LiveTracking } from '@/src/api/tracking';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { formatOrderDate, orderStatusLabel } from '@/src/lib/orders';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { fonts, radius } from '@/src/theme';

type Props = {
  status: string;
  createdAt?: string | null;
  pickup?: boolean;
  courier?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  live?: LiveTracking | null;
  loading?: boolean;
};

function formatEventTime(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function TrackingView({
  status,
  createdAt,
  pickup,
  courier,
  trackingNumber,
  trackingUrl,
  live,
  loading,
}: Props) {
  const { intlLocale, market, t } = useLocale();
  const { colors } = useTheme();
  const styles = useStyles();
  const language = market === 'eu' ? 'fr' : 'en';

  const cancelled = status.toLowerCase() === 'cancelled';
  const stage = trackingStage(status, live);

  const headline = (() => {
    if (cancelled) return t('orders.cancelled');
    if (live?.status === 'delivered') return t('orders.delivered');
    if (live?.status === 'transit') return t('orders.inTransit');
    return orderStatusLabel(status, language) ?? t('orders.received');
  })();

  const etaText = live?.eta ? formatOrderDate(live.eta, intlLocale) : null;
  const subtitle = etaText
    ? t('orders.estimatedDelivery', { date: etaText })
    : live?.description || (createdAt ? formatOrderDate(createdAt, intlLocale) : null);

  const stages = [
    t('orders.stageOrdered'),
    t('orders.stageShipped'),
    t('orders.stageTransit'),
    t('orders.stageDelivered'),
  ];

  const openCarrier = () => {
    if (trackingUrl) void Linking.openURL(trackingUrl);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.headerBlock}>
        {live ? (
          <View style={styles.livePill}>
            <View style={styles.liveDot} />
            <Text style={styles.livePillText}>{t('orders.liveDhl')}</Text>
          </View>
        ) : courier ? (
          <View style={styles.courierPill}>
            <Text style={styles.courierPillText}>{courier}</Text>
          </View>
        ) : null}

        <Text style={styles.headline}>{headline}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>

      {!cancelled && !pickup ? (
        <View style={styles.progressWrap}>
          <View style={styles.segments}>
            {stages.map((label, idx) => {
              const active = idx < stage;
              return <View key={label} style={[styles.segment, active && styles.segmentOn]} />;
            })}
          </View>
          <View style={styles.stageLabels}>
            {stages.map((label, idx) => {
              const current = idx + 1 === stage;
              return (
                <Text key={label} style={[styles.stageLabel, current && styles.stageLabelCurrent]} numberOfLines={1}>
                  {label}
                </Text>
              );
            })}
          </View>
        </View>
      ) : null}

      {trackingNumber ? (
        <View style={styles.trackingBox}>
          <View style={styles.flex}>
            <Text style={styles.trackingLabel}>
              {courier ? `${courier} · ` : ''}
              {t('orders.trackingNumber')}
            </Text>
            <Text style={styles.trackingValue} selectable>
              {trackingNumber}
            </Text>
          </View>
          {trackingUrl ? (
            <Pressable
              accessibilityRole="link"
              onPress={openCarrier}
              style={({ pressed }) => [styles.openBtn, pressed && styles.pressed]}>
              <Text style={styles.openBtnText}>{t('orders.openDhl')}</Text>
              <Ionicons name="open-outline" size={13} color={colors.text} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {loading && !live ? (
        <View style={styles.loadingRow}>
          <Text style={styles.loadingText}>{t('orders.liveDhl')}…</Text>
        </View>
      ) : null}

      {live?.events && live.events.length > 0 ? (
        <View style={styles.timeline}>
          <Text style={styles.timelineTitle}>{t('orders.trackingUpdates').toUpperCase()}</Text>
          {live.events.slice(0, 8).map((ev, index) => {
            const first = index === 0;
            const last = index === Math.min(live.events.length, 8) - 1;
            const when = formatEventTime(ev.at, intlLocale);
            return (
              <View key={`${ev.at}-${index}`} style={styles.eventRow}>
                <View style={styles.rail}>
                  <View style={[styles.dotWrap, first && styles.dotWrapFirst]}>
                    <View style={[styles.dot, first && styles.dotFirst]} />
                  </View>
                  {!last ? <View style={styles.railLine} /> : null}
                </View>
                <View style={[styles.eventBody, !last && styles.eventBodySpaced]}>
                  <Text style={[styles.eventTitle, first && styles.eventTitleFirst]}>{ev.description}</Text>
                  <Text style={styles.eventMeta}>
                    {[ev.location, when].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  wrap: {
    backgroundColor: colors.bg,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: 18,
    gap: 16,
  },
  headerBlock: { gap: 4 },
  livePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(88, 184, 44, 0.12)',
    marginBottom: 4,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#58B82C',
  },
  livePillText: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    color: '#24800b',
  },
  courierPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#F5F5F7',
    marginBottom: 4,
  },
  courierPillText: {
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    color: colors.muted,
  },
  headline: {
    fontFamily: fonts.bodyBold,
    fontSize: 24,
    letterSpacing: -0.4,
    color: colors.text,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.muted,
  },
  progressWrap: { gap: 8 },
  segments: { flexDirection: 'row', gap: 6 },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#E5E5EA',
  },
  segmentOn: {
    backgroundColor: '#111111',
  },
  stageLabels: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  stageLabel: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 11,
    color: '#8E8E93',
    textAlign: 'center',
  },
  stageLabelCurrent: {
    fontFamily: fonts.bodySemi,
    color: colors.text,
  },
  trackingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F5F5F7',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  flex: { flex: 1 },
  trackingLabel: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.muted,
  },
  trackingValue: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    color: colors.text,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.chip,
    backgroundColor: colors.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  openBtnText: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    color: colors.text,
  },
  pressed: { opacity: 0.75 },
  loadingRow: { paddingVertical: 4 },
  loadingText: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  timeline: {
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    gap: 10,
  },
  timelineTitle: {
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    letterSpacing: 0.6,
    color: colors.muted,
    marginBottom: 2,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  rail: {
    width: 18,
    alignItems: 'center',
  },
  dotWrap: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotWrapFirst: {
    backgroundColor: 'rgba(88, 184, 44, 0.16)',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D1D1D6',
  },
  dotFirst: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#58B82C',
  },
  railLine: {
    flex: 1,
    width: 1.5,
    backgroundColor: '#E5E5EA',
    marginVertical: 2,
  },
  eventBody: {
    flex: 1,
    paddingTop: 1,
  },
  eventBodySpaced: {
    paddingBottom: 14,
  },
  eventTitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 19,
    color: colors.text,
  },
  eventTitleFirst: {
    fontFamily: fonts.bodySemi,
  },
  eventMeta: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
}));
