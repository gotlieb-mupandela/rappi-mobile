import { Pressable, Text, View } from 'react-native';

import type { ProductSize } from '@/src/api/types';
import { makeStyles } from '@/src/lib/theme';
import { fonts } from '@/src/theme';

type Props = {
  sizes: ProductSize[];
  value?: string;
  onChange: (size: string) => void;
  /** Optional display label per size, e.g. "UK 8" for Namibia footwear or "S25 · 8 pairs" for assortments. */
  labels?: Record<string, string>;
};

export function SizePicker({ sizes, value, onChange, labels }: Props) {
  const styles = useStyles();
  const hasLongLabel = sizes.some((s) => (labels?.[s.size] ?? s.size).length > 8);
  return (
    <View style={styles.wrap}>
      {sizes.map((item) => {
        const soldOut = item.stock === 0;
        const selected = value === item.size;
        const label = labels?.[item.size] ?? item.size;
        return (
          <Pressable
            key={item.size}
            disabled={soldOut}
            onPress={() => onChange(item.size)}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled: soldOut }}
            accessibilityLabel={label}
            style={({ pressed }) => [
              styles.tile,
              hasLongLabel ? styles.tileWide : styles.tileThird,
              selected && styles.selected,
              soldOut && styles.sold,
              pressed && !soldOut && styles.pressed,
            ]}>
            <Text style={[styles.label, selected && styles.selectedLabel, soldOut && styles.soldLabel]} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tile: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileThird: {
    width: '31.4%',
    flexGrow: 0,
  },
  tileWide: {
    minWidth: 72,
    paddingHorizontal: 14,
  },
  selected: {
    borderColor: colors.inverse,
    backgroundColor: colors.inverse,
  },
  sold: {
    backgroundColor: '#FAFAFC',
    borderColor: '#F0F0F3',
  },
  label: {
    fontFamily: fonts.bodySemi,
    fontSize: 13.5,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  selectedLabel: {
    color: colors.onInverse,
  },
  soldLabel: {
    textDecorationLine: 'line-through',
    color: '#B5B5BE',
  },
  pressed: { opacity: 0.85 },
}));
