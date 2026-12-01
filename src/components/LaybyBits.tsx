import { Text, View } from 'react-native';

import { useLocale } from '@/src/i18n/LocaleProvider';
import { laybyState, type LaybyState } from '@/src/lib/layby';
import { makeStyles } from '@/src/lib/theme';
import { fonts } from '@/src/theme';

const LABEL: Record<LaybyState, string> = {
  active: 'layby.statusActive',
  overdue: 'layby.statusOverdue',
  expired: 'layby.statusExpired',
  paid: 'layby.statusPaid',
  cancelled: 'layby.statusCancelled',
};

const COLORS: Record<LaybyState, { bg: string; fg: string }> = {
  active: { bg: 'rgba(94,255,56,0.18)', fg: '#2f7a12' },
  overdue: { bg: 'rgba(232,163,23,0.18)', fg: '#a86a00' },
  expired: { bg: 'rgba(226,59,74,0.16)', fg: '#d1243a' },
  paid: { bg: '#24800b', fg: '#ffffff' },
  cancelled: { bg: '#e5e5e5', fg: '#525252' },
};

export function LaybyStatusPill({ layby }: { layby: Parameters<typeof laybyState>[0] }) {
  const { t } = useLocale();
  const styles = useStyles();
  const state = laybyState(layby);
  return (
    <View style={[styles.pill, { backgroundColor: COLORS[state].bg }]}>
      <Text style={[styles.pillText, { color: COLORS[state].fg }]}>{t(LABEL[state]).toUpperCase()}</Text>
    </View>
  );
}

export function LaybyProgress({ paid, total }: { paid: number; total: number }) {
  const { t, formatMoney } = useLocale();
  const styles = useStyles();
  const pct = total > 0 ? Math.max(0, Math.min(100, Math.round((paid / total) * 100))) : 0;
  return (
    <View style={styles.progress}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>
      <Text style={styles.progressText}>
        {pct}% · {t('layby.paidOf', { paid: formatMoney(paid), total: formatMoney(total) })}
      </Text>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  pill: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 0.8 },
  progress: { gap: 4 },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.skeleton, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, backgroundColor: colors.accent },
  progressText: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
}));
