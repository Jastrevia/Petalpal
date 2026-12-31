import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url));
const covered = JSON.parse(read('src/components/garden/water/coveredWater.json'));
const layout = read('src/components/garden/gardenMapLayout.ts').toString();
const lands = [...layout.matchAll(/\{ id: '(\w+)', source: require\('@\/([^']+)'\), x: (-?[\d.]+), y: (-?[\d.]+), width: ([\d.]+), rotation: (-?[\d.]+)/g)];

test('the hidden water was worked out from the islands as they are now (else run scripts/garden-covered-water.py)', () => {
  assert.equal(lands.length, 7);
  assert.deepEqual(covered.madeFrom, lands.map(([, id, file, x, y, width, turn]) =>
    [id, +x, +y, +width, +turn, createHash('sha256').update(read(file)).digest('hex').slice(0, 16)]));
});

test('all water beyond the islands is painted, once: the rectangles never overlap and reach every edge of the Garden', () => {
  const [x, y, width, height] = covered.bounds, step = 12, columns = width / step, rows = height / step, painted = new Uint8Array(columns * rows);
  for (const [left, top, right, bottom] of covered.rects) for (let row = (top - y) / step; row < (bottom - y) / step; row++) for (let column = (left - x) / step; column < (right - x) / step; column++) painted[row * columns + column]++;
  assert.equal(Math.max(...painted), 1);
  const hiddenAt = (px, py) => painted[Math.floor((py - y) / step) * columns + Math.floor((px - x) / step)] === 0;
  for (let column = 0; column < columns; column++) assert.ok(painted[column] && painted[(rows - 1) * columns + column]);
  for (let row = 0; row < rows; row++) assert.ok(painted[row * columns] && painted[row * columns + columns - 1]);
  // Nothing is left out that lies outside every island's own frame.
  const inIsland = (px, py) => lands.some(([, , , lx, ly, w, turn]) => { const half = +w / 2, a = -turn * Math.PI / 180, dx = px - (+lx + half), dy = py - (+ly + half);
    return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= half && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= half; });
  for (let px = x + 6; px < x + width; px += step) for (let py = y + 6; py < y + height; py += step) if (hiddenAt(px, py)) assert.ok(inIsland(px, py), `${px},${py}`);
  assert.ok(painted.filter(n => !n).length / painted.length > .25, 'worth having');
});
