import { Skia, type SkPath } from '@shopify/react-native-skia';
import { useContext } from 'react';
import { Platform } from 'react-native';
import { LandImages } from '../LandLayer';
import covered from './coveredWater.json';

// Three tenths of the Garden's water lie hidden under the islands, and its shaders are the dearest thing in a frame: on an iPad
// Pro (M2) the field took 4.7 of 13.5 ms and the ripples 2.4 (2026-12-30). This is the rest: the map without what the islands
// hide, as rectangles worked out from their pictures (scripts/garden-covered-water.py). One path, made once.
let path: SkPath | null = null;
function openWaterPath() {
  if (path) return path;
  const made = Skia.PathBuilder.Make();
  for (const [left, top, right, bottom] of covered.rects) made.addRect(Skia.XYWHRect(left, top, right - left, bottom - top));
  path = made.build();
  return path;
}
/** Null until every island is there to hide it. iPhone and iPad only: not measured on an Android phone, and the web's own
 *  player draws rectangles only. */
export function useOpenWater() {
  const lands = useContext(LandImages);
  return Platform.OS === 'ios' && lands && lands.size > 0 && [...lands.values()].every(Boolean) ? openWaterPath() : null;
}
