import { runtimeAudit } from '../performance/runtimeAudit';
import { Image, ImageShader, Path, Rect, Shader, Skia, type SkImage, type SkRuntimeEffect } from '@shopify/react-native-skia';
import { useGardenImage } from '../gardenImageScope';
import { Platform } from 'react-native';
import { useState } from 'react';
import { useAnimatedReaction, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useWaterTopFlow, type WaterTopFlow } from './WaterTopAssembly';
import GardenSubmergedRocks, { STONE_BOUNDS, useStoneFloor } from './GardenSubmergedRocks';
import { useOpenWater } from './coveredWater';
import { useRestingWater } from './waterFieldBake';
import { movingWaterField, RESTING_WATER_BOUNDS, RESTING_WATER_FIELD, WATER_FIELD_PAGES, WHOLE_WATER_FIELD } from './waterFieldShaders';
import { GARDEN_WATER_COLOR } from '../gardenMapLayout';

// A colored mineral bed seen through clear aqua, rather than relief added over
// an opaque cyan wash. The original shore-distance map controls transmission;
// geometry, shoreline masks and the shared refraction remain untouched.
const FIELD = Skia.RuntimeEffect.Make(WHOLE_WATER_FIELD);
// The resting water is worked out once (waterFieldBake.ts) and only the waves each frame: whole, this one shader took a quarter
// of a phone-sized frame's graphics time in a browser. (iPhone and iPad too since 2026-12-30: they had been left out.)
const RESTING = Skia.RuntimeEffect.Make(RESTING_WATER_FIELD);
const made = new Map<string, SkRuntimeEffect | null>();
function movingEffect(weather: boolean, stones: boolean) {
  const key = `${weather}:${stones}`;
  if (!made.has(key)) made.set(key, Skia.RuntimeEffect.Make(movingWaterField({ weather, stones })));
  return made.get(key)!;
}
const WORLD = { x: 0, y: 0, width: 2400, height: 1800 };

export default function GardenWaterField({ image, active, animated = true, flow, rain = 0, weather }: {
  image: SkImage; active: boolean; animated?: boolean; flow?: WaterTopFlow; rain?: number;
  /** Live rain, wind (0..1, beyond the calm breeze) and lightning flash for the surface; overrides `rain`. */
  weather?: { rain: SharedValue<number>; wind: SharedValue<number>; flash: SharedValue<number> };
}) {
  runtimeAudit.render('GardenWaterField');
  const material = useGardenImage(require('./assets/painterly-water-base.webp'));
  const floor = useGardenImage(require('./assets/ornamental-water-floor.webp'));
  const shore = useGardenImage(require('./assets/garden-shore-distance.webp'));
  const wet = useGardenImage(require('./assets/water-surface-mask.webp'));
  const standalone = useWaterTopFlow(active && !flow, animated && !flow);
  const clock = flow ?? standalone;
  const displayP3 = Platform.OS === 'web' ? 1 : 0;
  const uniforms = useDerivedValue(() => ({
    displayP3, seconds: clock.enabled ? clock.seconds.value : 0, rain: weather ? weather.rain.value : rain,
    wind: weather ? weather.wind.value : 0, flash: weather ? weather.flash.value : 0,
  }), [displayP3, clock.enabled, clock.seconds, rain, weather]);
  const base = material ?? image;
  const stones = useStoneFloor(), open = useOpenWater();
  const pages = useRestingWater(RESTING, WATER_FIELD_PAGES, shore, wet);
  // Wind and rain need more of the shader, so it is only swapped in while there is some.
  const [rough, setRough] = useState(rain > 0);
  useAnimatedReaction(() => weather ? weather.rain.value > 0 || weather.wind.value > 0 || weather.flash.value > 0 : rain > 0,
    (now, before) => { if (now !== before) scheduleOnRN(setRough, now); }, [weather, rain]);
  // While the field's textures load: the solid water colour under the base painting, as the scene drew before.
  if (!FIELD || !floor || !shore || !wet) return <>
    <Rect x={-2400} y={-2400} width={7200} height={6600} color={GARDEN_WATER_COLOR} />
    <Image image={base} x={0} y={0} width={2400} height={1800} fit="fill" />
    <GardenSubmergedRocks flow={clock} floor={stones} />
  </>;
  const moving = pages && movingEffect(rough, stones !== null);
  if (moving && pages) {
    const paint = <Shader source={moving} uniforms={uniforms}>
      <ImageShader image={floor} rect={WORLD} fit="fill" tx="mirror" ty="mirror" />
      {pages.map((page, index) => <ImageShader key={index} image={page} rect={RESTING_WATER_BOUNDS} fit="fill" tx="clamp" ty="clamp" />)}
      <ImageShader image={shore} rect={WORLD} fit="fill" tx="clamp" ty="clamp" />
      <ImageShader image={wet} rect={WORLD} fit="fill" tx="clamp" ty="clamp" />
      {stones && <ImageShader image={stones} rect={STONE_BOUNDS} fit="fill" tx="decal" ty="decal" />}
    </Shader>;
    // The plain colour lies under the islands, three of which let a hundredth of it through.
    return open ? <>
      <Rect x={-2400} y={-2400} width={7200} height={6600} color={GARDEN_WATER_COLOR} />
      <Path path={open} antiAlias={false}>{paint}</Path>
    </> : <Rect x={-2400} y={-2400} width={7200} height={6600}>{paint}</Rect>;
  }
  return <>
    <Rect x={-2400} y={-2400} width={7200} height={6600}>
      <Shader source={FIELD} uniforms={uniforms}>
        <ImageShader image={floor} rect={WORLD} fit="fill" tx="mirror" ty="mirror" />
        <ImageShader image={shore} rect={WORLD} fit="fill" tx="clamp" ty="clamp" />
        <ImageShader image={wet} rect={WORLD} fit="fill" tx="clamp" ty="clamp" />
      </Shader>
    </Rect>
    <GardenSubmergedRocks flow={clock} floor={stones} />
  </>;
}
