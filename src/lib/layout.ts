import { Platform, useWindowDimensions } from 'react-native';

/** Widest the app column gets in a desktop browser; phones and tablets in portrait use the full width. */
export const WEB_MAX_WIDTH = 560;

/** Width of the app column: the window on native, the centred column on a wide web page. */
export function useContentWidth(): number {
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web' || width <= WEB_MAX_WIDTH + 48) return width;
  return WEB_MAX_WIDTH;
}
