import type { Point } from './walkNetwork';

/**
 * What the Garden's ground looks like, worked out beforehand (scripts/bakeGroundField.mjs → gardenGroundField.json):
 * it never changes while the app runs, yet every tap asked the exact masks 200 000 to a million times, which held a
 * phone's JS thread for seconds. The answers here are the exact ones; where a cell is not all one thing, `lawnAt`
 * says so and the caller asks the masks as before.
 */
export type GroundFieldData = { x: number; y: number; lawns: { cell: number; rows: number[][] }; lattice: { step: number; columns: number; rows: number[][];
  /** Ground no walk joins to the largest piece: runs of [first node, length, piece]. */ apart: number[][] } };
/** How far from a lattice node everything is certainly open ground, by its class. */
export const OPEN_RADII = [0, 6, 9, 13, 20, 30, 44, 64] as const;
export const MIXED = 15;
/** The four stored directions; the other four are the same edges seen from the far node. */
export const EDGE_BITS = { east: 2, southEast: 4, south: 8, southWest: 16 } as const;

export class GroundField {
  readonly step: number; readonly columns: number; readonly rowCount: number;
  private lawnColumns = 0; private lawns: Uint8Array | null = null; private nodes: Uint8Array | null = null; private pieces: Map<number, number> | null = null;
  /** `dry`: whether a point is on land at all. */
  constructor(private data: GroundFieldData, private dry: (point: Point) => boolean) { this.step = data.lattice.step; this.columns = data.lattice.columns; this.rowCount = data.lattice.rows.length; }
  // Unpacked once, when first asked: runs of [value, length].
  private static unpack(rows: number[][], columns: number) {
    const all = new Uint8Array(rows.length * columns);
    rows.forEach((row, y) => { let at = y * columns; for (let i = 0; i < row.length; i += 2) { if (row[i]) all.fill(row[i], at, at + row[i + 1]); at += row[i + 1]; } });
    return all;
  }
  private lattice() { return this.nodes ??= GroundField.unpack(this.data.lattice.rows, this.columns); }
  /** The month whose lawn covers this whole cell, 0 for none, MIXED to ask the masks. */
  lawnAt(x: number, y: number) {
    const { cell, rows } = this.data.lawns;
    if (!this.lawns) { let n = 0; for (let i = 1; i < rows[0].length; i += 2) n += rows[0][i]; this.lawnColumns = n; this.lawns = GroundField.unpack(rows, n); }
    const column = Math.floor((x - this.data.x) / cell), row = Math.floor((y - this.data.y) / cell);
    return column < 0 || row < 0 || column >= this.lawnColumns || row >= rows.length ? MIXED : this.lawns[row * this.lawnColumns + column];
  }
  /** Certainly not open ground (false: ask). */
  surelyBlocked(point: Point) { const lawn = this.lawnAt(point.x, point.y); return (lawn !== 0 && lawn !== MIXED) || !this.dry(point); }
  /** Which piece of ground a valid node belongs to: no way leads from one to another. */
  piece(id: number) {
    if (!this.pieces) { this.pieces = new Map(); for (const [first, length, piece] of this.data.lattice.apart) for (let i = 0; i < length; i++) this.pieces.set(first + i, piece); }
    return this.pieces.get(id) ?? 0;
  }
  valid(id: number) { return (this.lattice()[id] & 1) === 1; }
  /** Whether a straight step from node `id` by (dx, dy) stays on open ground; both nodes must be valid. */
  edge(id: number, dx: number, dy: number) {
    const nodes = this.lattice();
    if (dy < 0 || (dy === 0 && dx < 0)) { id += dy * this.columns + dx; dx = -dx; dy = -dy; }
    return (nodes[id] & (dy === 0 ? EDGE_BITS.east : dx > 0 ? EDGE_BITS.southEast : dx === 0 ? EDGE_BITS.south : EDGE_BITS.southWest)) !== 0;
  }
  /** Everything this near to the point is open ground (0: not known). */
  openAround(point: Point) {
    const fx = (point.x - this.data.x) / this.step, fy = (point.y - this.data.y) / this.step, column = Math.round(fx), row = Math.round(fy);
    if (column < 0 || row < 0 || column >= this.columns || row >= this.rowCount) return 0;
    const radius = OPEN_RADII[this.lattice()[row * this.columns + column] >> 5];
    return radius ? Math.max(0, radius - Math.hypot(fx - column, fy - row) * this.step) : 0;
  }

  // One search's working space, kept: clearing a quarter of a million cells for every tap costs more than most walks.
  private work: { cost: Float64Array; parent: Int32Array; seen: Int32Array; done: Int32Array; heads: Int32Array; round: number } | null = null;
  /**
   * The shortest way over the lattice from any of `starts` (node → cost so far) to any of `goals` (node → cost still to
   * go), as its nodes from last to first; null when there is none. Steps cost their length, a diagonal needs both
   * nodes beside it, and nodes wait in one-unit bins by what the whole way would cost through them.
   */
  search(starts: ReadonlyMap<number, number>, goals: ReadonlyMap<number, number>, target: Point): number[] | null {
    const nodes = this.lattice(), { columns, step } = this, count = nodes.length, diagonal = step * Math.SQRT2, slope = Math.SQRT2 - 1;
    const work = this.work ??= { cost: new Float64Array(count), parent: new Int32Array(count), seen: new Int32Array(count), done: new Int32Array(count), heads: new Int32Array(16384), round: 0 };
    const { cost, parent, seen, done, heads } = work, round = ++work.round, bins = heads.length;
    heads.fill(-1);
    const tx = (target.x - this.data.x) / step, ty = (target.y - this.data.y) / step;
    // Waiting entries, newest first in each bin: `ids[i]` waits, `after[i]` is the next one in its bin.
    const ids: number[] = [], after: number[] = [];
    let first = bins;
    const wait = (id: number, so: number, from: number) => {
      cost[id] = so; parent[id] = from; seen[id] = round;
      const across = Math.abs(id % columns - tx), down = Math.abs((id / columns | 0) - ty);
      const bin = Math.min(bins - 1, (so + step * (across > down ? across + slope * down : down + slope * across)) | 0);
      after.push(heads[bin]); heads[bin] = ids.length; ids.push(id);
      if (bin < first) first = bin;
    };
    for (const [id, so] of starts) wait(id, so, -1);
    const reach = (id: number, next: number, so: number) => { if (done[next] !== round && (seen[next] !== round || so < cost[next])) wait(next, so, id); };
    let goal = -1, best = Infinity;
    for (let bin = first; bin < bins && bin < best; bin++) {
      while (heads[bin] >= 0) {
        const entry = heads[bin], id = ids[entry];
        heads[bin] = after[entry];
        if (done[id] === round) continue;
        done[id] = round;
        const so = cost[id], end = goals.get(id);
        if (end !== undefined && so + end < best) { best = so + end; goal = id; }
        const here = nodes[id], up = id - columns, west = nodes[id - 1], north = nodes[up], east = nodes[id + 1], south = nodes[id + columns];
        const straight = so + step, slant = so + diagonal;
        if (here & EDGE_BITS.east) reach(id, id + 1, straight);
        if (here & EDGE_BITS.south) reach(id, id + columns, straight);
        if (west & EDGE_BITS.east) reach(id, id - 1, straight);
        if (north & EDGE_BITS.south) reach(id, up, straight);
        if (here & EDGE_BITS.southEast && east & 1 && south & 1) reach(id, id + columns + 1, slant);
        if (here & EDGE_BITS.southWest && west & 1 && south & 1) reach(id, id + columns - 1, slant);
        if (nodes[up - 1] & EDGE_BITS.southEast && west & 1 && north & 1) reach(id, up - 1, slant);
        if (nodes[up + 1] & EDGE_BITS.southWest && east & 1 && north & 1) reach(id, up + 1, slant);
        if (bin < first) first = bin;
      }
      // A step may cost a shade less than its estimate promised: go back for whatever landed in an earlier bin.
      if (first < bin) { bin = first - 1; }
      first = bins;
    }
    if (goal < 0) return null;
    const way = [goal];
    while (parent[way[way.length - 1]] >= 0) way.push(parent[way[way.length - 1]]);
    return way;
  }
}
