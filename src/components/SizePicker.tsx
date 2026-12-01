import { Pressable, Text, View } from 'react-native';

import type { ProductSize } from '@/src/api/types';
import { makeStyles } from '@/src/lib/theme';
import { fonts, radius } from '@/src/theme';

type Props = {
  sizes: ProductSize[];
  value?: string;
  onChange: (size: string) => void;
  /** Optional longer label per size, e.g. "S25 · 8 pairs" for assortments. */
  labels?: Record<string, string>;
};

export function SizePicker({ sizes, value, onChange, labels }: Props) {
  const styles = useStyles();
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
              styles.chip,
              selected && styles.selected,
              soldOut && styles.sold,
              pressed && !soldOut && styles.pressed,
            ]}>
            <Text style={[styles.label, selected && styles.selectedLabel, soldOut && styles.soldLabel]}>{label}</Text>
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
  chip: {
    minHeight: 40,
    minWidth: 48,
    paddingHorizontal: 14,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    borderColor: colors.accentText,
    backgroundColor: colors.accentMuted,
  },
  sold: {
    opacity: 0.5,
    backgroundColor: colors.surface,
  },
  label: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.text,
  },
  selectedLabel: {
    fontFamily: fonts.bodyBold,
    color: colors.accentText,
  },
  soldLabel: {
    textDecorationLine: 'line-through',
    color: colors.muted,
  },
  pressed: { opacity: 0.85 },
}));
