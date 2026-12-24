import assert from 'node:assert/strict';
import test from 'node:test';
import { loadPlantingModules } from './loadPlantingModules.mjs';
const load = loadPlantingModules(undefined, undefined, undefined, false);
const ground = load('../fairy/gardenGround'), { route: groundRoute, safeGroundSegment } = load('../fairy/groundNavigation');
const { route, safeSegment, WALK_NETWORK } = load('../fairy/walkNetwork'), { GARDEN_WORLD_BOUNDS: B } = load('../rendering/gardenWorldBounds');
const plain = value => JSON.parse(JSON.stringify(value));
// The same points every run.
let seed = 20261224; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
// The ground as the approved masks themselves tell it, with nothing worked out beforehand.
let asked = 0;
const exact = p => { asked++; return !ground.isDryGardenGround(p) || ground.isGardenPlantableExact(p); };
const fast = ground.isGardenGroundBlocked;
const anywhere = () => ({ x: B.x + random() * B.width, y: B.y + random() * B.height });
const standing = () => { for (;;) { const p = anywhere(); if (!fast(p)) return p; } };
const long = way => way.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - way[i].x, p.y - way[i].y), 0);
const near = (p, reach) => { for (;;) { const q = { x: p.x + (random() * 2 - 1) * reach, y: p.y + (random() * 2 - 1) * reach }; if (!fast(q)) return q; } };

test('the worked-out ground agrees with the approved masks (else run scripts/bakeGroundField.mjs)', () => {
  for (let i = 0; i < 20000; i++) {
    const p = anywhere();
    assert.equal(fast(p), exact(p), `${p.x},${p.y}`);
  }
  for (let month = 1; month <= 12; month++) {
    const b = ground.monthLawnBounds(month);
    for (let i = 0; i < 1500; i++) {
      const p = { x: b.minX + random() * (b.maxX - b.minX), y: b.minY + random() * (b.maxY - b.minY) };
      assert.equal(ground.isOnMonthLawn(month, p), ground.isOnMonthLawnExact(month, p), `${month}: ${p.x},${p.y}`);
    }
  }
});

test('what is called open ground all round is open all round', () => {
  for (let i = 0; i < 3000; i++) {
    const p = standing(), open = fast.field.openAround(p), turn = random() * Math.PI * 2, far = random() * open;
    if (open) assert.equal(exact({ x: p.x + Math.cos(turn) * far, y: p.y + Math.sin(turn) * far }), false);
  }
});

test('straight steps are allowed exactly where they were', () => {
  for (let i = 0; i < 400; i++) {
    const a = standing(), b = near(a, 60);
    assert.equal(safeGroundSegment(a, b, fast), safeGroundSegment(a, b, exact));
    assert.equal(safeSegment(a, b, fast), safeSegment(a, b, exact));
  }
});

test('the Fairy and the animals take ways as short as before, all on open ground, without asking the masks thousands of times', () => {
  for (let i = 0; i < 6; i++) {
    const a = standing(), b = near(a, 160);
    const quick = groundRoute(a, b, fast), asking = groundRoute(a, b, exact);
    assert.equal(quick === null, asking === null);
    if (!quick) continue;
    assert.ok(long(quick) <= long(asking) * 1.03, `${long(quick)} against ${long(asking)}`);
    for (let j = 1; j < quick.length; j++) assert.ok(safeGroundSegment(quick[j - 1], quick[j], exact));
  }
  const nodes = WALK_NETWORK.nodes.filter(node => !fast(node));
  for (let i = 0; i < 6; i++) {
    const a = nodes[Math.floor(random() * nodes.length)], b = nodes[Math.floor(random() * nodes.length)];
    assert.deepEqual(plain(route(a, b, fast)), plain(route(a, b, exact)));
  }
  // Counted, not timed: a tap that made a phone wait asked 200 000 to a million times.
  const counting = Object.assign(p => { asked++; return fast(p); }, { field: fast.field });
  for (let i = 0; i < 6; i++) { const a = standing(); asked = 0; groundRoute(a, near(a, 160), counting); assert.ok(asked < 10000, `asked ${asked}`); }
});
