import { FilterMode, MipmapMode, Skia, TileMode, type SkImage, type SkRuntimeEffect } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import type { MakeOffscreen } from '../gardenStaticRuns';
import { useUIThreadImages } from '../rendering/uiThreadImages';
import { RESTING_WATER_BOUNDS, RESTING_WATER_SCALE } from './waterFieldShaders';

// The unchanging part of a water shader, drawn once as `count` pages over the whole Garden. The shader takes the
// two shore maps and the page to draw.
export function useRestingWater(effect: SkRuntimeEffect | null, count: number, first: SkImage | null, second: SkImage | null): SkImage[] | null {
  const make = useMemo(() => {
    if (!effect || !first || !second) return null;
    const { x, y, width, height } = RESTING_WATER_BOUNDS, scale = RESTING_WATER_SCALE;
    // Made here: Skia.Matrix cannot be called from this worklet.
    const fill = (image: SkImage) => Skia.Matrix().scale(2400 / image.width(), 1800 / image.height());
    const firstFill = fill(first), secondFill = fill(second);
    return (offscreen?: MakeOffscreen) => {
      'worklet';
      const maps = [first.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.None, firstFill),
        second.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.None, secondFill)];
      const pages: SkImage[] = [];
      for (let page = 0; page < count; page++) {
        const surface = offscreen ? offscreen(width * scale, height * scale) : Skia.Surface.MakeOffscreen(width * scale, height * scale);
        if (!surface) { for (const made of pages) made.dispose(); return null; }
        const canvas = surface.getCanvas(), paint = Skia.Paint();
        canvas.scale(scale, scale);
        canvas.translate(-x, -y);
        paint.setShader(effect.makeShaderWithChildren([page], maps));
        canvas.drawPaint(paint);
        surface.flush();
        pages.push(surface.makeImageSnapshot());
        surface.dispose();
      }
      return pages;
    };
  }, [effect, count, first, second]);
  return useUIThreadImages(make);
}
