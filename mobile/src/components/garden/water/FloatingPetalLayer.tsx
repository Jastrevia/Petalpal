import { Atlas, BlurMask, drawAsPicture, FilterMode, Group, LinearGradient, MipmapMode, Path, Skia, useRSXformBuffer, vec, type SkImage, type SkPicture } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useState } from 'react';
import { AppState, PixelRatio, Platform } from 'react-native';
import { useAnimatedReaction, useDerivedValue, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useGardenFrame } from '../useGardenFrame';
import { scheduleOnRN } from 'react-native-worklets';
import { useUIThreadImages } from '../rendering/uiThreadImages';
import {
  FLOATING_PETALS, PETAL_FOLDS, PETAL_PATHS, PETAL_WATERFALL_EXCLUSION,
  getPetalPose, petalWorldLength, type FloatingPetal,
} from './floatingPetalConfig';

const SHAPES = PETAL_PATHS.map(path => Skia.Path.MakeFromSVGString(path)!);
const FOLDS = PETAL_FOLDS.map(path => Skia.Path.MakeFromSVGString(path)!);
const WATER_LIGHT = Skia.Path.MakeFromSVGString('M -3.8 2.1 Q -0.5 3.2 2.3 2.4')!;
const WATERFALL_CLIP = Skia.Path.Rect(PETAL_WATERFALL_EXCLUSION);

type PetalFlow = { seconds: SharedValue<number>; enabled: boolean };
type ImpactPlacement = { x: number; y: number; width: number; height: number; rotation: number };
type FloatingPetalLayerProps = {
  active?: boolean;
  fit?: number;
  /** The camera's zoom and its widest view, so Android can paint the petals ahead at the size they are seen. */
  zoom?: { value: SharedValue<number>; widest: number };
  flow?: PetalFlow;
  impactPlacement?: ImpactPlacement;
};

// Everything about a petal but its place and its glint: it never changes.
function PetalArt({ petal }: { petal: FloatingPetal }) {
  return <>
    {/* Flush, diffuse water contact: no detached drop shadow or raised edge. */}
    {petal.contact && <Path path={SHAPES[petal.shape]} color="#527F79" opacity={0.065}>
      <BlurMask blur={0.75} style="normal" respectCTM />
    </Path>}
    {/* Feather only the translucent pigment fringe. Keeping a separate readable
        center avoids a tiny blurred silhouette disappearing at normal fit. */}
    <Path path={SHAPES[petal.shape]} color={petal.pigment[1]} opacity={0.15}>
      <BlurMask blur={petal.softness + 0.45} style="normal" respectCTM />
    </Path>
    <Path path={SHAPES[petal.shape]} opacity={petal.softness > 0.3 ? 0.82 : 1}>
      <LinearGradient start={vec(-0.6, -3.1)} end={vec(1.5, 3)}
        colors={petal.pigment} positions={[0, 0.3, 0.65, 1]} />
    </Path>
    {petal.shape >= 4 && <Path path={FOLDS[petal.shape]} style="stroke" strokeWidth={0.48}
      strokeCap="round" color="#FAEBD6" opacity={0.21}>
      <BlurMask blur={0.35} style="normal" respectCTM />
    </Path>}
  </>;
}

// Only a few tips catch a faint, changing trace of the surrounding water.
function PetalGlint() {
  return <Path path={WATER_LIGHT} style="stroke" strokeWidth={0.55} strokeCap="round" color="#D4E9DB">
    <BlurMask blur={0.6} style="normal" respectCTM />
  </Path>;
}
function useGlintOpacity(petal: FloatingPetal, seconds: SharedValue<number>, enabled: boolean) {
  return useDerivedValue(() => {
    const t = enabled ? seconds.value : 0;
    return 0.075 + Math.sin(t * 0.38 + petal.x * 0.014 + petal.y * 0.006) * 0.022;
  }, [petal, seconds, enabled]);
}

const Petal = memo(function Petal({ petal, seconds, enabled, fit }: {
  petal: FloatingPetal; seconds: SharedValue<number>; enabled: boolean; fit: number;
}) {
  const scale = petalWorldLength(petal.lengthPx, fit) / 14;
  const transform = useDerivedValue(() => {
    const pose = getPetalPose(petal, enabled ? seconds.value : 0);
    return [{ translateX: pose.x }, { translateY: pose.y }, { rotate: pose.rotation },
      { scale }, { scaleY: petal.widthScale }];
  }, [petal, seconds, enabled, scale]);
  const lightOpacity = useGlintOpacity(petal, seconds, enabled);
  return <Group transform={transform} opacity={petal.opacity}>
    <PetalArt petal={petal} />
    {petal.glint && <Group opacity={lightOpacity}><PetalGlint /></Group>}
  </Group>;
});

// Android works a blur out again for every petal whenever it stirs, which cost more than the water under it. There the
// petals are painted once, side by side on one sheet, and each frame only places them. (Skia also kept every one of
// those blurs, see SoftSprite.tsx.) The glints have the sheet's last row, one for each petal that has one.
const COLUMNS = 8, PETAL_ROWS = Math.ceil(FLOATING_PETALS.length / COLUMNS);
// A petal's own box in its 14-unit drawing, blur included.
const CELL = { width: 19, height: 13 };
const GLINTS = FLOATING_PETALS.filter(petal => petal.glint), ROWS = PETAL_ROWS + Math.ceil(GLINTS.length / COLUMNS);
const SHEET = [...FLOATING_PETALS.map((petal, cell) => ({ petal, cell, glint: false })),
  ...GLINTS.map((petal, index) => ({ petal, cell: PETAL_ROWS * COLUMNS + index, glint: true }))];

// `detail` is sheet pixels per world unit.
function usePetalSheet(on: boolean, fit: number, detail: number): SkImage | null {
  const [picture, setPicture] = useState<SkPicture | null>(null);
  const most = Math.max(...FLOATING_PETALS.map(petal => petal.lengthPx)), unit = petalWorldLength(most, fit) / 14 * detail;
  const width = Math.ceil(CELL.width * unit) * COLUMNS, height = Math.ceil(CELL.height * unit) * ROWS;
  useEffect(() => {
    if (!on) return;
    let live = true, drawn: SkPicture | null = null;
    void drawAsPicture(<Group>{SHEET.map(({ petal, cell, glint }) => <Group key={cell} opacity={petal.opacity} transform={[
      { translateX: (cell % COLUMNS + 0.5) * width / COLUMNS }, { translateY: (Math.floor(cell / COLUMNS) + 0.5) * height / ROWS },
      { scale: petalWorldLength(petal.lengthPx, fit) / 14 * detail }, { scaleY: petal.widthScale }]}>{glint ? <PetalGlint /> : <PetalArt petal={petal} />}</Group>)}</Group>,
    { x: 0, y: 0, width, height }).then(next => { if (!live) { next.dispose(); return; } drawn = next; setPicture(next); }, () => {});
    return () => { live = false; setPicture(null); drawn?.dispose(); };
  }, [on, fit, detail, width, height]);
  const make = useMemo(() => picture ? () => {
    'worklet';
    const surface = Skia.Surface.MakeOffscreen(width, height);
    if (!surface) return null;
    surface.getCanvas().drawPicture(picture);
    surface.flush();
    const sheet = surface.makeImageSnapshot();
    surface.dispose();
    return [sheet];
  } : null, [picture, width, height]);
  return useUIThreadImages(make)?.[0] ?? null;
}

const SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.None };
const cellRect = (cell: number, width: number, height: number) => Skia.XYWHRect(cell % COLUMNS * width, Math.floor(cell / COLUMNS) * height, width, height);

function SheetGlint({ petal, cell, sheet, flow, detail }: { petal: FloatingPetal; cell: number; sheet: SkImage; flow: PetalFlow; detail: number }) {
  const { seconds, enabled } = flow, width = sheet.width() / COLUMNS, height = sheet.height() / ROWS;
  const sprites = useMemo(() => [cellRect(cell, width, height)], [cell, width, height]);
  const place = useMemo(() => [Skia.RSXform(1 / detail, 0, -width / 2 / detail, -height / 2 / detail)], [detail, width, height]);
  const transform = useDerivedValue(() => {
    const pose = getPetalPose(petal, enabled ? seconds.value : 0);
    return [{ translateX: pose.x }, { translateY: pose.y }, { rotate: pose.rotation }];
  }, [petal, seconds, enabled]);
  const opacity = useGlintOpacity(petal, seconds, enabled);
  return <Group transform={transform} opacity={opacity}><Atlas image={sheet} sprites={sprites} transforms={place} sampling={SAMPLING} /></Group>;
}

function PetalSheet({ sheet, flow, detail }: { sheet: SkImage; flow: PetalFlow; detail: number }) {
  const { seconds, enabled } = flow, cellWidth = sheet.width() / COLUMNS, cellHeight = sheet.height() / ROWS;
  const sprites = useMemo(() => FLOATING_PETALS.map((_, index) => cellRect(index, cellWidth, cellHeight)), [cellWidth, cellHeight]);
  const transforms = useRSXformBuffer(FLOATING_PETALS.length, (place, index) => {
    'worklet';
    const pose = getPetalPose(FLOATING_PETALS[index], enabled ? seconds.value : 0);
    const cos = Math.cos(pose.rotation) / detail, sin = Math.sin(pose.rotation) / detail;
    place.set(cos, sin, pose.x - cos * cellWidth / 2 + sin * cellHeight / 2, pose.y - sin * cellWidth / 2 - cos * cellHeight / 2);
  });
  return <>
    <Atlas image={sheet} sprites={sprites} transforms={transforms} sampling={SAMPLING} />
    {GLINTS.map((petal, index) => <SheetGlint key={petal.id} petal={petal} cell={PETAL_ROWS * COLUMNS + index} sheet={sheet} flow={flow} detail={detail} />)}
  </>;
}

// `closest`: the zoom the sheet is still sharp at. Until it is painted the petals are drawn themselves.
function Petals({ flow, fit, closest }: { flow: PetalFlow; fit: number; closest: number | null }) {
  const detail = PixelRatio.get() * fit * (closest ?? 1);
  const sheet = usePetalSheet(Platform.OS === 'android' && closest !== null && fit > 0, fit, detail);
  if (sheet) return <PetalSheet sheet={sheet} flow={flow} detail={detail} />;
  return FLOATING_PETALS.map(petal => <Petal key={petal.id} petal={petal} seconds={flow.seconds} enabled={flow.enabled} fit={fit} />);
}

function PetalSurface({ flow, fit = 0.4, zoom, impactPlacement }: FloatingPetalLayerProps & { flow: PetalFlow }) {
  // Painted for up to twice the widest view, and again for as close as the camera goes (constrainGardenCamera), so they
  // never soften.
  const widest = zoom?.widest ?? 1, finest = 2 * widest, closest = Math.max(3, 3 * widest);
  const [close, setClose] = useState(false);
  const scale = zoom?.value;
  useAnimatedReaction(() => !!scale && scale.value > finest,
    (now, before) => { if (now !== before) scheduleOnRN(setClose, now); }, [scale, finest]);
  const impactClip = useMemo(() => {
    // Circumscribe the rotated impact with generous splash clearance. This only
    // clips petals and follows DEV impact calibration without touching the falls.
    const impact = impactPlacement ?? { x: 1040, y: 250, width: 110, height: 57, rotation: 2.25 };
    const radius = Math.hypot(impact.width, impact.height) / 2 + 100;
    return Skia.Path.Circle(impact.x, impact.y, radius);
  }, [impactPlacement]);
  return <Group clip={WATERFALL_CLIP} invertClip>
    <Group clip={impactClip} invertClip>
      <Petals key={close ? 'near' : 'far'} flow={flow} fit={fit} closest={zoom ? (close ? closest : finest) : null} />
    </Group>
  </Group>;
}

function StandalonePetals({ active = true, ...props }: FloatingPetalLayerProps) {
  const seconds = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);
  const frame = useGardenFrame(info => {
    'worklet';
    seconds.value += Math.min(info.timeSincePreviousFrame ?? 0, 64) / 1000;
  }, false);
  useEffect(() => {
    frame.setActive(active && foreground && !reducedMotion);
    return () => frame.setActive(false);
  }, [active, foreground, reducedMotion, frame]);
  return <PetalSurface {...props} flow={{ seconds, enabled: !reducedMotion }} />;
}

function FloatingPetalLayer(props: FloatingPetalLayerProps) {
  return props.flow ? <PetalSurface {...props} flow={props.flow} /> : <StandalonePetals {...props} />;
}
export default memo(FloatingPetalLayer);
