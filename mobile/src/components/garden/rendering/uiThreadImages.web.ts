import type { SkImage } from '@shopify/react-native-skia';
import { useContext, useEffect, useState } from 'react';
import { afterNextFrames, StaticRunContext, type MakeOffscreen } from '../gardenStaticRuns';

// The browser's version of uiThreadImages.ts: one thread, but textures belong to one graphics context, the Garden
// canvas's own (gardenWebRenderer.ts), so the artwork is drawn once that has painted its first frame.
export function useUIThreadImages(make: ((offscreen?: MakeOffscreen) => SkImage[] | null) | null): SkImage[] | null {
  const context = useContext(StaticRunContext);
  const [images, setImages] = useState<SkImage[] | null>(null);
  useEffect(() => {
    if (!make || !context) return;
    let held: SkImage[] | null = null;
    const cancel = context.whenPaintable(offscreen => {
      // Nobody loses anything if it cannot be done: the caller goes on drawing the artwork itself.
      try { held = make(offscreen); } catch (error) { console.warn('Garden artwork could not be drawn ahead', String(error)); }
      if (held) setImages(held);
    });
    return () => {
      cancel();
      setImages(null);
      const old = held;
      if (old) afterNextFrames(() => old.forEach(image => image.dispose()));
    };
  }, [make, context]);
  return images;
}
