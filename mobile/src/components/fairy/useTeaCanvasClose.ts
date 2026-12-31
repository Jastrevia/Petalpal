import { useEffect, useLayoutEffect } from 'react';
import { Platform } from 'react-native';
import { useCanvasRef } from '@shopify/react-native-skia';
import { closeGardenCanvas } from '../garden/gardenNativeFrames';
import { ownGardenCanvas } from '../garden/rendering/gardenImageRelease';

/**
 * The tea table's pictures are 44 MB once opened. A closed canvas on Android keeps its last picture, and every texture in it,
 * until Java happens to collect the view, and Skia's cache keeps them on an iPhone, so the table is closed the way the Garden is
 * (GardenCanvas.tsx, which has set this up before the table can open).
 */
export function useTeaCanvasClose() {
  const canvas = useCanvasRef();
  useEffect(() => {
    const id = canvas.current?.getNativeId();
    if (Platform.OS !== 'web' && id !== undefined) ownGardenCanvas(id);
  }, [canvas]);
  // A layout effect: its cleanup runs before the native view is removed, a plain effect's after.
  useLayoutEffect(() => {
    const id = canvas.current?.getNativeId();
    if (id === undefined || Platform.OS === 'web') return;
    return () => closeGardenCanvas(id);
  }, [canvas]);
  return canvas;
}
