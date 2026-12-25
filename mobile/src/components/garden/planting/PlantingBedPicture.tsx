import { drawAsPicture, FilterMode, Group, Image, MipmapMode, Skia, type SkImage, type SkPicture } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { PixelRatio } from 'react-native';
import { useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useUIThreadImages } from '../rendering/uiThreadImages';

export type BedBounds = { x: number; y: number; width: number; height: number };
type Draw = (scale: number) => ReactElement;

// The bed's gold edge is the mask minus an eroded copy of it, a filter over the whole screen on every frame: planting on a
// Kirin 990 ran at about 14 frames a second. Nothing in it moves, so it is worked out once for a zoom and then pasted.
// A pinch scales the picture there is; the next one takes its place once the zoom has rested.
const REST_MS = 160, LONGEST = 4096;
const SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.None };

export default function PlantingBedPicture({ draw, bounds, screenScale }: { draw: Draw; bounds: BedBounds; screenScale: SharedValue<number> }) {
  const [zoom, setZoom] = useState<number | null>(null);
  const [rested, setRested] = useState<number | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  useAnimatedReaction(() => screenScale.value, (next, before) => { if (next > 0 && next !== before) scheduleOnRN(setZoom, next); }, [screenScale]);
  useEffect(() => {
    if (zoom === null) return;
    const timer = setTimeout(() => setRested(zoom), rested === null ? 0 : REST_MS);
    return () => clearTimeout(timer);
  }, [zoom, rested]);
  const scales = [...new Set([shown, rested])].filter((scale): scale is number => scale !== null);
  return <Group>{scales.map(scale => <Bed key={scale} draw={draw} bounds={bounds} scale={scale}
    visible={scale === shown} onReady={setShown} />)}</Group>;
}

function Bed({ draw, bounds, scale, visible, onReady }: { draw: Draw; bounds: BedBounds; scale: number; visible: boolean; onReady: (scale: number) => void }) {
  // With the size it was drawn for: turning the phone changes the size and frees this drawing in the same moment, and the
  // new size must not be tried with the drawing just freed.
  const [drawing, setDrawing] = useState<{ picture: SkPicture; width: number; height: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const detail = Math.min(PixelRatio.get() * scale, LONGEST / Math.max(bounds.width, bounds.height));
  const width = Math.ceil(bounds.width * detail), height = Math.ceil(bounds.height * detail);
  useEffect(() => {
    let live = true, drawn: SkPicture | null = null;
    void drawAsPicture(<Group transform={[{ scale: detail }, { translateX: -bounds.x }, { translateY: -bounds.y }]}>{draw(scale)}</Group>, { x: 0, y: 0, width, height })
      .then(next => { if (!live) { next.dispose(); return; } drawn = next; setDrawing({ picture: next, width, height }); }, () => { if (live) setFailed(true); });
    return () => { live = false; setDrawing(null); drawn?.dispose(); };
  }, [draw, bounds, scale, detail, width, height]);
  const make = useMemo(() => {
    if (!drawing) return null;
    const { picture, width, height } = drawing;
    return (): SkImage[] | null => {
      'worklet';
      const surface = Skia.Surface.MakeOffscreen(width, height);
      if (!surface) return null;
      surface.getCanvas().drawPicture(picture);
      surface.flush();
      const image = surface.makeImageSnapshot();
      surface.dispose();
      return [image];
    };
  }, [drawing]);
  const image = useUIThreadImages(make)?.[0] ?? null;
  useEffect(() => { if (image || failed) onReady(scale); }, [image, failed, scale, onReady]);
  if (!visible) return null;
  if (!image) return failed ? draw(scale) : null;
  return <Image image={image} x={bounds.x} y={bounds.y} width={width / detail} height={height / detail} fit="fill" sampling={SAMPLING} />;
}
