// The phone apps: when a canvas's tree changes, Skia records it again on the JS thread and reads every animated value in it
// there. Each value that moved since is fetched from the UI thread on its own, waiting for the frame being drawn: a Garden
// has over a hundred, so on a Kirin 990 one new picture held the JS thread, and with it every tap, for up to four seconds.
// Here they are all fetched in one go, and the recording reads those.
// Even in one go, copying two hundred of them (the fireflies' and petals' lists among them) held the UI thread for 50 to 90 ms,
// a stall each time an animal changed what it was doing. So plain values are fetched for a value's first picture only: later
// pictures are recorded with what the last one had, and Skia's container (our patch, Container.native.ts) brings every value
// up to date on the UI thread before it first paints them.
type Shared = { value: unknown };
type ValueNode = { props?: object; children?: ValueNode[] };
type Container = { root: ValueNode[]; redraw(): void };
type Root = { container: Container };

export function sharedValuesIn(nodes: ValueNode[], found = new Set<Shared>()) {
  for (const node of nodes) {
    if (node.props) for (const value of Object.values(node.props)) {
      if ((value as { _isReanimatedSharedValue?: boolean } | null | undefined)?._isReanimatedSharedValue === true) found.add(value as Shared);
    }
    if (node.children) sharedValuesIn(node.children, found);
  }
  return found;
}

// What may be recorded again as it was: numbers, words, and lists or shapes made of them. Not pictures or images, which may
// have been let go of since.
const PLAIN = new Set([undefined, 'RSXform', 'Point', 'Rect', 'RRect']);
export function isPlain(value: unknown): boolean {
  if (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') return true;
  if (Array.isArray(value)) return value.length > 0 && isPlain(value[0]);
  if (typeof value !== 'object' || value === null) return false;
  const kind = (value as { __typename__?: string }).__typename__;
  return PLAIN.has(kind) && (kind !== undefined || Object.values(value).every(isPlain));
}
const last = new WeakMap<Shared, unknown>();
/** `readAll`, but only for the values no picture has had yet, and those that are not plain. */
export function readUnknown(values: Shared[], readAll: (values: Shared[]) => unknown[]) {
  const ask = values.filter(value => !last.has(value)), told = ask.length ? readAll(ask) : [];
  const fresh = new Map(ask.map((value, i) => [value, told[i]]));
  for (const [value, now] of fresh) if (isPlain(now)) last.set(value, now);
  return values.map(value => (fresh.has(value) ? fresh.get(value) : last.get(value)));
}

/** Runs `draw` with each of `values` answering what `readAll` fetched, then gives them back their own way of reading. */
export function readTogether(values: Set<Shared>, readAll: (values: Shared[]) => unknown[], draw: () => void) {
  const list = [...values], own = list.map(value => Object.getOwnPropertyDescriptor(value, 'value'));
  if (list.length < 2 || own.some(property => !property?.configurable)) { draw(); return; }
  const now = readUnknown(list, readAll);
  try {
    list.forEach((value, i) => Object.defineProperty(value, 'value', { configurable: true, enumerable: true, get: () => now[i], set: own[i]!.set }));
    draw();
  } finally {
    list.forEach((value, i) => Object.defineProperty(value, 'value', own[i]!));
  }
}

const configured = new WeakSet<object>(), wrapped = new WeakSet<Container>();
export function configureGardenRootValues(prototype: { render(this: Root, element: never): Promise<unknown> }, readAll: (values: Shared[]) => unknown[]) {
  if (configured.has(prototype)) return;
  configured.add(prototype);
  const render = prototype.render;
  prototype.render = function (element) {
    const { container } = this;
    if (!wrapped.has(container)) {
      wrapped.add(container);
      const redraw = container.redraw;
      container.redraw = () => readTogether(sharedValuesIn(container.root), readAll, () => redraw.call(container));
    }
    return render.call(this, element);
  };
}
