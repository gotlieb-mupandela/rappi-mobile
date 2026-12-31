import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useLocale } from '@/src/i18n/LocaleProvider';
import { tapHaptic } from '@/src/lib/haptics';
import { countdownParts, newYearPhase } from '@/src/lib/newYear';
import { makeStyles } from '@/src/lib/theme';
import { fonts, radius } from '@/src/theme';

const pad = (n: number) => String(n).padStart(2, '0');

/** Calm, minimal New Year countdown / greeting card (auto 27 Dec – 7 Jan, Windhoek time). */
export function NewYearCard() {
  const { t } = useLocale();
  const styles = useStyles();
  const [now, setNow] = useState(() => Date.now());
  const phase = newYearPhase(now);

  useEffect(() => {
    if (!phase || phase.phase !== 'countdown') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [phase?.phase]);

  if (!phase) return null;

  const countdown = phase.phase === 'countdown' ? countdownParts(phase.target - now) : null;
  const units = countdown
    ? [
        { val: countdown.days, label: t('newYear.days'), accent: false },
        { val: countdown.hours, label: t('newYear.hours'), accent: false },
        { val: countdown.minutes, label: t('newYear.mins'), accent: false },
        { val: countdown.seconds, label: t('newYear.secs'), accent: true },
      ]
    : [];

  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>
        {(countdown ? t('newYear.eyebrowCountdown', { year: phase.year }) : t('newYear.eyebrowCelebrate')).toUpperCase()}
      </Text>
      <Text style={styles.title}>
        {countdown ? t('newYear.titleCountdown', { year: phase.year }) : t('newYear.titleCelebrate', { year: phase.year })}
      </Text>
      <Text style={styles.sub}>
        {countdown ? t('newYear.subCountdown') : t('newYear.subCelebrate', { year: phase.year })}
      </Text>

      {countdown ? (
        <View style={styles.timerRow}>
          {units.map((u) => (
            <View key={u.label} style={styles.unit}>
              <Text style={[styles.unitVal, u.accent && styles.unitAccent]}>{pad(u.val)}</Text>
              <Text style={styles.unitLabel}>{u.label.toUpperCase()}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          tapHaptic();
          router.navigate('/(tabs)/shop');
        }}
        style={({ pressed }) => [styles.cta, pressed && styles.pressed]}>
        <Text style={styles.ctaText}>{countdown ? t('newYear.ctaCountdown') : t('newYear.ctaCelebrate')}</Text>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  card: {
    backgroundColor: '#0B0F17',
    borderRadius: 18,
    padding: 18,
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  eyebrow: {
    fontFamily: fonts.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1.4,
    color: '#F2C45A',
  },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 26,
    lineHeight: 29,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    color: '#FFFFFF',
  },
  sub: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: 'rgba(255,255,255,0.68)',
  },
  timerRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  unit: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  unitVal: {
    fontFamily: fonts.displayBold,
    fontSize: 26,
    lineHeight: 28,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  unitAccent: {
    color: '#9DFF6B',
  },
  unitLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 9.5,
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.55)',
  },
  cta: {
    marginTop: 8,
    height: 44,
    borderRadius: radius.chip,
    backgroundColor: '#58B82C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  pressed: { opacity: 0.85 },
}));
