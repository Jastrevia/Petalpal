// Works out the Garden's ground beforehand for groundField.ts: node scripts/bakeGroundField.mjs (about a minute).
// Run it again whenever gardenGroundMask.json, the approved planting masks or the land layout change; test/groundField.test.mjs
// says when that was forgotten.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const mobile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { loadPlantingModules } = await import(path.join(mobile, 'test/loadPlantingModules.mjs'));
const out = path.join(mobile, 'src/components/garden/fairy/gardenGroundField.json');
const load = loadPlantingModules(undefined, undefined, undefined, false);
const ground = load('../fairy/gardenGround'), { safeSegmentInterior, GROUND_GRID_STEP: STEP } = load('../fairy/groundNavigation');
const { OPEN_RADII, MIXED, EDGE_BITS } = load('../fairy/groundField'), { GARDEN_WORLD_BOUNDS: B } = load('../rendering/gardenWorldBounds');
const CELL = 2, pack = row => { const runs = []; for (const v of row) { if (runs.length && runs[runs.length - 2] === v) runs[runs.length - 1]++; else runs.push(v, 1); } return runs; };

// The lawn at every whole unit, by the masks themselves, a unit past each edge.
const W = B.width + 3, H = B.height + 3, lawn = new Uint8Array(W * H);
for (let month = 1; month <= 12; month++) {
  const b = ground.monthLawnBounds(month);
  for (let y = Math.max(0, Math.floor(b.minY - B.y)); y <= Math.min(H - 1, Math.ceil(b.maxY - B.y) + 1); y++)
    for (let x = Math.max(0, Math.floor(b.minX - B.x)); x <= Math.min(W - 1, Math.ceil(b.maxX - B.x) + 1); x++)
      if (ground.isOnMonthLawnExact(month, { x: B.x + x - 1, y: B.y + y - 1 })) lawn[y * W + x] = lawn[y * W + x] ? MIXED : month;
}
// A cell counts as one thing only when the unit all round it is that thing too.
const columns = Math.ceil(B.width / CELL), rows = Math.ceil(B.height / CELL), cells = new Uint8Array(columns * rows), open = new Uint8Array(columns * rows);
for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
  let value = lawn[(r * CELL) * W + c * CELL];
  for (let y = 0; y <= CELL + 2 && value !== MIXED; y++) for (let x = 0; x <= CELL + 2; x++) {
    const px = c * CELL + x, py = r * CELL + y;
    if (px < W && py < H && lawn[py * W + px] !== value) { value = MIXED; break; }
  }
  cells[r * columns + c] = value;
  open[r * columns + c] = value === 0 && ground.isDryGardenGround({ x: B.x + (c + .5) * CELL, y: B.y + (r + .5) * CELL }) ? 1 : 0;
}
// The nearest cell that is not surely open, seen from each lattice node.
const reach = OPEN_RADII[OPEN_RADII.length - 1], near = [], span = Math.ceil(reach / CELL) + 1;
for (let r = -span; r < span; r++) for (let c = -span; c < span; c++) {
  const dx = Math.max(0, c * CELL, -(c + 1) * CELL), dy = Math.max(0, r * CELL, -(r + 1) * CELL), d = Math.hypot(dx, dy);
  if (d < reach) near.push([d, c, r]);
}
near.sort((a, b) => a[0] - b[0]);
const radius = (x, y) => { for (const [d, c, r] of near) { const cc = x / CELL + c, rr = y / CELL + r;
  if (cc < 0 || rr < 0 || cc >= columns || rr >= rows || !open[rr * columns + cc]) return d; } return reach; };
const valid = p => p.x >= B.x && p.y >= B.y && p.x <= B.x + B.width && p.y <= B.y + B.height && ground.isDryGardenGround(p) && !ground.isGardenPlantableExact(p);
const nodeColumns = Math.floor(B.width / STEP) + 1, nodeRows = Math.floor(B.height / STEP) + 1, nodes = [];
const at = (c, r) => ({ x: B.x + c * STEP, y: B.y + r * STEP }), ok = [];
for (let r = 0; r < nodeRows; r++) ok.push(Array.from({ length: nodeColumns }, (_, c) => valid(at(c, r))));
for (let r = 0; r < nodeRows; r++) nodes.push(Array.from({ length: nodeColumns }, (_, c) => {
  if (!ok[r][c]) return 0;
  const from = at(c, r), all = radius(c * STEP, r * STEP);
  let klass = 0; while (klass + 1 < OPEN_RADII.length && OPEN_RADII[klass + 1] <= all) klass++;
  let value = 1 | klass << 5;
  for (const [bit, dc, dr] of [[EDGE_BITS.east, 1, 0], [EDGE_BITS.southEast, 1, 1], [EDGE_BITS.south, 0, 1], [EDGE_BITS.southWest, -1, 1]])
    if (ok[r + dr]?.[c + dc] && (OPEN_RADII[klass] > STEP * Math.SQRT2 + .8 || safeSegmentInterior(from, at(c + dc, r + dr), p => !valid(p)))) value |= bit;
  return value;
}));
// Pieces of ground, by the same steps the path finder takes (a diagonal needs both cells beside it).
const flat = nodes.flat(), piece = new Int32Array(flat.length).fill(-1), sizes = [];
const bitOf = (dc, dr) => dr === 0 ? EDGE_BITS.east : dc > 0 ? EDGE_BITS.southEast : dc === 0 ? EDGE_BITS.south : EDGE_BITS.southWest;
flat.forEach((value, start) => {
  if (!(value & 1) || piece[start] >= 0) return;
  const name = sizes.length, todo = [start]; let size = 0; piece[start] = name;
  while (todo.length) {
    const id = todo.pop(), c = id % nodeColumns, r = Math.floor(id / nodeColumns); size++;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const nc = c + dc, nr = r + dr, next = nr * nodeColumns + nc;
      if ((!dc && !dr) || nc < 0 || nr < 0 || nc >= nodeColumns || nr >= nodeRows || !(flat[next] & 1) || piece[next] >= 0) continue;
      if (dc && dr && (!(flat[r * nodeColumns + nc] & 1) || !(flat[nr * nodeColumns + c] & 1))) continue;
      const back = dr < 0 || (dr === 0 && dc < 0);
      if (!(flat[back ? next : id] & (back ? bitOf(-dc, -dr) : bitOf(dc, dr)))) continue;
      piece[next] = name; todo.push(next);
    }
  }
  sizes.push(size);
});
const largest = sizes.indexOf(Math.max(...sizes)), apart = [];
piece.forEach((name, id) => {
  if (name < 0 || name === largest) return;
  const last = apart[apart.length - 1];
  if (last && last[2] === name + 1 && last[0] + last[1] === id) last[1]++; else apart.push([id, 1, name + 1]);
});
const field = { x: B.x, y: B.y, lawns: { cell: CELL, rows: Array.from({ length: rows }, (_, r) => pack(cells.subarray(r * columns, (r + 1) * columns))) },
  lattice: { step: STEP, columns: nodeColumns, rows: nodes.map(pack), apart } };
fs.writeFileSync(out, JSON.stringify(field) + '\n');
console.log('mixed cells', (cells.filter(v => v === MIXED).length / cells.length * 100).toFixed(1) + '%', 'open nodes', nodes.flat().filter(v => v & 1).length, 'pieces', sizes.sort((a, b) => b - a).slice(0, 8), sizes.length, 'bytes', fs.statSync(out).size);
