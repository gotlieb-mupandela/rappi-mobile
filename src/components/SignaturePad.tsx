import { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import { TextButton } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import type { Point, Stroke } from '@/src/lib/signaturePng';
import { makeStyles } from '@/src/lib/theme';
import { fonts, radius } from '@/src/theme';

const HEIGHT = 170;
const PEN = 3;

function pointOf(event: GestureResponderEvent): Point {
  return { x: event.nativeEvent.locationX, y: event.nativeEvent.locationY };
}

/** Finger signature. Strokes are drawn as short rotated bars, so no drawing library is needed. */
export function SignaturePad({
  strokes,
  onChange,
  onDrawing,
}: {
  strokes: Stroke[];
  onChange: (strokes: Stroke[]) => void;
  /** True while a finger is down, so the parent can stop scrolling. */
  onDrawing?: (drawing: boolean) => void;
}) {
  const { t } = useLocale();
  const styles = useStyles();
  const [live, setLive] = useState<Stroke | null>(null);
  const current = useRef<Stroke | null>(null);
  const done = useRef(strokes);
  done.current = strokes;
  const handlers = useRef({ onChange, onDrawing });
  handlers.current = { onChange, onDrawing };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (event) => {
          handlers.current.onDrawing?.(true);
          current.current = [pointOf(event)];
          setLive(current.current);
        },
        onPanResponderMove: (event) => {
          if (!current.current) return;
          const p = pointOf(event);
          const last = current.current[current.current.length - 1];
          if (Math.hypot(p.x - last.x, p.y - last.y) < 1.5) return;
          current.current = [...current.current, p];
          setLive(current.current);
        },
        onPanResponderRelease: () => finish(),
        onPanResponderTerminate: () => finish(),
      }),
    [],
  );

  function finish() {
    handlers.current.onDrawing?.(false);
    const stroke = current.current;
    current.current = null;
    setLive(null);
    if (stroke?.length) handlers.current.onChange([...done.current, stroke]);
  }

  const all = live ? [...strokes, live] : strokes;

  return (
    <View style={styles.wrap}>
      <View style={styles.pad} {...responder.panHandlers} accessibilityLabel={t('layby.signHere')}>
        {all.length === 0 ? <Text style={styles.placeholder}>{t('layby.signHere')}</Text> : null}
        <View style={styles.line} pointerEvents="none" />
        {all.map((stroke, s) =>
          stroke.map((p, i) => {
            const prev = stroke[i - 1] ?? p;
            const length = Math.max(PEN, Math.hypot(p.x - prev.x, p.y - prev.y) + PEN);
            const angle = Math.atan2(p.y - prev.y, p.x - prev.x);
            return (
              <View
                key={`${s}-${i}`}
                pointerEvents="none"
                style={[
                  styles.ink,
                  {
                    width: length,
                    left: (p.x + prev.x) / 2 - length / 2,
                    top: (p.y + prev.y) / 2 - PEN / 2,
                    transform: [{ rotate: `${angle}rad` }],
                  },
                ]}
              />
            );
          }),
        )}
      </View>
      {strokes.length ? (
        <View style={styles.clear}>
          <TextButton label={t('layby.clear')} muted onPress={() => onChange([])} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  wrap: { gap: 4 },
  pad: {
    height: HEIGHT,
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.muted,
    backgroundColor: '#ffffff',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholder: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  line: { position: 'absolute', left: 20, right: 20, bottom: 36, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  ink: { position: 'absolute', height: PEN, borderRadius: PEN / 2, backgroundColor: '#121212' },
  clear: { alignSelf: 'flex-end' },
}));
