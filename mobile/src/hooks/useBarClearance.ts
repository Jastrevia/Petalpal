import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Backdrop padding for a full-screen Modal: a tall sheet stays clear of the status bar, a notch and the navigation keys. */
export function useBarClearance(least: number) {
  const insets = useSafeAreaInsets();
  return { paddingTop: Math.max(least, insets.top + 4), paddingBottom: Math.max(least, insets.bottom + 4),
    paddingLeft: Math.max(least, insets.left), paddingRight: Math.max(least, insets.right) };
}
