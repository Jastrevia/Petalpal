import { runOnUI } from 'react-native-reanimated';
import { Platform } from 'react-native';
import { createFrameGate, type GardenRest } from './gardenFrameGate';

export { createFrameGate } from './gardenFrameGate';

type Gate = ReturnType<typeof createFrameGate>;
type UiGlobal = { __skiaFrameGate?: Gate; __frameTimestamp?: number; _getAnimationTimestamp(): number; requestAnimationFrame(run: () => void): void };
// A worklet must name globalThis itself: a reference kept outside it would be copied to the UI thread, and cannot be.
const uiGlobal = () => {
  'worklet';
  return globalThis as unknown as UiGlobal;
};

// The time of the frame being made, not of this moment. How far into its frame the Garden gets to paint varies by a few
// milliseconds, and measured between moments two frames could seem too close: a resting Garden then waited one frame
// more each time, 20 a second on a Kirin 990 in place of 30.
const frameClock = () => {
  'worklet';
  return uiGlobal().__frameTimestamp || uiGlobal()._getAnimationTimestamp();
};

export function installFrameGate(gardenId: number) {
  const oncePerFrame = Platform.OS === 'android';
  runOnUI(() => {
    'worklet';
    uiGlobal().__skiaFrameGate = createFrameGate(gardenId, frameClock, run => uiGlobal().requestAnimationFrame(run), oncePerFrame);
  })();
}
export function removeFrameGate() { runOnUI(() => { 'worklet'; uiGlobal().__skiaFrameGate = undefined; })(); }
let touching = false;
export function noteGardenTouch(down: boolean) { touching = down; runOnUI(() => { 'worklet'; uiGlobal().__skiaFrameGate?.touch(down); })(); }
// The camera moving, by a gesture or on its own, counts as being touched.
export function noteGardenMotion() { 'worklet'; uiGlobal().__skiaFrameGate?.moved(); }

/** From the UI thread: how much the Garden behind the opening storybook may do. */
export function restGarden(rest: GardenRest) { 'worklet'; uiGlobal().__skiaFrameGate?.rest(rest); }

// Android: what the Garden throws away while it runs (each frame's values, and the whole drawing list whenever an
// animal changes what it is doing) holds native memory that Hermes counts too low, so it put off clearing it: in four
// minutes the painting thread's own heap went from 8 to 120 MB on a Kirin 990. Asking for a collection now and then
// keeps it at 5 to 20. It takes that thread about 10 ms, inside one resting frame, and never happens under a finger.
const CLEAN_EVERY_MS = 20_000;
const collect = () => { 'worklet'; (globalThis as unknown as { gc?: () => void }).gc?.(); };
// What a closed Garden drew is held by its drawing list until both threads have collected.
export function collectGardenMemory() { collect(); runOnUI(collect)(); }
export function keepGardenMemoryLevel() {
  if (Platform.OS !== 'android') return () => {};
  const timer = globalThis.setInterval(() => {
    if (touching) return;
    collectGardenMemory();
  }, CLEAN_EVERY_MS);
  return () => globalThis.clearInterval(timer);
}
