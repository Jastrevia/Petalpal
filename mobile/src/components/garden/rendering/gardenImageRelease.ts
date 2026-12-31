import type { SkImage } from '@shopify/react-native-skia';

// The phone apps: when a Garden closes (a guest signs in, a friend's Garden is left), the pictures it drew are let go at once,
// as webNativeHandles.ts does for the web. Left to Hermes and to Skia's texture cache, each Garden opened added about
// 450 MB of graphics memory, and past 3 GB a Kirin 990 could no longer walk the Fairy smoothly.
type ImageNode = { props?: { image?: unknown }; children?: ImageNode[] };
type Root = { container: { nativeId?: number; root: ImageNode[]; letGo?: (() => void) | null } };

// Pictures with another owner: shared by every Garden (SoftSprite.tsx), or made on the UI thread, which must free them
// itself (uiThreadImages.ts): a texture freed on another thread belongs to nobody there.
const kept = new WeakSet<object>();
export function keepGardenImage(image: SkImage) { kept.add(image as unknown as object); }
export const isKeptGardenImage = (image: object) => kept.has(image);

export function gardenImagesIn(nodes: ImageNode[], found = new Set<SkImage>()) {
  for (const node of nodes) {
    const image = node.props?.image as SkImage | undefined;
    if ((image as { __typename__?: string } | undefined)?.__typename__ === 'Image' && !kept.has(image as unknown as object)) found.add(image!);
    if (node.children) gardenImagesIn(node.children, found);
  }
  return found;
}

// Long enough for the last frames, and whatever the UI thread still computes from these pictures, to be over.
const LAST_FRAMES_MS = 400;
export function releaseGardenImages(images: Set<SkImage>, released: () => void = () => {}) {
  if (images.size) globalThis.setTimeout(() => { for (const image of images) image.dispose(); released(); }, LAST_FRAMES_MS);
}

/** Pictures loaded once and drawn by several static runs (the lands). A run is taken down and made again whenever the scene's
 * colour layer comes or goes (dusk, dawn, rain), and freed what it drew: the lands were gone until the page was loaded again.
 * Whoever loaded them holds them instead, and lets them go here. */
export function holdGardenImages(images: Iterable<SkImage | null>) {
  const held = new Set<SkImage>();
  for (const image of images) if (image) { keepGardenImage(image); held.add(image); }
  return () => releaseGardenImages(held);
}

const gardens = new Set<number>(), configured = new WeakSet<object>();
/** The canvas with this id draws a Garden: its pictures go when it closes. */
export function ownGardenCanvas(id: number) { gardens.add(id); }
export function configureGardenRootRelease(prototype: { unmount(this: Root): Promise<unknown> }, released: () => void = () => {}) {
  if (configured.has(prototype)) return;
  configured.add(prototype);
  const unmount = prototype.unmount;
  prototype.unmount = function () {
    const id = this.container.nativeId;
    if (id === undefined || !gardens.delete(id)) return unmount.call(this);
    // Read now: unmounting empties the tree.
    const images = gardenImagesIn(this.container.root);
    return unmount.call(this).then(result => {
      releaseGardenImages(images, released);
      // The canvas's own last frame and drawing list still name the land snapshots and the water made ahead, whose textures
      // stay until nobody does: about 200 MB for every Garden closed on a Kirin 990. Our patch to Skia's container empties
      // both on the thread that paints.
      globalThis.setTimeout(() => this.container.letGo?.(), LAST_FRAMES_MS);
      return result;
    });
  };
}
