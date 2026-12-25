// Where everything is while the storybook opens. All of it runs on the UI thread, once per frame.

/** 0 to 1 while `at` goes from `from` to `to`, slow at both ends. */
export function part(at: number, from: number, to: number) {
  'worklet';
  const x = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return x * x * (3 - 2 * x);
}

/** The closed book: a square, a little above the middle. */
export function bookPlace(width: number, height: number) {
  'worklet';
  const size = Math.min(width * 0.74, height * 0.62, 460);
  return { size, x: width / 2, y: height * 0.48 };
}

/** How large the page must grow, from its middle, to pass every edge of the screen. */
export function fullPage(width: number, height: number) {
  'worklet';
  const { size, x, y } = bookPlace(width, height);
  return 2 * Math.max(x, width - x, y, height - y) / size * 1.04;
}

export const OPEN_MS = 1700;
// The closed book is seen for at least this long, so that a quick start still shows a cover and not a flash.
export const CLOSED_MS = 600;
// A Garden just drawn for the first time holds the thread twice for up to a second (its pictures go to the graphics chip,
// then its still layers are put together). The page waits for this many smooth frames in a row, but not for ever.
const SMOOTH_MS = 40, SMOOTH_FRAMES = 14, LONGEST_WAIT_MS = 3_500;
// After a late frame the page goes on from where it was, a little slower, and never skips ahead.
const LONGEST_STEP_MS = 34;
export type Turning = { at: number; waited: number; smooth: number };
/** One frame, `since` milliseconds after the last: first the wait for a calm moment, then the page. */
export function turnOn(now: Turning, since: number): Turning {
  'worklet';
  if (now.at > 0) return { ...now, at: Math.min(1, now.at + Math.min(since, LONGEST_STEP_MS) / OPEN_MS) };
  const waited = now.waited + since, smooth = since < SMOOTH_MS ? now.smooth + 1 : 0;
  const calm = waited >= CLOSED_MS && smooth >= SMOOTH_FRAMES;
  return { at: calm || waited >= LONGEST_WAIT_MS ? 0.001 : 0, waited, smooth };
}
/** `at` runs 0 to 1 over OPEN_MS: the cover turns first; the page starts growing before it has quite landed. */
export function opened(at: number, width: number, height: number) {
  'worklet';
  const grow = part(at, 0.36, 1);
  return { turn: -172 * part(at, 0, 0.7), scale: 1 + (fullPage(width, height) - 1) * grow * grow, page: 1 - part(at, 0.6, 0.95) };
}

/** Petal `index`, from the middle of the book: out and up, turning, then sinking. */
export function petalFlight(index: number, at: number, reach: number) {
  'worklet';
  const start = 0.06 + (index % 6) * 0.035, t = Math.min(1, Math.max(0, (at - start) / (0.94 - start)));
  const out = 1 - (1 - t) * (1 - t), angle = index * 2.4, far = reach * (0.45 + (index % 5) * 0.13);
  return {
    x: Math.cos(angle) * far * out + Math.sin(t * 5 + index) * 14 * t,
    y: (Math.sin(angle) * 0.8 - 0.25) * far * out + reach * 0.35 * t * t,
    turn: angle + t * (index % 2 ? 4.5 : -4.5),
    size: 0.9 + (index % 3) * 0.4,
    shown: 0.95 * part(t, 0, 0.12) * (1 - part(t, 0.65, 1)),
  };
}
