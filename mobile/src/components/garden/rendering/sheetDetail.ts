import { useState } from 'react';
import { PixelRatio } from 'react-native';
import { useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/** The camera's zoom and its widest view. */
export type SheetZoom = { value: SharedValue<number>; widest: number };

// How finely art that is painted once on a sheet and then only placed must be painted: for up to twice the widest view,
// and again for as close as the camera goes (constrainGardenCamera), so it never softens. `detail` is sheet pixels per
// world unit; null without a camera.
export function useSheetDetail(zoom: SheetZoom | undefined, fit: number): { detail: number | null; close: boolean } {
  const widest = zoom?.widest ?? 1, finest = 2 * widest, closest = Math.max(3, 3 * widest);
  const [close, setClose] = useState(false);
  const scale = zoom?.value;
  useAnimatedReaction(() => !!scale && scale.value > finest,
    (now, before) => { if (now !== before) scheduleOnRN(setClose, now); }, [scale, finest]);
  return { detail: zoom && fit > 0 ? PixelRatio.get() * fit * (close ? closest : finest) : null, close };
}
