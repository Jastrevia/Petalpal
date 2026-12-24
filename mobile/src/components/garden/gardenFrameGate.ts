import { restingFrameSkipped } from './gardenRenderQuality';

// Shared by native (gardenNativeFrames.ts) and web (GardenCanvas.web.tsx). The app's canvas belongs to Skia, which paints whenever an animated value changes. Our patch to its
// container asks this gate first (patches/@shopify+react-native-skia), so a Garden left alone paints at
// 30 frames a second, as on the web. A frame held back is painted next, so the last one is never lost.
// `oncePerFrame` (Android): a drag moves the camera while the phone hands out touches, then the Garden's clock ticks in the
// same frame, and each used to paint the whole Garden: 32 frames a second on a phone that can show 60. There every
// paint waits for the frame's animation step, which draws the newest state once, touches of that same frame included.
export function createFrameGate(gardenId: number, clock: () => number, nextFrame: (run: () => void) => void, oncePerFrame: boolean) {
  'worklet';
  let lastPaint = 0, lastTouch = clock(), touching = false, held: (() => void) | null = null, waiting = false;
  let asked = -1, lastTick = 0, tick = true;
  const flush = () => {
    waiting = false;
    if (!held) return;
    const now = clock();
    if (restingFrameSkipped(now, lastTouch, lastPaint, touching)) { waiting = true; nextFrame(flush); return; }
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
      if (oncePerFrame || restingFrameSkipped(now, lastTouch, lastPaint, touching)) {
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
      const now = clock();
      if (now !== asked) { asked = now; tick = !restingFrameSkipped(now, lastTouch, lastTick, touching); if (tick) lastTick = now; }
      return tick;
    },
    touch(down: boolean) { touching = down; lastTouch = clock(); },
    moved() { lastTouch = clock(); },
  };
}

