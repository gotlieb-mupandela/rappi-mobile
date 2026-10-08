import { Image, type ImageProps } from 'expo-image';
import { useEffect, useState } from 'react';

import { originalImage } from '@/src/lib/images';

type Props = Omit<ImageProps, 'source'> & { uri: string | undefined };

const RETRY_DELAYS = [1200, 3500];

/** expo-image never retries a failed download, so a dropped request would leave the tile blank for good. */
export function RemoteImage({ uri, onError, ...rest }: Props) {
  const [state, setState] = useState({ uri, attempt: 0, failed: false });
  const current = state.uri === uri ? state : { uri, attempt: 0, failed: false };

  useEffect(() => {
    if (!current.failed || current.attempt >= RETRY_DELAYS.length) return;
    const timer = setTimeout(
      () => setState({ uri, attempt: current.attempt + 1, failed: false }),
      RETRY_DELAYS[current.attempt],
    );
    return () => clearTimeout(timer);
  }, [uri, current.failed, current.attempt]);

  if (!uri) return null;
  const fallback = originalImage(uri);
  const source = current.attempt === RETRY_DELAYS.length && fallback ? fallback : uri;

  return (
    <Image
      key={current.attempt}
      {...rest}
      source={{ uri: source }}
      onError={(event) => {
        setState({ uri, attempt: current.attempt, failed: true });
        onError?.(event);
      }}
    />
  );
}
