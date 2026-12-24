import { Circle, Group, RadialGradient, vec } from '@shopify/react-native-skia';
import { useDerivedValue, useReducedMotion, type SharedValue } from 'react-native-reanimated';
import { sceneShown, visitPose, type Visit } from './critterVisits';
import { useDogLights, type DogLight } from './dogLights';
import { useWalkerCells, WALKERS } from './GardenCritters';
import { LIGHT_POINTS } from './holidayLightPoints';
import { MALTESE_ACTIONS, PUPPY_ACTIONS } from './puppyLooks';

// After dark the puppy's gold star and the Maltese's gold bell glow, so the dogs can be seen (owner,
// 2026-12-24): a warm light that brings back the colours of the dog and the ground around it (it
// dodges what is painted there, so a tree or a table in front of the dog is lit, never painted over),
// a soft halo, and a small bright point on the charm itself. Drawn after the night grade, on the
// charm's place in every painted frame (holidayLightPoints.ts); `light` is the night, 0 to 1.
const ORIGIN = vec(0, 0);
// Radii in world units (the puppy is 113 long, the Maltese about half that).
const SIZE = { star: { lit: 104, halo: 30, core: 6.5 }, bell: { lit: 70, halo: 23, core: 5.5 } } as const;
// (The night grade keeps 0.28 of the red, 0.37 of the green and 0.62 of the blue: these give most of it back, in
// that proportion, a little warm. The Maltese is white, so its own light is softer.)
const LIT = {
  star: ['rgb(168, 138, 38)', 'rgb(150, 120, 32)', 'rgb(74, 57, 14)', 'rgb(0, 0, 0)'],
  bell: ['rgb(146, 116, 26)', 'rgb(126, 98, 22)', 'rgb(62, 47, 10)', 'rgb(0, 0, 0)'],
};
const HALO = ['rgba(255, 214, 128, 0.62)', 'rgba(255, 190, 92, 0.24)', 'rgba(255, 170, 70, 0)'];
const CORE = ['rgba(255, 250, 226, 1)', 'rgba(255, 224, 146, 0.75)', 'rgba(255, 200, 100, 0)'];

export default function HolidayGlow({ clock, light }: { clock: SharedValue<number>; light: SharedValue<number> }) {
  const lights = useDogLights();
  return <>{lights.map(item => <Light key={`${item.visit.key}-${item.look}`} item={item} clock={clock} light={light}
    other={lights.find(next => next !== item)?.visit} />)}</>;
}

function Light({ item: { visit, look }, other, clock, light }: { item: DogLight; other?: Visit; clock: SharedValue<number>; light: SharedValue<number> }) {
  const reduced = !!useReducedMotion();
  const walker = WALKERS[look], actions = look === 'star' ? PUPPY_ACTIONS.star : MALTESE_ACTIONS.bell;
  const { frames, w, scale } = walker, points = LIGHT_POINTS[look], size = SIZE[look];
  const { running, frame, restFrame, actionShown } = useWalkerCells(visit, clock, frames, { reduced, actions });
  const transform = useDerivedValue(() => {
    const pose = visitPose(visit, clock.value), action = visit.action;
    let x: number, y: number;
    if (action && actionShown.value > 0.5) {
      const spec = actions[action.kind], sheet = points[action.kind];
      const cell = Math.max(0, Math.min(spec.count - 1, Math.floor((clock.value - action.start) * 12)));
      x = sheet[cell * 2] + w / 2 - spec.anchorX; y = sheet[cell * 2 + 1] + frames.ground - spec.ground;
    } else if (restFrame.value >= 0) {
      x = points.rest[restFrame.value * 2]; y = points.rest[restFrame.value * 2 + 1];
    } else if (running) {
      x = points.run[frame.value * 2] + (frames.run!.cell?.x ?? 0); y = points.run[frame.value * 2 + 1] + (frames.run!.cell?.y ?? 0);
    } else { x = points.walk[frame.value * 2]; y = points.walk[frame.value * 2 + 1]; }
    return [{ translateX: pose.x + (pose.dx < 0 ? -1 : 1) * scale * (x - w / 2) }, { translateY: pose.y + scale * (y - frames.ground) }];
  }, [visit, actions, points, frames, w, scale, running]);
  // It breathes a little, like a lantern.
  const opacity = useDerivedValue(() => light.value * visitPose(visit, clock.value).opacity * (1 - sceneShown(visit.inScene, clock.value))
    * (reduced ? 0.94 : 0.94 + 0.06 * Math.sin(clock.value * 1.7)), [visit, reduced]);
  // Side by side, their two lights share the work, or they would burn out the fur between them.
  const lit = useDerivedValue(() => {
    if (!other) return 1;
    const a = visitPose(visit, clock.value), b = visitPose(other, clock.value);
    return 1 - 0.45 * b.opacity * Math.max(0, 1 - Math.hypot(a.x - b.x, a.y - b.y) / 170);
  }, [visit, other]);
  return <Group transform={transform} opacity={opacity}>
    <Circle cx={0} cy={0} r={size.lit} opacity={lit} blendMode="colorDodge"><RadialGradient c={ORIGIN} r={size.lit} colors={LIT[look]} positions={[0, 0.3, 0.66, 1]} /></Circle>
    <Circle cx={0} cy={0} r={size.halo} blendMode="screen"><RadialGradient c={ORIGIN} r={size.halo} colors={HALO} positions={[0, 0.42, 1]} /></Circle>
    <Circle cx={0} cy={0} r={size.core} blendMode="screen"><RadialGradient c={ORIGIN} r={size.core} colors={CORE} positions={[0, 0.4, 1]} /></Circle>
  </Group>;
}
