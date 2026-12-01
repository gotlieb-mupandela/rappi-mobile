import { ScrollView, Pressable, StyleSheet, Text, View } from 'react-native';

import { WishlistNavButton } from '@/src/components/HeartButton';
import { HomePromos } from '@/src/components/PromoBits';
import { RemoteImage } from '@/src/components/RemoteImage';
import { ErrorState, Screen, SkeletonBlock } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { tapHaptic } from '@/src/lib/haptics';
import { IMAGE_WIDTH, sizedImage } from '@/src/lib/images';
import { openStoreNode } from '@/src/lib/openStorefront';
import { localText, tileSpan } from '@/src/lib/storefrontDoc';
import { useStorefront } from '@/src/lib/storefront';
import { makeStyles } from '@/src/lib/theme';
import { fonts, space } from '@/src/theme';

const SCRIM_STEPS = [55, 48, 42, 36, 31, 26, 22, 18, 14, 10] as const;

export default function HomeScreen() {
  const { market, t } = useLocale();
  const { doc, homeTiles, isPending, isError, refetch } = useStorefront();
  const styles = useStyles();
  const language = market === 'eu' ? 'fr' : 'en';

  return (
    <Screen wordmark right={<WishlistNavButton />}>
      {isPending ? (
        <View style={styles.content}>
          <SkeletonBlock style={styles.full} />
        </View>
      ) : isError || !doc ? (
        <ErrorState message="Can't load the shop" onRetry={() => void refetch()} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <HomePromos />
          <View style={styles.grid}>
            {homeTiles.map((tile) => {
              const light = tile.tone === 'light';
              const label = localText(tile.title, language);
              const span = tileSpan(tile);
              return (
                <Pressable
                  key={tile.key}
                  accessibilityRole="button"
                  accessibilityLabel={t('home.shop', { name: label })}
                  onPress={() => {
                    tapHaptic();
                    openStoreNode(doc, tile, language);
                  }}
                  style={({ pressed }) => [
                    styles.tile,
                    span === 'full' ? styles.full : styles.half,
                    light && styles.tileLight,
                    pressed && styles.tilePressed,
                  ]}>
                  <RemoteImage
                    uri={sizedImage(tile.image ?? undefined, IMAGE_WIDTH.full)}
                    style={styles.fill}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    transition={250}
                  />
                  {light
                    ? null
                    : SCRIM_STEPS.map((height) => (
                        <View key={height} pointerEvents="none" style={[styles.scrim, { height: `${height}%` }]} />
                      ))}
                  <View pointerEvents="none" style={light ? styles.labelCentre : styles.labelBottom}>
                    <Text style={[styles.label, light && styles.labelDark]} numberOfLines={1}>
                      {label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  content: { padding: space.screen, paddingTop: 16, paddingBottom: 32 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#1a1c1e',
  },
  tileLight: {
    backgroundColor: '#f5f5f5',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  tilePressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  full: { width: '100%', height: 210 },
  half: { width: '48%', flexGrow: 1, height: 210 },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.045)' },
  labelBottom: { position: 'absolute', left: 14, right: 14, bottom: 14 },
  labelCentre: { position: 'absolute', left: 14, right: 14, top: 0, bottom: 0, justifyContent: 'center' },
  label: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.onDark,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  labelDark: { color: '#121212', textShadowColor: 'transparent', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 0 },
}));
