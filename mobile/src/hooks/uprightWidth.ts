import { useWindowDimensions } from 'react-native';

/** How wide a sheet is on a phone held upright, `margin` at each side: held sideways it keeps that width. (At its full width
 * there it was a third larger than upright, on a screen less than half as tall.) Tablets and desktops reach `most` either way. */
export function useUprightWidth(most: number, margin: number) {
  const { width, height } = useWindowDimensions();
  return Math.min(most, Math.min(width, height) - margin * 2);
}
