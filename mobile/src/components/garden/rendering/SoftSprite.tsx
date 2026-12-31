import { Group, Image, drawAsImage, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useState, type ReactElement } from 'react';
import { Platform } from 'react-native';
import { keepGardenImage } from './gardenImageRelease';

// Something blurred that moves, painted once and then only carried along. Skia keeps every mask blur it works out, one
// for each place it was drawn at, and on Android each of those costs the graphics driver memory that Skia does not count:
// the soft shadows under four walking animals took 2 to 4 MB a second, until the phone closed the app. Apple's driver does
// the same: PetalPal 1.0.2, open on a Mac for three days, held 214,637 small textures, 4 GB.
// The web goes on drawing the blur itself, unless it is a Blur (`everywhere`): that one is worked out again in every
// frame, on a drawing surface of its own, on every device.
const PIXELS_PER_UNIT = 3;
const painted = new Map<string, Promise<SkImage | null>>();

/** `name` stands for the artwork: the same name, the same picture. `x`…`height`: its box, blur included.
 *  `pixels`: painted pixels in one unit; a wide blur needs few. */
export default function SoftSprite({ name, x, y, width, height, pixels = PIXELS_PER_UNIT, everywhere = false, children }: {
  name: string; x: number; y: number; width: number; height: number; pixels?: number; everywhere?: boolean; children: ReactElement;
}) {
  const once = everywhere || Platform.OS !== 'web';
  const [image, setImage] = useState<SkImage | null>(null);
  useEffect(() => {
    if (!once) return;
    let live = true, made = painted.get(name);
    if (!made) {
      made = drawAsImage(<Group transform={[{ scale: pixels }, { translateX: -x }, { translateY: -y }]}>{children}</Group>,
        { width: Math.ceil(width * pixels), height: Math.ceil(height * pixels) }).then(next => { if (next) keepGardenImage(next); return next; }).catch(() => null);
      painted.set(name, made);
    }
    void made.then(next => { if (live) setImage(next); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the name stands for the artwork
  }, [name, once]);
  if (!image) return children;
  return <Image image={image} x={x} y={y} width={Math.ceil(width * pixels) / pixels} height={Math.ceil(height * pixels) / pixels} fit="fill" />;
}
