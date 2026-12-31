import type { SkImage, SkPicture, SkSurface } from '@shopify/react-native-skia';
import { createContext } from 'react';

// Artwork that does not move (the islands, roads and shores) costs most of each frame. While the camera
// rests, each such run of layers is kept as a snapshot at the screen's exact pixels, so it looks identical
// and every frame only has to paste it. As soon as the camera moves the layers are drawn as they always were.
export type GardenCamera = { x: number; y: number; zoom: number };
export type StaticRun<Picture> = {
  camera(): GardenCamera;
  picture(): Picture | null;
  // The camera the current snapshot shows, or null.
  snapshotCamera(): GardenCamera | null;
  capture(picture: Picture, camera: GardenCamera): void;
  invalidate(): boolean;
};
type Tracked = { still: GardenCamera; since: number };
export const SETTLE_MS = 250;
// A frame being recorded may still name the old picture or image: let the next one replace it first.
export const afterNextFrames = (action: () => void) => { requestAnimationFrame(() => requestAnimationFrame(action)); };
export function sameCamera(a: GardenCamera | null, b: GardenCamera | null) {
  'worklet';
  return !!a && !!b && a.x === b.x && a.y === b.y && a.zoom === b.zoom;
}

// How far a snapshot reaches past each edge of the screen, in whole points, so a drag only slides it along.
export type SnapshotReach = { left: number; right: number; top: number; bottom: number };
// A snapshot may be this many screens of pixels. The camera cannot leave the Garden, so no pixel is spent
// past the place it stops: on a phone at its widest view the whole reachable Garden fits, and no drag
// there ever draws these layers again. Zoomed in, the same budget is shared out around the screen.
export const SNAPSHOT_SCREENS = 2.5;
// `camera` is the scene's own transform (its zoom is the full scale), `bounds` the Garden in world units.
// `going`: which way a drag is moving the camera; most of the reach then goes to the edge it is heading for.
const AHEAD = 0.85;
export function planSnapshotReach(camera: GardenCamera, width: number, height: number,
  bounds: { x: number; y: number; width: number; height: number }, screens: number, going?: { x: number; y: number } | null): SnapshotReach {
  'worklet';
  // One point more than the camera can travel, so rounding never leaves the last point uncovered.
  const want = (travel: number) => Math.ceil(Math.max(0, travel)) + 1;
  const left = want(-bounds.x * camera.zoom - camera.x), right = want(camera.x - (width - (bounds.x + bounds.width) * camera.zoom));
  const top = want(-bounds.y * camera.zoom - camera.y), bottom = want(camera.y - (height - (bounds.y + bounds.height) * camera.zoom));
  const area = screens * width * height;
  let extraX = left + right, extraY = top + bottom;
  if ((width + extraX) * (height + extraY) > area) {
    extraY = Math.min(extraY, Math.floor(height * (Math.sqrt(screens) - 1)));
    extraX = Math.max(0, Math.min(extraX, Math.floor(area / (height + extraY) - width)));
    extraY = Math.max(0, Math.min(top + bottom, Math.floor(area / (width + extraX) - height)));
  }
  // Each side takes its half, and what one side cannot use goes to the other.
  const share = (first: number, second: number, extra: number, way: number) => {
    const part = way > 0 ? AHEAD : way < 0 ? 1 - AHEAD : 0.5;
    const other = Math.min(second, extra - Math.min(first, Math.floor(extra * part)));
    return { first: Math.min(first, extra - other), second: other };
  };
  const x = share(left, right, extraX, going?.x ?? 0), y = share(top, bottom, extraY, going?.y ?? 0);
  return { left: x.first, right: x.second, top: y.first, bottom: y.second };
}
// What is left of a snapshot's reach once the camera has slid to `camera`; null when it no longer covers the screen.
export function snapshotReachAt(taken: GardenCamera, reach: SnapshotReach, camera: GardenCamera): SnapshotReach | null {
  'worklet';
  if (taken.zoom !== camera.zoom) return null;
  const dx = camera.x - taken.x, dy = camera.y - taken.y;
  const left = reach.left - dx, right = reach.right + dx, top = reach.top - dy, bottom = reach.bottom + dy;
  // Half a point to spare: the slide lands on whole device pixels.
  return left >= .5 && right >= .5 && top >= .5 && bottom >= .5 ? { left, right, top, bottom } : null;
}
// While fingers pinch, a snapshot taken at a nearby zoom can stand in, scaled: `scale`, or null when it does not fill the
// screen or would be enlarged too far. The sharp one is taken as soon as the camera rests.
const MOST_ENLARGED = 1.35, MOST_REDUCED = 0.6;
export function snapshotStandsIn(taken: GardenCamera, reach: SnapshotReach, camera: GardenCamera, width: number, height: number) {
  'worklet';
  const scale = camera.zoom / taken.zoom;
  if (!(scale >= MOST_REDUCED && scale <= MOST_ENLARGED)) return null;
  const x = camera.x - taken.x * scale, y = camera.y - taken.y * scale;
  return x - reach.left * scale <= 0 && x + (width + reach.right) * scale >= width
    && y - reach.top * scale <= 0 && y + (height + reach.bottom) * scale >= height ? { x, y, scale } : null;
}
// True when a new snapshot here would reach no further than the one held, so taking it would be wasted work.
export function snapshotStillBest(left: SnapshotReach | null, plan: SnapshotReach) {
  'worklet';
  return !!left && left.left >= plan.left - 1 && left.right >= plan.right - 1 && left.top >= plan.top - 1 && left.bottom >= plan.bottom - 1;
}

// While the camera moves: true when the snapshot held will soon stop filling the screen, or is already well away from its own
// zoom, so the next one is worth taking now. Waiting until it ran out drew every layer anew in each frame of a long pinch:
// 32 ms of graphics time a frame on an iPad Pro (M2), 34 frames a second, against 5 ms with a snapshot.
const SOON_ENLARGED = 1.2, SOON_REDUCED = 0.75, SOON_OUT = 0.1;
export function snapshotRunsOut(taken: GardenCamera, reach: SnapshotReach, camera: GardenCamera, width: number, height: number,
  bounds: { x: number; y: number; width: number; height: number }, going?: { x: number; y: number } | null) {
  'worklet';
  const scale = camera.zoom / taken.zoom;
  if (scale > SOON_ENLARGED || scale < SOON_REDUCED) return true;
  const x = camera.x - taken.x * scale, y = camera.y - taken.y * scale;
  // What the snapshot still covers past each edge, against how far the camera can still go there. A drag needs only the edge
  // it is heading for.
  const short = (left: number, travel: number, side: number, way: number) => way >= 0 && left < Math.min(travel, side * SOON_OUT) - 1;
  const goingX = going?.x ?? 0, goingY = going?.y ?? 0;
  return short(reach.left * scale - x, -bounds.x * camera.zoom - camera.x, width, goingX)
    || short(x + (width + reach.right) * scale - width, camera.x - (width - (bounds.x + bounds.width) * camera.zoom), width, -goingX)
    || short(reach.top * scale - y, -bounds.y * camera.zoom - camera.y, height, goingY)
    || short(y + (height + reach.bottom) * scale - height, camera.y - (height - (bounds.y + bounds.height) * camera.zoom), height, -goingY);
}

export function createStaticRunHost<Picture>() {
  const runs = new Map<StaticRun<Picture>, Tracked | null>();
  return {
    add(run: StaticRun<Picture>) { runs.set(run, null); return () => { runs.delete(run); }; },
    // Snapshots belong to one GPU surface. True when one was showing, so its frame must be recorded anew.
    invalidateAll() { let any = false; for (const run of runs.keys()) any = run.invalidate() || any; return any; },
    // At most one snapshot per frame, and only once the camera has rested, so taking them never adds up.
    step(now: number) {
      for (const [run, tracked] of runs) {
        const camera = run.camera();
        if (!tracked || !sameCamera(tracked.still, camera)) { runs.set(run, { still: camera, since: now }); continue; }
        if (sameCamera(run.snapshotCamera(), camera) || now - tracked.since < SETTLE_MS) continue;
        const picture = run.picture();
        if (picture) { run.capture(picture, camera); return; }
      }
    },
  };
}
export type MakeOffscreen = (width: number, height: number) => SkSurface | null;
export type GardenPixels = { x: number; y: number; width: number; height: number; maxSide: number };
// A snapshot's edge must fall on a whole device pixel, whatever the browser's pixel ratio, and inside one texture.
export function reachOnPixels(reach: SnapshotReach, pixels: GardenPixels): SnapshotReach {
  const fit = (first: number, second: number, scale: number, side: number) => {
    const room = Math.max(0, pixels.maxSide - side), share = Math.min(1, room / Math.max(1, (first + second) * scale));
    return [Math.floor(first * scale * share) / scale, Math.floor(second * scale * share) / scale];
  };
  const [left, right] = fit(reach.left, reach.right, pixels.x, pixels.width), [top, bottom] = fit(reach.top, reach.bottom, pixels.y, pixels.height);
  return { left, right, top, bottom };
}
export const StaticRunContext = createContext<{
  host: ReturnType<typeof createStaticRunHost<SkPicture>>;
  snapshot(picture: SkPicture, camera: GardenCamera, reach: SnapshotReach): { image: SkImage; width: number; height: number } | null;
  // Device pixels per CSS pixel, the canvas and the largest texture side (gardenWebRenderer.ts); null before the first frame.
  pixels(): GardenPixels | null;
  // Runs `draw` with the renderer's hidden surfaces: now, or as soon as the Garden can paint. Returns the way to call it off.
  whenPaintable(draw: (offscreen: MakeOffscreen) => void): () => void;
  register(id: number, onPicture: (picture: SkPicture) => void): () => void;
} | null>(null);
