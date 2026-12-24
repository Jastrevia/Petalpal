// The phone apps: when a canvas's tree changes, Skia records it again on the JS thread and reads every animated value in it
// there. Each value that moved since is fetched from the UI thread on its own, waiting for the frame being drawn: a Garden
// has over a hundred, so on a Kirin 990 one new picture held the JS thread, and with it every tap, for up to four seconds.
// Here they are all fetched in one go, and the recording reads those.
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

/** Runs `draw` with each of `values` answering what `readAll` fetched, then gives them back their own way of reading. */
export function readTogether(values: Set<Shared>, readAll: (values: Shared[]) => unknown[], draw: () => void) {
  const list = [...values], own = list.map(value => Object.getOwnPropertyDescriptor(value, 'value'));
  if (list.length < 2 || own.some(property => !property?.configurable)) { draw(); return; }
  const now = readAll([...list]);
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
