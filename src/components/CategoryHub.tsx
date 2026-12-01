import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { fetchCatalog } from '@/src/api/catalog';
import { NodeGrid, nodeChildren } from '@/src/components/MenuGrid';
import { ProductCard } from '@/src/components/ProductCard';
import { RemoteImage } from '@/src/components/RemoteImage';
import { EmptyState, ErrorState, PressableScale, Screen, SecondaryButton, SkeletonBlock, SkeletonGrid } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { IMAGE_WIDTH, sizedImage } from '@/src/lib/images';
import { pressHaptic, tapHaptic } from '@/src/lib/haptics';
import { goBack } from '@/src/lib/navigation';
import { openListing } from '@/src/lib/openStorefront';
import { localText } from '@/src/lib/storefrontDoc';
import { useStorefront } from '@/src/lib/storefront';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { fonts, radius, space } from '@/src/theme';

const RAIL_SIZE = 10;
const SHADE = require('@/assets/images/shade.png');

export function CategoryHub({ slug }: { slug: string }) {
  const { market } = useLocale();
  const { colors } = useTheme();
  const { doc, byKey, isPending, refetch } = useStorefront();
  const styles = useStyles();
  const language = market === 'eu' ? 'fr' : 'en';
  const node = byKey.get(slug);
  const name = node ? localText(node.title, language) : slug;
  const description = node ? localText(node.description, language) : '';
  const types = nodeChildren(byKey, node);
  const audiences = (node?.audiences ?? []).filter((audience) => audience.count > 0);

  const overview = useQuery({
    queryKey: ['hub-overview', slug, RAIL_SIZE],
    queryFn: () => fetchCatalog({ cat: slug, pageSize: RAIL_SIZE }),
    enabled: !!node,
    staleTime: 60_000,
  });

  const products = overview.data?.products ?? [];
  const heroImage = sizedImage(node?.image ?? undefined, IMAGE_WIDTH.full);
  const shopAll = () => {
    if (node?.target) openListing(node.target, name);
  };

  if (isPending) {
    return (
      <Screen title={name} back>
        <SkeletonGrid />
      </Screen>
    );
  }

  if (!doc) {
    return (
      <Screen title={name} back>
        <ErrorState message="Can't load the shop" onRetry={() => void refetch()} />
      </Screen>
    );
  }

  if (!node || node.hidden) {
    return (
      <Screen title={name} back>
        <EmptyState message="This page isn't available." action="Back" onPress={goBack} />
      </Screen>
    );
  }

  return (
    <Screen title={name} back>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          {heroImage ? (
            <RemoteImage uri={heroImage} style={styles.fill} contentFit="cover" contentPosition="top" cachePolicy="memory-disk" transition={250} />
          ) : null}
          <Image source={SHADE} style={styles.heroShade} contentFit="fill" pointerEvents="none" />
          <View style={styles.heroText}>
            <Text style={styles.eyebrow}>Rappi Sports Hub</Text>
            <Text style={styles.heroTitle}>{name}</Text>
            {description ? (
              <Text style={styles.heroDescription} numberOfLines={2}>
                {description}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Shop all ${name}`}
              onPress={() => {
                pressHaptic();
                shopAll();
              }}
              style={({ pressed }) => [styles.heroButton, pressed && styles.pressed]}>
              <Text style={styles.heroButtonLabel}>Shop all</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.onAccent} />
            </Pressable>
          </View>
        </View>

        {types.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title="Shop by type" />
            <View style={styles.padded}>
              <NodeGrid nodes={types} language={language} doc={doc} variant="card" />
            </View>
          </View>
        ) : null}

        {products.length > 0 || overview.isPending ? (
          <View style={styles.section}>
            <SectionHeader title="New in" action="View all" onAction={shopAll} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
              {overview.isPending
                ? [0, 1, 2].map((index) => <SkeletonBlock key={index} style={styles.railSkeleton} />)
                : products.map((product) => (
                    <View key={product.code} style={styles.railItem}>
                      <ProductCard product={product} />
                    </View>
                  ))}
            </ScrollView>
          </View>
        ) : null}

        {audiences.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title="Shop by athlete" />
            <View style={[styles.athletes, styles.padded]}>
              {audiences.map((audience) => {
                const label = localText(audience.label, language);
                return (
                  <View key={audience.id} style={styles.athlete}>
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityLabel={`Shop ${label}`}
                      onPress={() => {
                        tapHaptic();
                        openListing(audience.target, label);
                      }}
                      style={styles.athleteCard}>
                      {heroImage ? (
                        <RemoteImage uri={heroImage} style={styles.fill} contentFit="cover" cachePolicy="memory-disk" transition={200} />
                      ) : null}
                      <Image source={SHADE} style={styles.athleteShade} contentFit="fill" pointerEvents="none" />
                      <Text style={styles.athleteName}>{label}</Text>
                    </PressableScale>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={[styles.section, styles.padded]}>
          <SecondaryButton label={`Browse all ${name}`} onPress={shopAll} />
        </View>
      </ScrollView>
    </Screen>
  );
}

function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8} style={styles.sectionAction}>
          <Text style={styles.sectionLink}>{action}</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.accentText} />
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors, displayTitle, sectionLabel }) => ({
  content: { paddingBottom: 48 },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  pressed: { opacity: 0.85 },
  padded: { paddingHorizontal: space.screen },
  hero: { height: 360, backgroundColor: '#121212', justifyContent: 'flex-end', overflow: 'hidden' },
  heroShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '75%' },
  heroText: { padding: space.screen, paddingBottom: 24, gap: 6 },
  eyebrow: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase', color: 'rgba(255,255,255,0.85)' },
  heroTitle: { fontFamily: fonts.displayBold, fontSize: 40, lineHeight: 46, letterSpacing: 0.4, textTransform: 'uppercase', color: colors.onDark },
  heroDescription: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,0.88)', maxWidth: 320 },
  heroButton: {
    marginTop: 12,
    alignSelf: 'flex-start',
    height: 44,
    paddingHorizontal: 20,
    borderRadius: radius.chip,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroButtonLabel: { fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.onAccent },
  section: { marginTop: 28 },
  label: { ...sectionLabel, marginBottom: 10 },
  chips: { paddingHorizontal: space.screen, gap: 8 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.screen,
    marginBottom: 14,
  },
  sectionTitle: { ...displayTitle, fontSize: 22 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sectionLink: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentText },
  rail: { paddingHorizontal: space.screen, gap: space.gap },
  railItem: { width: 168 },
  railSkeleton: { width: 168, height: 250, borderRadius: radius.card },
  athletes: { flexDirection: 'row', gap: 10 },
  athlete: { flex: 1 },
  athleteCard: { aspectRatio: 0.72, borderRadius: radius.card, overflow: 'hidden', backgroundColor: colors.imageWell, justifyContent: 'flex-end' },
  athleteShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  athleteName: { padding: 12, fontFamily: fonts.displayBold, fontSize: 18, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.onDark },
}));
