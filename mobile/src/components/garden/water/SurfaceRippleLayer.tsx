import { runtimeAudit } from '../performance/runtimeAudit';
import { ImageShader, Path, Rect, Shader, Skia } from '@shopify/react-native-skia';
import { useGardenImage } from '../gardenImageScope';
import { memo } from 'react';
import { useDerivedValue } from 'react-native-reanimated';
import { GARDEN_WORLD_HEIGHT, GARDEN_WORLD_WIDTH } from '../gardenMapLayout';
import { useWaterTopFlow, type WaterTopFlow } from './WaterTopAssembly';
import { Platform } from 'react-native';
import { useOpenWater } from './coveredWater';
import { useRestingWater } from './waterFieldBake';
import { RESTING_WATER_BOUNDS } from './waterFieldShaders';
import { MOVING_RIPPLES, RESTING_RIPPLES, RIPPLE_PAGES, WHOLE_RIPPLES } from './surfaceRippleShaders';

// Preview compatibility only: mixed wave periods never reset together.
export const SURFACE_RIPPLE_CYCLE_MS = 18000;

const SURFACE = Skia.RuntimeEffect.Make(WHOLE_RIPPLES);
const SPLIT = { resting: Skia.RuntimeEffect.Make(RESTING_RIPPLES), moving: Skia.RuntimeEffect.Make(MOVING_RIPPLES) };

type SurfaceRippleLayerProps = {
  active: boolean; enabled?: boolean; opacity?: number; flow?: WaterTopFlow;
  width?: number; height?: number; softWorldEdges?: boolean;
};

function SurfaceRippleLayer({ active, enabled = true, opacity = 0.35,
  width = GARDEN_WORLD_WIDTH, height = GARDEN_WORLD_HEIGHT,
  softWorldEdges = false, flow: sharedFlow }: SurfaceRippleLayerProps) {
  runtimeAudit.render('SurfaceRippleLayer');
  const mask = useGardenImage(require('./assets/water-surface-mask.webp'));
  const shoreline = useGardenImage(require('./assets/garden-shore-distance.webp'));
  const standalone = useWaterTopFlow(active && !sharedFlow, enabled && !sharedFlow);
  const flow = sharedFlow ?? standalone;
  const uniforms = useDerivedValue(() => ({
    seconds: flow.enabled ? flow.seconds.value : 0,
    strength: Math.max(0, Math.min(1.5, opacity / 0.35)),
    size: [width, height], softEdges: softWorldEdges ? 1 : 0,
  }), [flow.enabled, opacity, width, height, softWorldEdges]);
  // The pages are the Garden's own: another size or a hard edge is drawn whole.
  const split = softWorldEdges && width === GARDEN_WORLD_WIDTH && height === GARDEN_WORLD_HEIGHT ? SPLIT : null;
  const open = useOpenWater();
  const pages = useRestingWater(enabled ? split?.resting ?? null : null, RIPPLE_PAGES, mask, shoreline);
  if (!enabled || !SURFACE || !mask || !shoreline) return null;
  if (split?.moving && pages) {
    const paint = <Shader source={split.moving} uniforms={uniforms}>
      {pages.map((page, index) => <ImageShader key={index} image={page} rect={RESTING_WATER_BOUNDS} fit="fill" tx="clamp" ty="clamp" />)}
    </Shader>;
    return open ? <Path path={open} antiAlias={false} blendMode="softLight">{paint}</Path>
      : <Rect x={-600} y={-400} width={width + 1200} height={height + 800} blendMode="softLight">{paint}</Rect>;
  }
  return <Rect x={-600} y={-400} width={width + 1200} height={height + 800} blendMode="softLight">
    <Shader source={SURFACE} uniforms={uniforms}>
      <ImageShader image={mask} rect={{ x: 0, y: 0, width, height }} fit="fill" tx="clamp" ty="clamp" />
      <ImageShader image={shoreline} rect={{ x: 0, y: 0, width, height }} fit="fill" tx="clamp" ty="clamp" />
    </Shader>
  </Rect>;
}
export default memo(SurfaceRippleLayer);
