import { FilterMode, Group, MipmapMode, Picture, Skia, type SkImage, type SkPicture, type Transforms3d } from '@shopify/react-native-skia';
import { SkiaSGRoot } from '@shopify/react-native-skia/lib/module/sksg/Reconciler';
import { SkiaViewNativeId } from '@shopify/react-native-skia/lib/module/views/SkiaViewNativeId';
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useDerivedValue, useSharedValue, type DerivedValue } from 'react-native-reanimated';
import { LandImages } from './LandLayer';
import { afterNextFrames, planSnapshotReach, reachOnPixels, sameCamera, SNAPSHOT_SCREENS, snapshotReachAt, snapshotStandsIn, snapshotStillBest, StaticRunContext, type GardenCamera, type SnapshotReach } from './gardenStaticRuns';
import { GARDEN_WORLD_BOUNDS } from './rendering/gardenWorldBounds';

// `smooth` is the same picture for the moments it is shown scaled, under a pinch.
type Snapshot = { picture: SkPicture; smooth: SkPicture; image: SkImage; camera: GardenCamera; reach: SnapshotReach };

const makeEmpty = () => { const recorder = Skia.PictureRecorder(); recorder.beginRecording(); const picture = recorder.finishRecordingAsPicture(); recorder.dispose(); return picture; };
const cameraOf = (transform: Transforms3d): GardenCamera => {
  const parts = transform as unknown as [{ translateX: number }, { translateY: number }, { scale: number }];
  return { x: parts[0].translateX, y: parts[1].translateY, zoom: parts[2].scale };
};

// Its layers live in their own Skia root, so their recording can be drawn with or without the rest of the Garden.
// Must sit outside the camera groups: it applies the camera itself, and none at all to a snapshot.
export default function GardenStaticRun({ cameraTransform, width, height, children }: { cameraTransform: DerivedValue<Transforms3d>; width: number; height: number; order: number; children: ReactNode }) {
  // Not for the React Compiler (1.0.0): with Metro it turned the id below into `undefined` for every run, and it made `run` depend
  // on the snapshot's value, which registered the run again and freed the picture it still held. The web Garden had no islands.
  'use no memo';
  const context = useContext(StaticRunContext), landImages = useContext(LandImages);
  const [{ nativeId, root, empty }] = useState(() => {
    const id = SkiaViewNativeId.current++;
    return { nativeId: id, root: new SkiaSGRoot(Skia as unknown as ConstructorParameters<typeof SkiaSGRoot>[0], id), empty: makeEmpty() };
  });
  const world = useSharedValue<SkPicture | null>(null), snapshot = useSharedValue<Snapshot | null>(null);
  const showing = useDerivedValue(() => {
    const held = snapshot.value;
    if (!held) return null;
    const camera = cameraOf(cameraTransform.value);
    return snapshotReachAt(held.camera, held.reach, camera) || snapshotStandsIn(held.camera, held.reach, camera, width, height) ? held : null;
  });
  // As in the phone apps (GardenStaticRun.tsx): a drag slides the snapshot by whole device pixels, a pinch scales it, and
  // these layers are drawn anew only once the camera rests somewhere it does not reach.
  const transform = useDerivedValue<Transforms3d>(() => {
    const held = showing.value, camera = cameraOf(cameraTransform.value);
    if (!held) return cameraTransform.value;
    if (camera.zoom !== held.camera.zoom) {
      const scale = camera.zoom / held.camera.zoom;
      return [{ translateX: camera.x - held.camera.x * scale }, { translateY: camera.y - held.camera.y * scale }, { scale }];
    }
    const pixels = context?.pixels() ?? { x: 1, y: 1 };
    return [{ translateX: Math.round((camera.x - held.camera.x) * pixels.x) / pixels.x }, { translateY: Math.round((camera.y - held.camera.y) * pixels.y) / pixels.y }];
  });
  const picture = useDerivedValue<SkPicture>(() => {
    const held = showing.value;
    if (!held) return world.value ?? empty;
    return cameraOf(cameraTransform.value).zoom === held.camera.zoom ? held.picture : held.smooth;
  });

  // Read through a holder: `run` must stay the same object for the layers' whole life (see above).
  const size = useRef({ width, height });
  useLayoutEffect(() => { size.current = { width, height }; }, [width, height]);

  const run = useMemo(() => {
    const drop = (held: Snapshot | null) => { if (held) afterNextFrames(() => { held.picture.dispose(); held.smooth.dispose(); held.image.dispose(); }); };
    const invalidate = () => { const held = snapshot.value; snapshot.set(null); drop(held); return !!held; };
    const planned = (camera: GardenCamera) => {
      const plan = planSnapshotReach(camera, size.current.width, size.current.height, GARDEN_WORLD_BOUNDS, SNAPSHOT_SCREENS), pixels = context?.pixels();
      return pixels ? reachOnPixels(plan, pixels) : plan;
    };
    // A place the graphics driver had no room to keep: drawn live there, not tried again on every frame.
    const refused: { at: GardenCamera | null } = { at: null };
    return {
      camera: () => cameraOf(cameraTransform.value), picture: () => world.value, invalidate,
      snapshotCamera: () => {
        const held = snapshot.value, camera = cameraOf(cameraTransform.value);
        if (sameCamera(refused.at, camera)) return camera;
        if (!held) return null;
        // After a drag that stayed on it, a new one would usually reach no further: then this one still serves.
        return snapshotStillBest(snapshotReachAt(held.camera, held.reach, camera), planned(camera)) ? camera : held.camera;
      },
      setWorld(next: SkPicture) { world.set(next); invalidate(); },
      capture(from: SkPicture, camera: GardenCamera) {
        const reach = planned(camera), made = context?.snapshot(from, camera, reach);
        refused.at = made ? null : camera;
        if (!made) return;
        // One device pixel to one device pixel: the renderer's scale takes this CSS rectangle exactly onto the canvas.
        const paste = (filter: FilterMode) => {
          const recorder = Skia.PictureRecorder();
          recorder.beginRecording().drawImageRectOptions(made.image, Skia.XYWHRect(0, 0, made.image.width(), made.image.height()), Skia.XYWHRect(-reach.left, -reach.top, made.width, made.height), filter, MipmapMode.None);
          const picture = recorder.finishRecordingAsPicture();
          recorder.dispose();
          return picture;
        };
        const held = snapshot.value;
        snapshot.set({ picture: paste(FilterMode.Nearest), smooth: paste(FilterMode.Linear), image: made.image, camera, reach });
        drop(held);
      },
    };
  }, [cameraTransform, context, snapshot, world]);
  useEffect(() => context?.register(nativeId, run.setWorld), [context, nativeId, run]);
  useEffect(() => context?.host.add(run), [context, run]);
  useEffect(() => () => { run.invalidate(); void root.unmount(); }, [root, run]);
  useEffect(() => { void root.render(<LandImages.Provider value={landImages}>{children}</LandImages.Provider>); }, [root, landImages, children]);
  return <Group transform={transform}><Picture picture={picture} /></Group>;
}
