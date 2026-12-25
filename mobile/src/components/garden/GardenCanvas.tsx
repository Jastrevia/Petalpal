import { Canvas, useCanvasRef, type CanvasProps } from '@shopify/react-native-skia';
import { useEffect, useImperativeHandle, useLayoutEffect } from 'react';
import { Platform, View } from 'react-native';
import { runOnUISync } from 'react-native-worklets';
import { closeGardenCanvas, collectGardenMemory, installFrameGate, keepGardenMemoryLevel, noteGardenTouch, removeFrameGate } from './gardenNativeFrames';
import type { GardenLoadStore } from './loading/gardenReadiness';
import { configureGardenRootRelease, ownGardenCanvas } from './rendering/gardenImageRelease';
import { configureGardenRootValues } from './rendering/gardenCanvasValues';
// The phone apps' Canvas is built from the package's `src`, so its root is that file's class, not lib/module's. Required, not
// imported: the type checker would otherwise read the package's own source.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- see above
const canvasRoot = () => (require('@shopify/react-native-skia/src/sksg/Reconciler') as { SkiaSGRoot: { prototype: Parameters<typeof configureGardenRootRelease>[0] & Parameters<typeof configureGardenRootValues>[0] } }).SkiaSGRoot.prototype;
// Before the first Canvas mounts: opening the Garden is when most of its pictures are recorded.
if (Platform.OS !== 'web') configureGardenRootValues(canvasRoot(), values => runOnUISync((list: { value: unknown }[]) => {
  'worklet';
  return list.map(shared => shared.value);
}, values));
// Native remains on the upstream Canvas; Web quality/cache choices do not apply.
export type GardenCanvasProps = Pick<CanvasProps, 'children' | 'style' | 'ref'> & { active: boolean; loadStore?: GardenLoadStore };
export default function GardenCanvas({ active: _active, loadStore, ref, style, ...props }: GardenCanvasProps) {
  const canvas = useCanvasRef();
  useImperativeHandle(ref, () => canvas.current!, [canvas]);
  useEffect(() => {
    const id = canvas.current?.getNativeId();
    if (id === undefined) return;
    installFrameGate(id);
    if (Platform.OS === 'android') { configureGardenRootRelease(canvasRoot(), collectGardenMemory); ownGardenCanvas(id); }
    return removeFrameGate;
  }, [canvas]);
  // A layout effect: its cleanup runs before the native view is removed, a plain effect's after.
  useLayoutEffect(() => {
    const id = canvas.current?.getNativeId();
    if (id === undefined || Platform.OS !== 'android') return;
    return () => closeGardenCanvas(id);
  }, [canvas]);
  useEffect(keepGardenMemoryLevel, []);
  useEffect(() => { loadStore?.publishWarmed(); }, [loadStore]);
  return <View style={style} onTouchStart={() => noteGardenTouch(true)} onTouchEnd={() => noteGardenTouch(false)} onTouchCancel={() => noteGardenTouch(false)}>
    <Canvas {...props} ref={canvas} style={{ flex: 1 }} />
  </View>;
}
