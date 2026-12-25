import type { CanvasKit, GrDirectContext, Surface } from 'canvaskit-wasm';
import { JsiSkImage } from '@shopify/react-native-skia/lib/module/skia/web/JsiSkImage';
import { JsiSkSurface } from '@shopify/react-native-skia/lib/module/skia/web/JsiSkSurface';
import type { SkImage, SkRect, SkPicture, SkSurface } from '@shopify/react-native-skia';
import type { SnapshotReach } from './gardenStaticRuns';
import { backingSize, type GardenQuality, type QualitySignals } from './gardenRenderQuality';
import { GARDEN_WEB_TEXTURE_CACHE_BYTES } from './webCanvasCache';

export type WarmView = { scale: number; x: number; y: number };
// What a first pinch and drag show: nearer and nearer, in the middle and towards each corner, and once from further away.
export const WARM_VIEWS: readonly WarmView[] = [{ scale: 1, x: .5, y: .5 }, { scale: .8, x: .5, y: .5 },
  ...[1.5, 2.2, 3].flatMap(scale => [[.5, .5], [0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => ({ scale, x, y })))];
// Garden-only replacement for Skia 2.6.2's import-time DPR renderer.
// Images/pictures stay in the existing Skia reconciler and ownership cleanup.
// One GPU context for the canvas's whole life: a new one per size threw away every texture and compiled shader, so a
// Garden that changed size or came back from another page stood still for up to a second while they were made again.
export class GardenWebRenderer {
  private surface: Surface | null = null;
  private context: GrDirectContext | null = null;
  private handle = 0;
  private maxSide = 4096;
  private disposed = false;
  private scaleX = 1;
  private scaleY = 1;
  onSurfaceChanged?: () => void;
  constructor(private kit: CanvasKit, readonly canvas: HTMLCanvasElement) {}
  resize(tier: GardenQuality, signals: QualitySignals) {
    if (this.disposed || !signals.width || !signals.height) return false;
    const size = backingSize(tier, signals);
    if (this.surface && this.canvas.width === size.width && this.canvas.height === size.height) return false;
    this.surface?.delete();
    this.surface = null;
    this.canvas.width = size.width;
    this.canvas.height = size.height;
    this.scaleX = size.width / signals.width;
    this.scaleY = size.height / signals.height;
    this.surface = this.makeSurface(size.width, size.height);
    this.onSurfaceChanged?.();
    const context = this.canvas.getContext('webgl2');
    if (context) {
      context.drawingBufferColorSpace = 'display-p3';
      this.maxSide = context.getParameter(context.MAX_TEXTURE_SIZE) || this.maxSide;
    }
    if (!this.surface) throw new Error('Could not create Garden surface');
    return true;
  }
  private makeSurface(width: number, height: number) {
    if (!this.context) {
      this.handle = this.kit.GetWebGLContext(this.canvas);
      this.context = this.handle ? this.kit.MakeWebGLContext(this.handle) : null;
    }
    if (!this.context) return null;
    this.context.setResourceCacheLimitBytes(GARDEN_WEB_TEXTURE_CACHE_BYTES);
    return this.kit.MakeOnScreenGLSurface(this.context, width, height, this.kit.ColorSpace.SRGB);
  }
  // Device pixels in one CSS pixel, and the largest side a texture may have here.
  get pixels() { return { x: this.scaleX, y: this.scaleY, width: this.canvas.width, height: this.canvas.height, maxSide: this.maxSide }; }
  // Paints the scene once on a surface nobody sees, enlarged `scale` times around a point of the screen (0 to 1 each way).
  // Browsers compile a shader when it is first used and the page stands still meanwhile, half a second in all for a first
  // pinch. Games compile theirs behind the loading screen, and so does the Garden (GardenCanvas.web.tsx).
  warm(pictures: readonly SkPicture[], { scale, x, y }: WarmView) {
    if (!this.surface) return;
    const hidden = this.surface.makeSurface(this.surface.imageInfo());
    if (!hidden) return;
    const canvas = hidden.getCanvas();
    canvas.translate(this.canvas.width * x * (1 - scale), this.canvas.height * y * (1 - scale));
    canvas.scale(this.scaleX * scale, this.scaleY * scale);
    for (const picture of pictures) canvas.drawPicture((picture as SkPicture & { ref: Parameters<typeof canvas.drawPicture>[0] }).ref);
    hidden.flush();
    hidden.delete();
  }
  draw(picture: SkPicture) {
    if (!this.surface) return false;
    const canvas = this.surface.getCanvas();
    canvas.clear(this.kit.TRANSPARENT);
    canvas.save();
    try {
      canvas.scale(this.scaleX, this.scaleY);
      // Same recorded picture, sampling and source pixels in every tier.
      canvas.drawPicture((picture as SkPicture & { ref: Parameters<typeof canvas.drawPicture>[0] }).ref);
    } finally { canvas.restore(); }
    this.surface.flush();
    return true;
  }
  // These layers alone, at this camera, on a clear surface that reaches past each edge of the screen. Same GPU
  // context, so it costs no more than drawing them once; valid until the surface is next replaced.
  snapshot(picture: SkPicture, camera: { x: number; y: number; zoom: number }, reach: SnapshotReach) {
    if (!this.surface) return null;
    const pixelWidth = this.canvas.width + Math.round((reach.left + reach.right) * this.scaleX);
    const pixelHeight = this.canvas.height + Math.round((reach.top + reach.bottom) * this.scaleY);
    const offscreen = this.surface.makeSurface({ ...this.surface.imageInfo(), width: pixelWidth, height: pixelHeight });
    if (!offscreen) return null;
    const canvas = offscreen.getCanvas();
    canvas.clear(this.kit.TRANSPARENT);
    canvas.scale(this.scaleX, this.scaleY);
    canvas.translate(camera.x + reach.left, camera.y + reach.top);
    canvas.scale(camera.zoom, camera.zoom);
    canvas.drawPicture((picture as SkPicture & { ref: Parameters<typeof canvas.drawPicture>[0] }).ref);
    offscreen.flush();
    const image = offscreen.makeImageSnapshot();
    offscreen.delete();
    return { image: new JsiSkImage(this.kit, image) as unknown as SkImage, width: pixelWidth / this.scaleX, height: pixelHeight / this.scaleY };
  }
  // A hidden surface of the Garden's own graphics context, for artwork drawn once and then pasted; null until there is one.
  offscreen(width: number, height: number) {
    const surface = this.surface?.makeSurface({ ...this.surface.imageInfo(), width, height });
    return surface ? new JsiSkSurface(this.kit, surface) as unknown as SkSurface : null;
  }
  makeImageSnapshot(rect?: SkRect) {
    if (!this.surface) throw new Error('Garden surface is unavailable');
    const bounds = rect ? [Math.round(rect.x * this.scaleX), Math.round(rect.y * this.scaleY),
      Math.round((rect.x + rect.width) * this.scaleX), Math.round((rect.y + rect.height) * this.scaleY)] : undefined;
    return new JsiSkImage(this.kit, this.surface.makeImageSnapshot(bounds));
  }
  suspend() {
    // Route/background pause frees GPU textures, retaining the canonical picture/images and the compiled shaders.
    if (!this.surface) return;
    this.onSurfaceChanged?.();
    this.surface.delete();
    this.surface = null;
    this.freeTextures();
  }
  freeTextures() { this.context?.setResourceCacheLimitBytes(0); }
  // The page is left: textures go, the canvas shrinks to nothing, and the compiled shaders wait for the next visit.
  // False when the browser took the context away meanwhile; it is of no use then.
  rest() {
    this.suspend();
    this.canvas.remove();
    this.canvas.width = this.canvas.height = 1;
    return !this.disposed && !!this.context && !this.canvas.getContext('webgl2')?.isContextLost();
  }
  get usable() { return !this.disposed && !this.canvas.getContext('webgl2')?.isContextLost(); }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.suspend();
    this.context?.delete();
    this.context = null;
    if (this.handle) (this.kit as CanvasKit & { deleteContext(handle: number): void }).deleteContext(this.handle);
    this.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

// One Garden at a time is on screen, so one renderer is kept between visits: coming back from the bookhouse compiled all
// 84 shaders again. A second Garden open at the same moment makes its own and gives it up when it closes.
let resting: GardenWebRenderer | null = null;
export function openGardenRenderer(kit: CanvasKit, makeCanvas: () => HTMLCanvasElement) {
  const kept = resting;
  resting = null;
  if (kept?.usable) return kept;
  kept?.dispose();
  return new GardenWebRenderer(kit, makeCanvas());
}
export function closeGardenRenderer(renderer: GardenWebRenderer) {
  renderer.onSurfaceChanged = undefined;
  if (resting || !renderer.rest()) { renderer.dispose(); return; }
  resting = renderer;
  // The page's pictures are let go a little after the page is, and their textures only when the context is asked again.
  for (const wait of [250, 1000, 4000]) setTimeout(() => { if (resting === renderer) renderer.freeTextures(); }, wait);
}
