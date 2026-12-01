import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlatList, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { fetchLaybys } from '@/src/api/layby';
import { LaybyProgress, LaybyStatusPill } from '@/src/components/LaybyBits';
import { EmptyState, ErrorState, Screen, SkeletonList } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { useAuth } from '@/src/lib/auth';
import { LAYBY, laybyBalance } from '@/src/lib/layby';
import { openLogin } from '@/src/lib/navigation';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { fonts, radius, space } from '@/src/theme';

export default function LaybysScreen() {
  const { formatMoney, intlLocale, t } = useLocale();
  const { colors } = useTheme();
  const styles = useStyles();
  const { session } = useAuth();
  const laybys = useQuery({ queryKey: ['laybys', session?.user.id], enabled: !!session, queryFn: fetchLaybys, staleTime: 0 });
  const day = (iso: string) => new Intl.DateTimeFormat(intlLocale, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));

  return (
    <Screen title={t('layby.pageTitle')} back>
      {!session ? (
        <EmptyState message="Sign in to see your laybys." action="Sign in" onPress={() => openLogin('/laybys')} />
      ) : laybys.isPending ? (
        <SkeletonList count={3} />
      ) : laybys.isError && !laybys.data ? (
        <ErrorState message="Can't load your laybys" onRetry={() => laybys.refetch()} />
      ) : !laybys.data?.length ? (
        <EmptyState icon="calendar-outline" message={t('layby.none', { min: formatMoney(LAYBY.MIN_ORDER) })} />
      ) : (
        <FlatList
          data={laybys.data}
          keyExtractor={(l) => l.id}
          contentContainerStyle={styles.list}
          refreshing={laybys.isRefetching}
          onRefresh={() => laybys.refetch()}
          renderItem={({ item: l }) => (
            <Pressable
              onPress={() => router.push({ pathname: '/laybys/[id]', params: { id: l.id } })}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              <View style={styles.flex}>
                <View style={styles.head}>
                  <Text style={styles.id}>{l.id}</Text>
                  <LaybyStatusPill layby={l} />
                </View>
                <LaybyProgress paid={l.paid} total={l.total} />
                {l.status === 'active' ? (
                  <Text style={styles.meta}>
                    {t('layby.left', { amount: formatMoney(laybyBalance(l)) })} · {t('layby.payByDate', { date: day(l.final_due_at) })}
                  </Text>
                ) : null}
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          )}
        />
      )}
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, shadow }) => ({
  list: { padding: space.screen, gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: radius.card,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  pressed: { opacity: 0.85 },
  flex: { flex: 1, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  id: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
}));
