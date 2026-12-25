import { loadData, Skia, type SkImage } from '@shopify/react-native-skia';
import { Platform } from '@shopify/react-native-skia/lib/module/Platform';
import { JsiSkImage } from '@shopify/react-native-skia/lib/module/skia/web/JsiSkImage';
import type { CanvasKit, Image as KitImage } from 'canvaskit-wasm';
import { useEffect, useState } from 'react';
import { downloadSteadily } from './steadyDownload';

// Large artwork that is only ever painted, never read. Skia decodes a picture inside its own memory, on the thread that
// paints, and keeps those pixels beside the graphics card's copy: 550 MB of a phone browser's memory, and the page stood
// still for each one. The browser decodes it here on a thread of its own instead and may forget the pixels once they are
// on the card, as Flutter does with its pictures on the web. Same file, same pixels. Not for a picture that is read
// back (readPixels) or painted on a surface without graphics (Skia.Surface.Make): those need useImage.
type Handle = Pick<KitImage, 'delete' | 'isDeleted'>;
const forgotten = typeof FinalizationRegistry === 'undefined' ? null
  : new FinalizationRegistry<Handle>(handle => { if (!handle.isDeleted()) handle.delete(); });

async function load(source: number): Promise<SkImage> {
  const kit = (globalThis as unknown as { CanvasKit: CanvasKit }).CanvasKit;
  // Downloaded first, so a dropped connection is tried again; an <img> gives up and cannot say why.
  const file = URL.createObjectURL(new Blob([await downloadSteadily(Platform.resolveAsset(source))]));
  const element = new window.Image();
  element.decoding = 'async';
  element.src = file;
  try { await element.decode(); } finally { URL.revokeObjectURL(file); }
  const info = { width: element.naturalWidth, height: element.naturalHeight, colorType: kit.ColorType.RGBA_8888,
    // Colours are multiplied by their transparency on the way to the card, as Skia's own decoder does, so edges stay clean.
    alphaType: kit.AlphaType.Premul, colorSpace: kit.ColorSpace.SRGB };
  const handle = kit.MakeLazyImageFromTextureSource(element, info);
  const image = new JsiSkImage(kit, handle);
  forgotten?.register(image, handle);
  return image as unknown as SkImage;
}

// A browser that will not decode it this way still gets the picture, the old way.
const loadAnyway = (source: number) => load(source).catch(() => loadData(source, data => Skia.Image.MakeImageFromEncoded(data)))
  .then(image => { if (!image) throw new Error('Could not load data'); return image; });

export function useGardenArt(source: number | null, onError?: (error: Error) => void): SkImage | null {
  const [image, setImage] = useState<SkImage | null>(null);
  useEffect(() => {
    let live = true;
    // Like useImage: the last picture stays until the next one is ready.
    if (source !== null) loadAnyway(source).then(next => { if (live) setImage(next); }, error => { if (live) onError?.(error instanceof Error ? error : new Error(String(error))); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as useImage: only another picture loads again
  }, [source]);
  return image;
}

// A big sheet shown for a moment (a pet eating or being patted). An <img> hands its pixels to the card in one go, 80-180 ms
// for 3700 x 2400; an ImageBitmap already has them decoded and multiplied, and takes a third of that. It holds its pixels
// until closed, so the sheet is let go, closed, as soon as nobody asks for it.
async function loadClip(source: number): Promise<{ image: SkImage; close?: () => void }> {
  try {
    const kit = (globalThis as unknown as { CanvasKit: CanvasKit }).CanvasKit;
    const bitmap = await createImageBitmap(new Blob([await downloadSteadily(Platform.resolveAsset(source))]), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
    const handle = kit.MakeLazyImageFromTextureSource(bitmap, { width: bitmap.width, height: bitmap.height, colorType: kit.ColorType.RGBA_8888,
      alphaType: kit.AlphaType.Premul, colorSpace: kit.ColorSpace.SRGB }, true);
    const image = new JsiSkImage(kit, handle);
    forgotten?.register(image, handle);
    return { image: image as unknown as SkImage, close: () => bitmap.close() };
  } catch {
    return { image: await loadAnyway(source) };
  }
}

// Long enough for the last frame that names the sheet to be painted.
const LAST_FRAME_MS = 1000;
export function useClipArt(source: number | null): SkImage | null {
  const [image, setImage] = useState<SkImage | null>(null);
  useEffect(() => {
    if (source === null) return;
    let live = true, close: (() => void) | undefined;
    loadClip(source).then(next => { if (live) { close = next.close; setImage(next.image); } else next.close?.(); }, () => {});
    return () => { live = false; setImage(null); if (close) setTimeout(close, LAST_FRAME_MS); };
  }, [source]);
  return image;
}
