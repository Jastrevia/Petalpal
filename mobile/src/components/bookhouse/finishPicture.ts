import type { SkImage, SkSurface } from '@shopify/react-native-skia';
import { Platform } from 'react-native';

/** The finished picture of a surface that is painted once, and the surface let go. Left to the garbage collector, which sees
 *  only a small object, every page and cover painted kept its canvas: 14 MB each time a month's book was opened. */
export function finishPicture(surface: SkSurface): SkImage {
  surface.flush();
  const snapshot = surface.makeImageSnapshot();
  // Phones: a copy off the graphics card, so the UI thread can draw it too. The web paints these in ordinary memory already.
  const image = Platform.OS === 'web' ? snapshot : snapshot.makeNonTextureImage?.() ?? snapshot;
  if (image !== snapshot) snapshot.dispose();
  surface.dispose();
  return image;
}
