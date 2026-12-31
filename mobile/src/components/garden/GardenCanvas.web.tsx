import { Skia, type CanvasRef, type SkPicture, type SkRect, type SkImage } from '@shopify/react-native-skia';
import { SkiaSGRoot } from '@shopify/react-native-skia/lib/module/sksg/Reconciler';
import { SkiaViewNativeId } from '@shopify/react-native-skia/lib/module/views/SkiaViewNativeId';
import type { CanvasKit } from 'canvaskit-wasm';
import { useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import type { GardenCanvasProps } from './GardenCanvas';
import { afterNextFrames, createStaticRunHost, StaticRunContext, type GardenCamera, type MakeOffscreen, type SnapshotReach } from './gardenStaticRuns';
import { closeGardenRenderer, openGardenRenderer, WARM_VIEWS, type GardenWebRenderer } from './gardenWebRenderer';
import { GardenQualitySelector, frameSample, keepsPicturesWhilePaused, qualityMode, type QualitySignals, restingFrameSkipped } from './gardenRenderQuality';
import { ownGardenWebView } from './webCanvasCache';
import { createFrameGate } from './gardenFrameGate';

type WebApi = {
  registerView(id: string, view: unknown): void;
  setJsiProperty(id: number, name: string, value: SkPicture): void;
  makeImageSnapshot(id: number, rect?: SkRect): SkImage;
  makeImageSnapshotAsync(id: number, rect?: SkRect): Promise<SkImage>;
};
const WARM_AT_MOST_MS = 2500;
const viewApi = () => (globalThis as unknown as { SkiaViewApi: WebApi }).SkiaViewApi;
export default function GardenCanvas({ children, style, ref, active, covered = false, loadStore }: GardenCanvasProps) {
  // eslint-disable-next-line react-hooks/immutability -- Skia's shared view id counter; taken once per canvas, as Skia's own Canvas does
  const nativeId = useMemo(() => SkiaViewNativeId.current++, []);
  // The pinned package publishes two declaration paths for the same Skia binding.
  const root = useMemo(() => new SkiaSGRoot(Skia as unknown as ConstructorParameters<typeof SkiaSGRoot>[0], nativeId), [nativeId]);
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  // eslint-disable-next-line react-hooks/refs -- Garden canvas: the frame loop reads the latest active flag without re-rendering the canvas owner
  activeRef.current = active;
  const coveredRef = useRef(covered);
  // eslint-disable-next-line react-hooks/refs -- Garden canvas: as above
  coveredRef.current = covered;
  const redrawRef = useRef(() => {});
  const [runs] = useState(() => {
    const host = createStaticRunHost<SkPicture>();
    const snapshotter = { current: null as GardenWebRenderer | null };
    const waiting = new Set<(offscreen: MakeOffscreen) => void>();
    const offscreen: MakeOffscreen = (width, height) => snapshotter.current?.offscreen(width, height) ?? null;
    // Called on every painted frame: whoever waited for a graphics context gets it, once.
    const paintable = () => { if (waiting.size) { const all = [...waiting]; waiting.clear(); all.forEach(draw => draw(offscreen)); } };
    return { host, snapshotter, paintable, value: {
      whenPaintable: (draw: (offscreen: MakeOffscreen) => void) => { waiting.add(draw); return () => { waiting.delete(draw); }; },
      host,
      snapshot: (picture: SkPicture, camera: GardenCamera, reach: SnapshotReach) => snapshotter.current?.snapshot(picture, camera, reach) ?? null,
      pixels: () => snapshotter.current?.pixels ?? null,
      register: (id: number, onPicture: (picture: SkPicture) => void) => {
        viewApi().registerView(String(id), { setPicture: onPicture, getSize: () => ({ width: 0, height: 0 }), redraw() {}, makeImageSnapshot() { throw new Error('A static run has no canvas'); } });
        return ownGardenWebView(viewApi(), id, picture => afterNextFrames(() => picture.dispose()));
      },
    } };
  });
  useImperativeHandle(ref, () => ({
    getNativeId: () => nativeId, redraw: () => redrawRef.current(),
    makeImageSnapshot: rect => viewApi().makeImageSnapshot(nativeId, rect),
    makeImageSnapshotAsync: rect => viewApi().makeImageSnapshotAsync(nativeId, rect),
    measure: callback => {
      const canvas = canvasRef.current; if (!canvas) return;
      const bounds = canvas.getBoundingClientRect(), parent = canvas.offsetParent?.getBoundingClientRect();
      callback(bounds.left - (parent?.left ?? 0), bounds.top - (parent?.top ?? 0),
        bounds.width, bounds.height, bounds.left, bounds.top);
    },
    measureInWindow: callback => {
      const bounds = canvasRef.current?.getBoundingClientRect();
      if (bounds) callback(bounds.left, bounds.top, bounds.width, bounds.height);
    },
  }) as CanvasRef, [nativeId]);

  // eslint-disable-next-line react-hooks/immutability -- Garden canvas: the renderer's frame loop owns its local state for the canvas's life
  useLayoutEffect(() => {
    const kit = (globalThis as unknown as { CanvasKit: CanvasKit }).CanvasKit;
    // The canvas is not React's: it outlives this page, with its graphics context and compiled shaders (gardenWebRenderer.ts).
    const renderer = openGardenRenderer(kit, () => {
      const made = document.createElement('canvas');
      Object.assign(made.style, { display: 'block', width: '100%', height: '100%', objectFit: 'cover' });
      return made;
    });
    const canvas = renderer.canvas;
    hostRef.current!.appendChild(canvas);
    canvasRef.current = canvas;
    let awaitingPicture = false;
    // eslint-disable-next-line react-hooks/immutability -- Garden canvas: hands the live renderer to static-run snapshots (a holder made once in useState)
    runs.snapshotter.current = renderer;
    // Snapshots die with their surface. Wait for the frame recorded without them rather than paint a hole.
    renderer.onSurfaceChanged = () => { if (runs.host.invalidateAll()) awaitingPicture = true; };
    const api = viewApi();
    let picture: SkPicture | null = null, dirty = true, disposed = false, drawQueued = false;
    let request = 0, previous = 0, windowStart = performance.now();
    let frames: number[] = [], draws: number[] = [];
    const pointers = new Set<number>();
    let lastPaint = 0, lastTouch = windowStart, warmed = 0, warmStarted = 0;
    const selector = new GardenQualitySelector(windowStart);
    // Testing override is dev-only and URL-scoped. No production settings or storage.
    const mode = __DEV__ ? qualityMode(new URLSearchParams(window.location.search).get('gardenQuality')) : 'AUTO';
    let tier = mode === 'AUTO' ? selector.tier : mode;
    const signals = (): QualitySignals => ({
      dpr: window.devicePixelRatio, width: canvas.clientWidth, height: canvas.clientHeight,
      cores: navigator.hardwareConcurrency || undefined,
      memoryGB: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    });
    // Skia records a whole new picture each time an animated value changes, 60 times a second, though a Garden
    // left alone paints only 30 of them: half the recordings were thrown away, and recording is the main script
    // cost at rest. Our patch to Skia's web container asks this gate first (patches/@shopify+react-native-skia),
    // as the native one does; a held frame is recorded on the next animation frame, with the newest values.
    const gate = createFrameGate(nativeId, () => performance.now(), run => { requestAnimationFrame(run); }, false);
    const gates = globalThis as unknown as { __skiaWebFrameGate?: typeof gate };
    gates.__skiaWebFrameGate = gate;
    let gated = false;
    const redraw = () => { dirty = true; };
    // Explicit input redraws sample the current shared values immediately.
    // The animation mapper continues to record at its existing RAF cadence.
    redrawRef.current = () => {
      if (!disposed && picture && activeRef.current) {
        api.setJsiProperty(nativeId, 'picture', root.getPicture() as unknown as SkPicture);
      }
    };
    const drawLatest = () => {
      if (disposed || !dirty || !picture || awaitingPicture || !activeRef.current || document.visibilityState !== 'visible') return;
      const start = performance.now();
      // The next animation frame picks up what is skipped here. A picture the gate let through was already
      // spaced by it, so it is painted now (a second check a few ms later could hold it back a whole frame).
      if (!gated && restingFrameSkipped(start, lastTouch, lastPaint, pointers.size > 0)) return;
      gated = false;
      const painted = renderer.draw(picture);
      if (!painted) return;
      runs.paintable();
      dirty = false;
      lastPaint = start;
      if (!pointers.size) draws.push(performance.now() - start);
    };
    api.registerView(String(nativeId), { setPicture(value: SkPicture) { picture = value; awaitingPicture = false; redraw(); gated = gates.__skiaWebFrameGate === gate;
      // Skia's web animation mapper already runs on RAF. Paint its newest
      // recording in this turn instead of displaying it one RAF later. Coalesce
      // synchronous commits without dropping animation frames or changing cadence.
      if (!drawQueued) {
        drawQueued = true;
        queueMicrotask(() => { drawQueued = false; drawLatest(); });
      }
    },
      getSize: () => ({ width: canvas.clientWidth, height: canvas.clientHeight }), redraw,
      makeImageSnapshot: (rect?: SkRect) => { if (picture) renderer.draw(picture); return renderer.makeImageSnapshot(rect); } });
    const releaseView = ownGardenWebView(api, nativeId);
    // A window or fold can change size while a panel covers the Garden and it is paused. Its last frame was then
    // stretched to the new shape until the panel closed, so a paused Garden repaints for a moment after a resize:
    // long enough for the scene to lay itself out again and record the new picture.
    let repaintUntil = 0;
    const resize = () => {
      if (disposed || pointers.size) return;
      if (!activeRef.current) { repaintUntil = performance.now() + 600; dirty = true; return; }
      if (document.visibilityState === 'visible') { renderer.resize(tier, signals()); redraw(); }
    };
    const repaintPaused = () => {
      if (!dirty || !picture || awaitingPicture) return;
      renderer.resize(tier, signals());
      if (!awaitingPicture && renderer.draw(picture)) dirty = false;
    };
    const pointerDown = (event: PointerEvent) => { lastTouch = performance.now(); gate.touch(true); pointers.add(event.pointerId); selector.resetSamples(); frames = []; draws = []; previous = 0; };
    const pointerUp = (event: PointerEvent) => { lastTouch = performance.now(); pointers.delete(event.pointerId); gate.touch(pointers.size > 0); if (!pointers.size) resize(); };
    const resetTiming = () => { frames = []; draws = []; previous = 0; windowStart = performance.now(); selector.resetSamples(); pointers.clear(); };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener('pointerdown', pointerDown, true);
    window.addEventListener('pointerup', pointerUp, true);
    window.addEventListener('pointercancel', pointerUp, true);
    window.addEventListener('blur', resetTiming);
    document.addEventListener('visibilitychange', resetTiming);
    // Behind the loading screen, once everything it waits for is in: true when done.
    const warmStep = () => {
      const { water, landsLoaded, landsTotal } = loadStore!.getState();
      if (water === 'loading' || landsLoaded < landsTotal || !picture) return false;
      warmStarted ||= performance.now();
      // One view a frame, so the bird on the loading screen keeps flying; a slow phone opens the Garden all the same.
      const view = WARM_VIEWS[warmed++];
      if (view) renderer.warm([picture], view);
      return warmed >= WARM_VIEWS.length || performance.now() - warmStarted > WARM_AT_MOST_MS;
    };
    let lookedAround = 0, keeping = false;
    const keepsPictures = (now: number) => {
      if (!coveredRef.current || now - lookedAround < 250) return coveredRef.current && keeping;
      lookedAround = now;
      const others = [...document.querySelectorAll('canvas')].filter(other => other !== canvas).map(other => other.clientWidth * other.clientHeight);
      return keeping = keepsPicturesWhilePaused(true, canvas.clientWidth * canvas.clientHeight, others);
    };
    const tick = (now: number) => {
      if (disposed) return;
      if (activeRef.current && document.visibilityState === 'visible') {
        // Re-read live DPR even if CSS dimensions did not change (display/browser zoom).
        if (!pointers.size && renderer.resize(tier, signals())) dirty = true;
        if (previous && !pointers.size) frames.push(now - previous);
        previous = now;
        drawLatest();
        if (!pointers.size) runs.host.step(now);
        const loading = !!loadStore && !loadStore.getState().warmed;
        if (loading && warmStep()) loadStore.publishWarmed();
        // How fast this device is cannot be told while it decodes pictures and compiles shaders: judged then, every phone
        // seemed slow and lost its full resolution a second after the Garden opened.
        if (loading) { frames = []; draws = []; windowStart = now; selector.resetSamples(); }
        if (now - windowStart >= 2500) {
          const sample = frameSample(frames, draws);
          if (mode === 'AUTO' && draws.length >= 10) {
            tier = selector.observe(sample, signals(), now, pointers.size > 0);
            if (!pointers.size && renderer.resize(tier, signals())) dirty = true;
          }
          if (__DEV__) canvas.dataset.gardenQuality = JSON.stringify({ mode, tier, dpr: signals().dpr,
            css: [canvas.clientWidth, canvas.clientHeight], backing: [canvas.width, canvas.height],
            ...sample, heapMiB: (kit as CanvasKit & { HEAPU8: Uint8Array }).HEAPU8.byteLength / 1048576 });
          frames = []; draws = []; windowStart = now;
        }
      } else if (now < repaintUntil && document.visibilityState === 'visible') { repaintPaused(); resetTiming(); }
      else { if (!keepsPictures(now)) renderer.suspend(); resetTiming(); }
      request = requestAnimationFrame(tick);
    };
    resize(); request = requestAnimationFrame(tick);
    return () => {
      // Retain the proven root/view ordering: gate late pictures, then root releases images.
      void root.unmount(); releaseView(); disposed = true;
      if (gates.__skiaWebFrameGate === gate) gates.__skiaWebFrameGate = undefined;
      runs.snapshotter.current = null;
      picture = null; redrawRef.current = () => {};
      cancelAnimationFrame(request); observer.disconnect(); canvasRef.current = null; closeGardenRenderer(renderer);
      window.removeEventListener('pointerdown', pointerDown, true);
      window.removeEventListener('pointerup', pointerUp, true);
      window.removeEventListener('pointercancel', pointerUp, true);
      window.removeEventListener('blur', resetTiming);
      document.removeEventListener('visibilitychange', resetTiming);
    };
  }, [loadStore, nativeId, root, runs]);
  useLayoutEffect(() => { void root.render(<StaticRunContext.Provider value={runs.value}>{children}</StaticRunContext.Provider>); }, [root, runs, children]);
  return <View style={style}><div ref={hostRef} style={{ width: '100%', height: '100%' }} /></View>;
}
