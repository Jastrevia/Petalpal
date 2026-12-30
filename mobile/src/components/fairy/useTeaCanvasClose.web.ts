import { useEffect } from 'react';
import { useCanvasRef } from '@shopify/react-native-skia';
import { ownGardenWebView } from '../garden/webCanvasCache';

/**
 * Closed like the Garden: its frames and its 44 MB of pictures go at once (webNativeHandles.ts). Left to the browser, which sees
 * only small objects and is in no hurry, opening the table nine times took 200 MB, and that memory never shrinks again.
 */
export function useTeaCanvasClose() {
  const canvas = useCanvasRef();
  useEffect(() => {
    const id = canvas.current?.getNativeId();
    if (id === undefined) return;
    const release = ownGardenWebView((globalThis as { SkiaViewApi?: unknown }).SkiaViewApi, id);
    // The canvas's own cleanup comes after this one, and must still find it owned: only then does it free the pictures.
    return () => { setTimeout(release, 0); };
  }, [canvas]);
  return canvas;
}
