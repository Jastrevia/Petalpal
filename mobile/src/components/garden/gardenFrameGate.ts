import { restingFrameSkipped } from './gardenRenderQuality';

// Shared by native (gardenNativeFrames.ts) and web (GardenCanvas.web.tsx). The app's canvas belongs to Skia, which paints whenever an animated value changes. Our patch to its
// container asks this gate first (patches/@shopify+react-native-skia), so a Garden left alone paints at
// 30 frames a second, as on the web. A frame held back is painted next, so the last one is never lost.
// `oncePerFrame` (Android): a drag moves the camera while the phone hands out touches, then the Garden's clock ticks in the
// same frame, and each used to paint the whole Garden: 32 frames a second on a phone that can show 60. There every
// paint waits for the frame's animation step, which draws the newest state once, touches of that same frame included.
// For the storybook that opens the phone app (opening/StorybookOpening.tsx). While the closed book waits the Garden is
// `quiet`: its clocks stop and it paints only now and then, for pictures that arrive late. While the page turns it is
// `frozen` and paints nothing: one whole Garden kept the graphics chip busy for 30 ms, and each was a jerk in the page.
export type GardenRest = 'awake' | 'quiet' | 'frozen';
const QUIET_PAINT_MS = 600;
// iPad Pro and iPhone Pro screens change 120 times a second. The Garden ran after that and could not keep up: 65 to 74 uneven
// frames, the graphics chip never idle, and the iPad so hot that iPadOS slowed it down (2026-12-30: 27 a second). Every
// second change is 60 even ones. On a 60 Hz screen two frames are never this close.
export const EVEN_FRAME_MS = 12;
export function createFrameGate(gardenId: number, clock: () => number, nextFrame: (run: () => void) => void, oncePerFrame: boolean, evenMs = 0) {
  'worklet';
  let lastPaint = 0, lastTouch = clock(), touching = false, held: (() => void) | null = null, waiting = false;
  let asked = -1, lastTick = 0, tick = true, rest: GardenRest = 'awake';
  const skipped = (now: number) => rest === 'frozen' || now - lastPaint < evenMs || (rest === 'quiet' ? now - lastPaint < QUIET_PAINT_MS : restingFrameSkipped(now, lastTouch, lastPaint, touching));
  const flush = () => {
    waiting = false;
    if (!held) return;
    const now = clock();
    if (skipped(now)) { waiting = true; nextFrame(flush); return; }
    const paint = held;
    held = null;
    lastPaint = now;
    paint();
  };
  return {
    // True when the frame was held back.
    hold(id: number, paint: () => void) {
      if (id !== gardenId) return false;
      const now = clock();
      if (oncePerFrame || skipped(now)) {
        held = paint;
        if (!waiting) { waiting = true; nextFrame(flush); }
        return true;
      }
      held = null;
      lastPaint = now;
      return false;
    },
    // Whether the Garden's clocks move on in this frame (useGardenFrame.ts): at rest only as often as it is painted. One
    // answer for all of them: they are asked one after another within the same frame.
    ticks() {
      if (rest !== 'awake') return false;
      const now = clock();
      if (now !== asked) { asked = now; tick = now - lastTick >= evenMs && !restingFrameSkipped(now, lastTouch, lastTick, touching); if (tick) lastTick = now; }
      return tick;
    },
    /** The canvas is closing: the frame it still waits to paint is not painted. */
    drop(id: number) { if (id === gardenId) held = null; },
    touch(down: boolean) { touching = down; lastTouch = clock(); },
    moved() { lastTouch = clock(); },
    rest(next: GardenRest) {
      if (rest === next) return;
      if (next === 'awake') lastTouch = clock();
      // What still waited to be painted is what the page will show.
      if (next === 'frozen' && held) { const paint = held; held = null; lastPaint = clock(); paint(); }
      rest = next;
    },
  };
}

