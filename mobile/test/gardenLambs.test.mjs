import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { loadPlantingModules } from './loadPlantingModules.mjs';
import { LAMBS } from '../../lib/year-lambs.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const load = loadPlantingModules();
const visits = load('../critters/critterVisits');
const { WALK_NETWORK, safeSegment } = load('../fairy/walkNetwork');
const { isGardenGroundBlocked } = load('../fairy/gardenGround');
const seeded = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const edges = visits.walkableEdges(WALK_NETWORK, isGardenGroundBlocked, (a, b) => safeSegment(a, b, isGardenGroundBlocked));
const points = WALK_NETWORK.nodes.filter(node => !isGardenGroundBlocked(node));
const LOOP = 33.7;
const lamb = (seed = 3, others = []) => visits.wholeStrides(visits.planLambVisit({ key: 1, coat: 'white', now: 100, network: WALK_NETWORK, edges, random: seeded(seed), others }), LOOP);

test('every lamb has its three painted sheets in the Garden, as big as the code says', () => {
  const looks = read('../src/components/garden/critters/lambLooks.ts');
  const cell = Object.fromEntries([...looks.match(/LAMB_CELL = \{([^}]+)\}/)[1].matchAll(/(\w+): (\d+)/g)].map(([, key, value]) => [key, Number(value)]));
  const counts = { walk: cell.walk, rest: visits.LAMB_REST_FRAMES, butt: visits.BUTT_FRAMES };
  for (const id of LAMBS) for (const [clip, count] of Object.entries(counts)) {
    const path = `garden/critters/lambs/${id}-${clip}.webp`;
    assert.ok(looks.includes(`${clip}: require('@/assets/${path}')`), path);
    const url = new URL(`../assets/${path}`, import.meta.url);
    assert.ok(existsSync(url), path);
    // The WebP header (VP8X) holds the canvas size less one.
    const bytes = readFileSync(url);
    assert.equal(bytes.toString('latin1', 12, 16), 'VP8X');
    assert.deepEqual([bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1], [cell.w * cell.columns, cell.h * Math.ceil(count / cell.columns)], path);
    assert.ok(bytes.length < 420_000, `${path} is small enough to download`);
  }
});

test('the lamb is not one of the ordinary visitors: it never comes by itself', () => {
  assert.ok(!visits.CRITTER_IDS.includes('lamb'));
  for (let seed = 1; seed <= 40; seed++) assert.notEqual(visits.planVisit({ key: 1, now: 0, active: [], network: WALK_NETWORK, edges, points, random: seeded(seed) })?.id, 'lamb');
});

test('a lamb walks dry paths, turns up away from the others, and stops on a whole stride', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const dog = { x: points[seed % points.length].x, y: points[seed % points.length].y };
    const visit = lamb(seed, [dog]);
    assert.equal(visit.coat, 'white');
    assert.ok(Math.hypot(visit.path[0].x - dog.x, visit.path[0].y - dog.y) >= visits.APART, 'not on top of a dog');
    for (let i = 1; i < visit.path.length; i++) assert.ok(safeSegment(visit.path[i - 1], visit.path[i], isGardenGroundBlocked));
    const gone = visits.visitDistance(visit, visit.start + visit.duration), strides = gone / LOOP;
    assert.ok(gone <= visits.pathLength(visit.path) + 1e-6);
    if (gone < visits.pathLength(visit.path) - 1e-6) assert.ok(Math.abs(strides - Math.round(strides)) < 1e-6, `stops standing, not mid-step (${strides})`);
  }
});

test('where a walk ends it lies down, head-butts or stands, then goes on the whole way; at night it sleeps', () => {
  const seen = new Set();
  let visit = lamb();
  const dice = seeded(11);
  for (let seed = 1; seed <= 80; seed++) {
    const now = visit.start + visit.duration, next = visits.planNextLeg({ visit, now, network: WALK_NETWORK, edges, points, random: seeded(seed) });
    assert.ok(next);
    const walk = visits.wholeStrides(next, LOOP), paused = visits.lambPause(walk, dice);
    assert.ok(Math.abs(paused.duration - paused.lead - (walk.duration - walk.lead)) < 1e-9, 'the walk after it is not cut short');
    if (paused.butt !== undefined) assert.ok(paused.lead >= paused.butt + visits.BUTT_SECONDS, 'the head-butt plays out');
    assert.ok(!(paused.sits && paused.butt !== undefined));
    seen.add(paused.sits ? 'lies' : paused.butt !== undefined ? 'butts' : 'stands');
    const asleep = visits.lambPause(walk, seeded(seed), true);
    assert.ok(asleep.sits && asleep.lead >= visits.LAMB_SLEEPS[0]);
    visit = paused;
  }
  assert.deepEqual([...seen].sort(), ['butts', 'lies', 'stands']);
});

test('a tap: it stops where it is, head-butts once, then goes on; lying down it gets up first', () => {
  const visit = lamb(), mid = visit.start + visit.duration / 2, at = visits.visitPose(visit, mid);
  const poked = visits.pokeLamb(visit, mid), there = visits.visitPose(poked, mid + 1);
  assert.equal(poked.butt, 0);
  assert.ok(Math.hypot(there.x - at.x, there.y - at.y) < 1e-6, 'it stands still for it');
  assert.equal(visits.pokeLamb(poked, mid + 0.5), null, 'a second tap waits');
  assert.ok(visits.pokeLamb(poked, mid + poked.lead + 0.1), 'later it answers again');
  const end = visits.visitPose(poked, poked.start + poked.duration), goal = visit.path.at(-1);
  assert.ok(Math.hypot(end.x - goal.x, end.y - goal.y) < LOOP + 1e-6, 'it goes on to where it was going');
  // Lying down.
  const lying = visits.sitDown(visit, mid, 20), up = visits.pokeLamb(lying, mid + 10);
  assert.ok(up.sits && up.butt > 10 && up.butt < 13, 'up first, then the head-butt');
  assert.ok(Math.abs(up.duration - up.lead - (lying.duration - lying.lead)) < 1e-9);
  // Fading in or leaving, it does not answer.
  assert.equal(visits.pokeLamb(visit, visit.start + 0.1), null);
  assert.equal(visits.pokeLamb(visits.leaveVisit(visit, mid), mid), null);
});

test('the lamb out in the Garden is the chosen one, else the last that came, else none', () => {
  const source = read('../src/services/gardenLamb.ts');
  const body = source.match(/export function gardenLamb\([^)]*\)[^{]*\{([\s\S]*?)\n\}/)[1].replace(/ as LambId/g, '');
  const gardenLamb = new Function('lambs', 'choice', body);
  const lambs = [{ id: 'grey' }, { id: 'white' }];
  assert.equal(gardenLamb(undefined, null), null);
  assert.equal(gardenLamb([], 'white'), null);
  assert.equal(gardenLamb(lambs, null), 'white');
  assert.equal(gardenLamb(lambs, 'grey'), 'grey');
  assert.equal(gardenLamb(lambs, 'black'), 'white', 'one that is not home yet cannot be out');
  assert.equal(gardenLamb(lambs, 'none'), null);
  assert.match(read('../src/components/garden/GardenScene.tsx'), /useGardenLamb\(foxGarden \? session\?\.user\.id : undefined, worldActive\)/, 'only in the owner\'s own Garden');
});
