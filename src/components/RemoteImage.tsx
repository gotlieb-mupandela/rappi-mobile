import { Image, type ImageProps } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { originalImage } from '@/src/lib/images';

type Props = Omit<ImageProps, 'source'> & { uri: string | undefined };

const RETRY_DELAYS = [600, 1200];

/**
 * Reliable remote image with an animated loading shimmer and automatic retry/fallback.
 * expo-image never retries a failed download, so a dropped request would leave the tile blank for good.
 */
export function RemoteImage({ uri, style, onLoad, onError, ...rest }: Props) {
  const [state, setState] = useState({ uri, attempt: 0, failed: false, loaded: false });
  const current = state.uri === uri ? state : { uri, attempt: 0, failed: false, loaded: false };
  const pulse = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (!current.failed || current.attempt >= RETRY_DELAYS.length) return;
    const timer = setTimeout(
      () => setState({ uri, attempt: current.attempt + 1, failed: false, loaded: false }),
      RETRY_DELAYS[current.attempt],
    );
    return () => clearTimeout(timer);
  }, [uri, current.failed, current.attempt]);

  useEffect(() => {
    if (current.loaded || !uri) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.75, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.35, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [current.loaded, pulse, uri]);

  if (!uri) return null;
  const fallback = originalImage(uri);
  const source = current.attempt >= RETRY_DELAYS.length && fallback ? fallback : uri;

  return (
    <View style={[styles.wrap, style]}>
      {!current.loaded ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shimmer, { opacity: pulse }]} /> : null}
      <Image
        key={`${uri}-${current.attempt}`}
        {...rest}
        style={StyleSheet.absoluteFill}
        source={{ uri: source }}
        onLoad={(event) => {
          setState({ uri, attempt: current.attempt, failed: false, loaded: true });
          onLoad?.(event);
        }}
        onError={(event) => {
          setState({ uri, attempt: current.attempt, failed: true, loaded: false });
          onError?.(event);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
  },
  shimmer: {
    backgroundColor: 'rgba(128,128,128,0.14)',
  },
});
