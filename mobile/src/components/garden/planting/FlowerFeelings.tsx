import { Atlas, BlendMode, createPicture, FilterMode, Group, loadData, MipmapMode, Picture, Skia, useColorBuffer, useImage, useRectBuffer,
  useRSXformBuffer, type SkImage } from '@shopify/react-native-skia';
import { createContext, memo, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { useAnimatedReaction, useDerivedValue, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { fairySpot } from '../fairy/fairySpot';
import { holdGardenImages } from '../rendering/gardenImageRelease';
import { useGardenFrame } from '../useGardenFrame';
import { gardenWeatherSeconds } from '../weather/gardenWeather';
import { CELLS, feelingCost, feelingSlots, feelingsInView, pastFairy, placedNow, placeFeeling, SLOT, type FeelingFlower, type FeelingView, type Placed } from './feelingMotion';

// The feelings around the Garden's flowers. Everything any flower needs comes from one painted sheet and is placed in two
// draws (behind the flowers, in front of them), however many flowers there are.
//
// Nothing here goes through React while the owner moves around: a change inside the Garden's Canvas makes all of it be put
// together again, which was a dropped frame or four at the end of every drag. Which flowers show their feelings is chosen
// where the painting is done, and always fills the same two draws.

const SHEET_SOURCE = require('@/assets/garden/flower-feelings/sheet.webp');
/** At most this many small things move at once. */
const MOST = Platform.OS === 'web' ? 640 : 420;
const SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear };
const PLACE = 6;
const NOTHING: number[] = [];

/** A flower as it is planted, with its picture for the shape taken out at night. */
export interface PlantedFeelings extends FeelingFlower { source: number; height: number }
export function feelingSeed(id: string) { let n = 7; for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 9973; return n / 13; }

interface FeelingStage { seconds: SharedValue<number>; view: SharedValue<FeelingView | null>; graded: boolean; night: SharedValue<number>; wanted: (who: string, on: boolean) => void }
const Stage = createContext<FeelingStage | null>(null);
const MARGIN = 1.35;

/** Inside the Garden's Canvas, around its scene. `graded`: night or weather recolours the scene. */
export function FeelingsStage({ children, active, graded, night, width, height, fit, baseX, baseY, camera, busy }: {
  children: ReactNode; active: boolean; graded: boolean; night: SharedValue<number>; width: number; height: number; fit: number; baseX: number; baseY: number;
  camera: { x: SharedValue<number>; y: SharedValue<number>; zoom: SharedValue<number> }; busy: readonly [SharedValue<boolean>, SharedValue<boolean>];
}) {
  const seconds = useSharedValue(20), view = useSharedValue<FeelingView | null>(null), reduced = useReducedMotion();
  const [users, setUsers] = useState<readonly string[]>([]);
  const wanted = useMemo(() => (who: string, on: boolean) => setUsers(now => now.includes(who) === on ? now : on ? [...now, who] : now.filter(one => one !== who)), []);
  const { x, y, zoom } = camera, [dragging, pinching] = busy, some = users.length > 0;
  // Only where the camera comes to rest, and only when it has gone somewhere.
  useAnimatedReaction(() => {
    if (dragging.value || pinching.value || !(fit > 0)) return null;
    const scale = fit * zoom.value;
    return { x: (width / 2 - baseX - x.value) / scale, y: (height / 2 - baseY - y.value) / scale, halfWidth: width / 2 / scale * MARGIN, halfHeight: height / 2 / scale * MARGIN };
  }, now => {
    if (!now) return;
    const last = view.value;
    if (last && Math.abs(now.x - last.x) < last.halfWidth * .16 && Math.abs(now.y - last.y) < last.halfHeight * .16 && Math.abs(now.halfWidth / last.halfWidth - 1) < .12) return;
    view.value = now;
  }, [width, height, fit, baseX, baseY]);
  const frame = useGardenFrame(info => {
    'worklet';
    seconds.value += Math.min(.064, Math.max(0, (info.timeSincePreviousFrame ?? 16.667) / 1000));
  }, false);
  const running = active && some && !reduced;
  useEffect(() => { frame.setActive(running); return () => frame.setActive(false); }, [frame, running]);
  const stage = useMemo(() => ({ seconds, view, graded, night, wanted }), [seconds, view, graded, night, wanted]);
  return <Stage.Provider value={stage}>{children}</Stage.Provider>;
}

/** One draw: every small thing on this side of the flowers. */
const FeelingAtlas = memo(function FeelingAtlas({ size, slots, placed, front, sheet, night }: {
  size: number; slots: SharedValue<number[]>; placed: SharedValue<number[]>; front: 0 | 1; sheet: SkImage; night: SharedValue<number>;
}) {
  const sprites = useRectBuffer(size, (rect, i) => {
    'worklet';
    const cell = CELLS[slots.value[i * SLOT] ?? 0];
    rect.setXYWH(cell[0], cell[1], cell[2], cell[3]);
  });
  const transforms = useRSXformBuffer(size, (place, i) => {
    'worklet';
    const all = placed.value, at = i * PLACE;
    if (at < all.length && all[at + 5] === front) place.set(all[at], all[at + 1], all[at + 2], all[at + 3]); else place.set(0, 0, 0, 0);
  });
  const colors = useColorBuffer(size, (color, i) => {
    'worklet';
    const all = placed.value, at = i * PLACE, dim = CELLS[slots.value[i * SLOT] ?? 0][4] ? 1 - .4 * night.value : 1;
    color[0] = dim; color[1] = dim; color[2] = dim; color[3] = at < all.length && all[at + 5] === front ? all[at + 4] : 0;
  });
  return <Atlas image={sheet} sprites={sprites} transforms={transforms} colors={colors} colorBlendMode="modulate" sampling={SAMPLING} />;
});

/** Everything the layers of these flowers are drawn from, or null while none of them has feelings to show here. */
export function useFeelings(who: string, flowers: readonly PlantedFeelings[], on: 'plain' | 'graded') {
  const stage = useContext(Stage), sheet = useImage(SHEET_SOURCE), here = !!stage && stage.graded === (on === 'graded') && flowers.length > 0;
  const size = useMemo(() => Math.min(MOST, feelingCost(flowers)), [flowers]), wanted = stage?.wanted, view = stage?.view, seconds = stage?.seconds;
  useEffect(() => { wanted?.(who, here); return () => wanted?.(who, false); }, [wanted, who, here]);
  const plan = useDerivedValue(() => here && view?.value ? feelingsInView(flowers, view.value, size) : { chosen: NOTHING, share: 1 }, [here, flowers, size, view]);
  const slots = useDerivedValue(() => feelingSlots(flowers, plan.value.chosen, plan.value.share), [flowers, plan]);
  const over = on === 'graded';
  // Six numbers each: turn and size as cos and sin, place, how clearly it shows, and on which side of its flower.
  const kept = useSharedValue<{ slots: number[] | null; places: number[]; turn: number }>({ slots: null, places: NOTHING, turn: 0 });
  const placed = useDerivedValue(() => {
    const all = slots.value, t = seconds?.value ?? 0, before = kept.value, turn = 1 - before.turn, whole = before.slots !== all;
    const places = whole ? [] : before.places.slice(), out: Placed = { x: 0, y: 0, width: 0, angle: 0, alpha: 0, front: true };
    for (let at = 0, to = 0; at < all.length; at += SLOT, to += PLACE) {
      if (!whole && !placedNow(all[at + 2], at / SLOT, turn)) continue;
      const side = all[at + 1], x = all[at + 5], y = all[at + 6], width = all[at + 7], cell = CELLS[all[at]];
      placeFeeling(all[at + 2], all[at + 3], all[at + 4], t, all[at + 8], out);
      const midX = x + out.x * width, midY = y + out.y * width;
      let alpha = out.alpha * all[at + 9];
      // Drawn over the finished scene, so also over the Fairy: what she stands in front of is hidden behind her.
      if (over) alpha *= pastFairy(midX, midY, y, fairySpot.value);
      if (alpha < .01) { places[to] = 0; places[to + 1] = 0; places[to + 2] = x; places[to + 3] = y; places[to + 4] = 0; places[to + 5] = 0; continue; }
      const scale = out.width * width / cell[2], cos = Math.cos(out.angle) * scale, sin = Math.sin(out.angle) * scale;
      places[to] = cos; places[to + 1] = sin; places[to + 2] = midX - (cos * cell[2] - sin * cell[3]) / 2; places[to + 3] = midY - (sin * cell[2] + cos * cell[3]) / 2;
      places[to + 4] = alpha; places[to + 5] = side === 2 ? (out.front ? 1 : 0) : side;
    }
    // Changed in place: nothing is drawn from this, only the next frame reads it.
    before.slots = all; before.places = places; before.turn = turn;
    return places;
  }, [slots, seconds, over, kept]);
  return useMemo(() => here && sheet && stage ? { size, sheet, plan, slots, placed, night: stage.night } : null, [here, sheet, stage, size, plan, slots, placed]);
}
type Feelings = NonNullable<ReturnType<typeof useFeelings>>;

export function FeelingLayer({ feelings, side }: { feelings: Feelings | null; side: 'behind' | 'front' }) {
  return feelings ? <FeelingAtlas size={feelings.size} slots={feelings.slots} placed={feelings.placed} front={side === 'front' ? 1 : 0} sheet={feelings.sheet} night={feelings.night} /> : null;
}

/** The picture of each of these flowers. Each is loaded once, and all that are new are handed over together. */
function useShapes(flowers: readonly PlantedFeelings[]) {
  // A source is a number on phones and an object on the web: only good for being the same one again.
  const [shapes, setShapes] = useState<ReadonlyMap<PlantedFeelings['source'], SkImage>>(() => new Map());
  const asked = useRef(new Set<PlantedFeelings['source']>()), releases = useRef<(() => void)[] | null>([]);
  useEffect(() => {
    const fresh = [...new Set(flowers.map(flower => flower.source))].filter(source => !asked.current.has(source));
    if (!fresh.length) return;
    fresh.forEach(source => asked.current.add(source));
    void Promise.all(fresh.map(source => loadData(source, data => Skia.Image.MakeImageFromEncoded(data)).catch(() => null))).then(images => {
      const release = holdGardenImages(images);
      if (!releases.current) { release(); return; }
      releases.current.push(release);
      setShapes(now => new Map([...now, ...fresh.flatMap((source, i) => images[i] ? [[source, images[i]] as const] : [])]));
    });
  }, [flowers]);
  useEffect(() => {
    const had = asked.current;
    releases.current ??= [];
    return () => { releases.current?.forEach(release => release()); releases.current = null; had.clear(); };
  }, []);
  return useMemo(() => flowers.map(flower => shapes.get(flower.source) ?? null), [flowers, shapes]);
}

/** What passes behind the flowers, drawn over the finished scene: the flowers' own shapes are taken out of it. */
export function FeelingsBehindFlowers({ feelings, flowers, bend }: { feelings: Feelings; flowers: readonly PlantedFeelings[]; bend: ((x: number, y: number, seconds: number) => number) | null }) {
  const shapes = useShapes(flowers), { plan } = feelings;
  const picture = useDerivedValue(() => {
    const chosen = plan.value.chosen, seconds = bend ? gardenWeatherSeconds.value : 0;
    return createPicture(canvas => {
      'worklet';
      const paint = Skia.Paint();
      paint.setBlendMode(BlendMode.DstOut);
      for (const at of chosen) {
        const flower = flowers[at], image = shapes[at];
        if (!flower || !image) continue;
        canvas.save();
        canvas.translate(flower.x, flower.y);
        if (bend) { const lean = bend(flower.x, flower.y, seconds); canvas.skew(-lean, 0); canvas.scale(1, 1 - Math.abs(lean) * .12); }
        canvas.drawImageRect(image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect(-flower.width / 2, -flower.tall * flower.width, flower.width, flower.height), paint);
        canvas.restore();
      }
    });
  }, [plan, flowers, shapes, bend]);
  return <Group layer>
    <FeelingLayer feelings={feelings} side="behind" />
    <Picture picture={picture} />
  </Group>;
}
