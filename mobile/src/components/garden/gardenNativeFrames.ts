import { runOnUI } from 'react-native-reanimated';
import { Platform } from 'react-native';
import { runOnUISync } from 'react-native-worklets';
import { createFrameGate, EVEN_FRAME_MS, type GardenRest } from './gardenFrameGate';

export { createFrameGate } from './gardenFrameGate';

type Gate = ReturnType<typeof createFrameGate>;
type UiGlobal = { __skiaFrameGate?: Gate; __closedGardens?: Record<number, boolean>; __frameTimestamp?: number; _getAnimationTimestamp(): number; requestAnimationFrame(run: () => void): void };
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
  const evenMs = Platform.OS === 'ios' ? EVEN_FRAME_MS : 0;
  runOnUI(() => {
    'worklet';
    const closed = (uiGlobal().__closedGardens ??= {});
    delete closed[gardenId];
    const gate = createFrameGate(gardenId, frameClock, run => uiGlobal().requestAnimationFrame(run), true, evenMs), hold = gate.hold;
    gate.hold = (id, paint) => closed[id] === true || hold(id, paint);
    uiGlobal().__skiaFrameGate = gate;
  })();
}
export function removeFrameGate() {
  runOnUI(() => {
    'worklet';
    // Animations of the Garden that closed may run a little longer: still nothing is painted for it.
    const closed = uiGlobal().__closedGardens ?? {};
    uiGlobal().__skiaFrameGate = { hold: id => closed[id] === true, ticks: () => true, drop() {}, touch() {}, moved() {}, rest() {} };
  })();
}
// A closed canvas's view keeps the last picture it painted, and with it every texture of that Garden, until Java
// happens to collect the view. Java sees a tiny object and is in no hurry: each Garden rebuilt (the Refresh button, a
// sign-in, a friend's Garden) added 250 to 500 MB on a Kirin 990, 3.3 GB after six. An empty picture, sent while the canvas
// can still be reached by its number, before React removes the view, says that it is closing; no later frame is painted.
// Our patch to Skia (RNSkAndroidView.h, RNSkAppleView.h) then lets go of the last picture on the thread that paints, and empties Skia's
// cache of what it drew. (iOS lets go of the view by itself, but not of that cache.)
type ViewApi = { setJsiProperty(id: number, name: string, value: unknown): void };
export function closeGardenCanvas(id: number) {
  const views = (globalThis as unknown as { SkiaViewApi: ViewApi }).SkiaViewApi;
  runOnUISync(() => {
    'worklet';
    (uiGlobal().__closedGardens ??= {})[id] = true;
    uiGlobal().__skiaFrameGate?.drop(id);
    views.setJsiProperty(id, 'picture', null);
  });
}
let touching = false;
export function noteGardenTouch(down: boolean) { touching = down; runOnUI(() => { 'worklet'; uiGlobal().__skiaFrameGate?.touch(down); })(); }
// The camera moving, by a gesture or on its own, counts as being touched.
export function noteGardenMotion() { 'worklet'; uiGlobal().__skiaFrameGate?.moved(); }

/** From the UI thread: how much the Garden behind the opening storybook may do. */
export function restGarden(rest: GardenRest) { 'worklet'; uiGlobal().__skiaFrameGate?.rest(rest); }

// What the Garden throws away while it runs (each frame's values, and the whole drawing list whenever an
// animal changes what it is doing) holds native memory that Hermes counts too low, so it put off clearing it: in four
// minutes the painting thread's own heap went from 8 to 120 MB on a Kirin 990. Asking for a collection now and then
// keeps it at 5 to 20. It takes that thread about 10 ms, inside one resting frame, and never happens under a finger.
const CLEAN_EVERY_MS = 20_000;
const collect = () => { 'worklet'; (globalThis as unknown as { gc?: () => void }).gc?.(); };
// What a closed Garden drew is held by its drawing list until both threads have collected.
export function collectGardenMemory() { collect(); runOnUI(collect)(); }
export function keepGardenMemoryLevel() {
  const timer = globalThis.setInterval(() => {
    if (touching) return;
    collectGardenMemory();
  }, CLEAN_EVERY_MS);
  return () => globalThis.clearInterval(timer);
}
