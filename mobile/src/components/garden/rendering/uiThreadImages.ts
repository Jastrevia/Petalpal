import type { SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { makeMutable } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { keepGardenImage } from './gardenImageRelease';

// Artwork worked out once and then only pasted. Skia's textures belong to the thread that made them, so `make`
// (a worklet, kept with useMemo) runs on the UI thread that paints the Garden, like the land snapshots
// (GardenStaticRun.tsx). Null until it is ready, and for good if the phone cannot make it: callers then draw the
// artwork itself, as they always did.
export function useUIThreadImages(make: (() => SkImage[] | null) | null): SkImage[] | null {
  const [images, setImages] = useState<SkImage[] | null>(null);
  useEffect(() => {
    if (!make) return;
    let live = true;
    // The UI thread keeps its own hold on what it made: the copies React gets can be drawn, but calling their
    // dispose() back on the UI thread throws, and that empties the whole app.
    const held = makeMutable<SkImage[] | null>(null);
    const ready = (next: SkImage[]) => { next.forEach(keepGardenImage); if (live) setImages(next); };
    // Leaving the Garden can drop the source artwork before `make` has its turn. Nobody waits for that result, so it is no fault.
    const failed = (reason: string) => { if (live) console.warn('Garden artwork could not be drawn ahead', reason); };
    scheduleOnUI(() => {
      'worklet';
      // An error thrown here would do the same.
      try { held.value = make(); } catch (error) { scheduleOnRN(failed, String(error)); }
      if (held.value) scheduleOnRN(ready, held.value);
    });
    return () => {
      live = false;
      setImages(null);
      // Runs after `make`, whichever came first here.
      scheduleOnUI(() => {
        'worklet';
        const old = held.value;
        held.value = null;
        // A frame being painted may still name them.
        if (old) requestAnimationFrame(() => requestAnimationFrame(() => { for (const image of old) image.dispose(); }));
      });
    };
  }, [make]);
  return images;
}
