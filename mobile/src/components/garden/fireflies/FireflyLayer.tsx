import { Atlas, Circle, FilterMode, Group, MipmapMode, Points, RadialGradient, Skia, TileMode, useRSXformBuffer, vec, type SkImage } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo } from 'react';
import { Platform } from 'react-native';
import {
  useDerivedValue, useReducedMotion,
  useSharedValue, type SharedValue,
} from 'react-native-reanimated';
import type { MakeOffscreen } from '../gardenStaticRuns';
import { useSheetDetail, type SheetZoom } from '../rendering/sheetDetail';
import { useUIThreadImages } from '../rendering/uiThreadImages';
import { useGardenFrame } from '../useGardenFrame';
import { FIREFLIES, fireflyAt, type Firefly, type FireflySettings } from './fireflyMotion';

const ORIGIN=vec(0,0);
// Separate optical roles. Only the tiny core reaches ivory; the surrounding
// light stays gold. The small ivory core uses src-over to retain its color.
const CORE=['#FFFDF0','#FFF5C0','#F8DE78FA','#F4D77B00'];
const INNER=['#FFF0AAFF','#F9D86BF5','#F0BC4688','#EDB84A00'];
const BLOOM=['#F4D77B99','#E9BF6429','#E9BF6400'];

const TRAIL_OFFSETS = [-5.0, -4.375, -3.75, -3.125, -2.5, -1.875, -1.25, -0.625, 0] as const;

const FireflyDiagnosticTrail = memo(function FireflyDiagnosticTrail({
  fly, seconds, showTrails,
}: {
  fly: Firefly; seconds: SharedValue<number>; showTrails: boolean;
}) {
  const prevTransform = useDerivedValue(() => {
    const p = fireflyAt(fly, seconds.value - 5);
    return [{ translateX: p.x }, { translateY: p.y }];
  }, [fly, seconds]);
  const trailPoints = useDerivedValue(() => {
    const t = seconds.value;
    return TRAIL_OFFSETS.map(dt => {
      const p = fireflyAt(fly, t + dt);
      return vec(p.x, p.y);
    });
  }, [fly, seconds]);

  return <Group>
    {showTrails && (
      <Points
        points={trailPoints}
        mode="polygon"
        style="stroke"
        strokeWidth={1.5}
        strokeCap="round"
        color="#38BDF8B8"
      />
    )}
    <Group transform={prevTransform}>
      <Circle cx={0} cy={0} r={3.6} style="stroke" strokeWidth={1.3} color="#38BDF8E0" />
    </Group>
  </Group>;
});

const FireflyLight=memo(function FireflyLight({fly,seconds,settings}:{
  fly:Firefly; seconds:SharedValue<number>; settings:FireflySettings;
}) {
  // One position per frame, shared by everything drawn for this firefly.
  const state=useDerivedValue(()=>fireflyAt(fly,seconds.value),[fly,seconds]);
  const transform=useDerivedValue(()=>{
    const s=state.value;
    return [{translateX:s.x},{translateY:s.y},{scale:fly.scale}];
  },[fly,state]);
  const coreRadius=useDerivedValue(()=>{
    const s=state.value;
    return settings.coreSize*(settings.maxBrightness?1:s.sizeScale);
  },[state,settings]);
  const coreAlpha=useDerivedValue(()=>{
    const s=state.value;
    const op=settings.maxBrightness?1:Math.pow(s.opacity,.55);
    return Math.min(1,op*settings.brightness*settings.coreOpacity);
  },[state,settings]);
  const innerAlpha=useDerivedValue(()=>{
    const s=state.value;
    const op=settings.maxBrightness?1:Math.pow(s.opacity,.72);
    return Math.min(1,op*settings.brightness*settings.haloOpacity);
  },[state,settings]);
  const bloomAlpha=useDerivedValue(()=>{
    const s=state.value;
    const op=settings.maxBrightness?1:s.opacity;
    return Math.min(1,op*settings.brightness*settings.bloomOpacity);
  },[state,settings]);
  const showDiag = Boolean(__DEV__ && settings.motionDiagnostic);
  return <Group>
    {showDiag && (
      <FireflyDiagnosticTrail
        fly={fly}
        seconds={seconds}
        showTrails={settings.showTrails !== false}
      />
    )}
    <Group transform={transform}>
      {showDiag && (
        <Circle cx={0} cy={0} r={6.8} style="stroke" strokeWidth={1.4} color="#4ADE80E8" />
      )}
      <Group opacity={bloomAlpha} transform={[{rotate:fly.phase},{scaleX:1.13},{scaleY:.86}]}>
        <Circle cx={0} cy={0} r={settings.bloomRadius}>
          <RadialGradient c={vec(.7,-.5)} r={settings.bloomRadius} colors={BLOOM} positions={[0,.4,1]} />
        </Circle>
      </Group>
      <Group opacity={innerAlpha} blendMode="screen" transform={[{rotate:fly.phase*.4},{scaleY:.91}]}>
        <Circle cx={0} cy={0} r={settings.haloRadius}>
          <RadialGradient c={ORIGIN} r={settings.haloRadius} colors={INNER} positions={[0,.36,.66,1]} />
        </Circle>
      </Group>
      <Group opacity={coreAlpha}>
        <Circle cx={0} cy={0} r={coreRadius}>
          <RadialGradient c={ORIGIN} r={coreRadius} colors={CORE} positions={[0,.55,.82,1]} />
        </Circle>
      </Group>
    </Group>
  </Group>;
});

// One firefly's three lights are painted once, side by side, and each frame only places all of them, one kind at a time:
// 3 draws and 4 computed values in place of 144 and 240. Bloom, halo, core, each with its own oval worked in.
const LIGHTS = 3, LIGHT = { bloom: 0, halo: 1, core: 2 };
const SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.None };
const FLY_SCALE = Math.max(...FIREFLIES.map(fly => fly.scale));

function useLightSheet(on: boolean, settings: FireflySettings, detail: number): SkImage | null {
  const { coreSize, haloRadius, bloomRadius } = settings;
  const make = useMemo(() => {
    if (!on) return null;
    const lights = [
      { r: bloomRadius, sx: 1.13, sy: .86, c: vec(.7, -.5), colors: BLOOM.map(color => Skia.Color(color)), positions: [0, .4, 1] },
      { r: haloRadius, sx: 1, sy: .91, c: ORIGIN, colors: INNER.map(color => Skia.Color(color)), positions: [0, .36, .66, 1] },
      { r: coreSize, sx: 1, sy: 1, c: ORIGIN, colors: CORE.map(color => Skia.Color(color)), positions: [0, .55, .82, 1] },
    ];
    const cell = lightCell(settings, detail), density = detail * FLY_SCALE;
    return (offscreen?: MakeOffscreen) => {
      'worklet';
      const surface = offscreen ? offscreen(cell * LIGHTS, cell) : Skia.Surface.MakeOffscreen(cell * LIGHTS, cell);
      if (!surface) return null;
      const canvas = surface.getCanvas();
      lights.forEach((light, index) => {
        const paint = Skia.Paint();
        paint.setAntiAlias(true);
        paint.setShader(Skia.Shader.MakeRadialGradient(light.c, light.r, light.colors, light.positions, TileMode.Clamp));
        canvas.save();
        canvas.translate((index + .5) * cell, cell / 2);
        canvas.scale(density * light.sx, density * light.sy);
        canvas.drawCircle(0, 0, light.r, paint);
        canvas.restore();
      });
      surface.flush();
      const sheet = surface.makeImageSnapshot();
      surface.dispose();
      return [sheet];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the three sizes are all the art takes from the settings
  }, [on, coreSize, haloRadius, bloomRadius, detail]);
  return useUIThreadImages(make)?.[0] ?? null;
}
// Square cells wide enough for the widest light, with a clear edge between them.
const lightCell = ({ bloomRadius, haloRadius, coreSize }: FireflySettings, detail: number) =>
  Math.ceil(2 * Math.max(bloomRadius * 1.13, haloRadius, coreSize) * detail * FLY_SCALE) + 4;

type FlyState = ReturnType<typeof fireflyAt>;
function Lights({ kind, sheet, cell, detail, states, settings }: {
  kind: 0 | 1 | 2; sheet: SkImage; cell: number; detail: number; states: SharedValue<FlyState[]>; settings: FireflySettings;
}) {
  const { count, brightness, maxBrightness } = settings;
  const strength = kind === LIGHT.bloom ? settings.bloomOpacity : kind === LIGHT.halo ? settings.haloOpacity : settings.coreOpacity;
  const power = kind === LIGHT.bloom ? 1 : kind === LIGHT.halo ? .72 : .55;
  const sprites = useMemo(() => FIREFLIES.slice(0, count).map(() => Skia.XYWHRect(kind * cell, 0, cell, cell)), [kind, cell, count]);
  const places = useRSXformBuffer(sprites.length, (place, index) => {
    'worklet';
    const fly = FIREFLIES[index], state = states.value[index];
    if (!state) return;
    const scale = fly.scale / FLY_SCALE / detail * (kind === 2 && !maxBrightness ? state.sizeScale : 1);
    const angle = kind === 0 ? fly.phase : kind === 1 ? fly.phase * .4 : 0;
    const cos = Math.cos(angle) * scale, sin = Math.sin(angle) * scale;
    place.set(cos, sin, state.x - (cos - sin) * cell / 2, state.y - (sin + cos) * cell / 2);
  });
  const colors = useDerivedValue(() => states.value.map(state =>
    [1, 1, 1, Math.min(1, (maxBrightness ? 1 : Math.pow(state.opacity, power)) * brightness * strength)]), [states, power, strength, brightness, maxBrightness]);
  return <Atlas image={sheet} sprites={sprites} transforms={places} colors={colors as never} colorBlendMode="modulate" sampling={SAMPLING}
    blendMode={kind === LIGHT.halo ? 'screen' : 'srcOver'} />;
}

function LightSheet({ sheet, seconds, settings, detail }: { sheet: SkImage; seconds: SharedValue<number>; settings: FireflySettings; detail: number }) {
  const { count } = settings, cell = lightCell(settings, detail);
  // One position per frame, shared by a firefly's three lights.
  const states = useDerivedValue(() => {
    const now = seconds.value, all: FlyState[] = [];
    for (let i = 0; i < Math.min(count, FIREFLIES.length); i++) all.push(fireflyAt(FIREFLIES[i], now));
    return all;
  }, [seconds, count]);
  return <>{([0, 1, 2] as const).map(kind =>
    <Lights key={kind} kind={kind} sheet={sheet} cell={cell} detail={detail} states={states} settings={settings} />)}</>;
}

// Until the sheet is painted, and while the flight is tuned with its routes shown, each firefly is drawn by itself.
function Fireflies({ seconds, settings, detail }: { seconds: SharedValue<number>; settings: FireflySettings; detail: number | null }) {
  const sheet = useLightSheet(Platform.OS !== 'ios' && detail !== null && !(__DEV__ && settings.motionDiagnostic), settings, detail ?? 1);
  if (sheet && detail) return <LightSheet sheet={sheet} seconds={seconds} settings={settings} detail={detail} />;
  return FIREFLIES.slice(0, settings.count).map((fly, i) => <FireflyLight key={i} fly={fly} seconds={seconds} settings={settings} />);
}

/** GardenScene mounts this only while the shared night fade and world are active. */
export default function FireflyLayer({clock,light,settings,fit=0,zoom}:{
  clock:SharedValue<number>; light:SharedValue<number>; settings:FireflySettings; fit?:number; zoom?:SheetZoom;
}) {
  const { detail, close } = useSheetDetail(zoom, fit);
  const reduced=useReducedMotion();
  const seconds=useSharedValue(0);
  const speed=useSharedValue(settings.speed);
  useEffect(()=>{speed.value=settings.speed;},[settings.speed,speed]);
  const frame=useGardenFrame(info => {
    'worklet';
    if(reduced) return;
    const dt=Math.min(.064,Math.max(0,(info.timeSincePreviousFrame??16.667)/1000));
    seconds.value+=dt*speed.value+clock.value*0;
  },false);
  useEffect(()=>{
    frame.setActive(!reduced);
    return ()=>frame.setActive(false);
  },[frame,reduced]);
  return <Group opacity={light}>
    <Fireflies key={close ? 'near' : 'far'} seconds={seconds} settings={settings} detail={detail} />
  </Group>;
}
