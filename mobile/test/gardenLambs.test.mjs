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
    assert.ok(bytes.length < 500_000, `${path} is small enough to download`);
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

test('two lambs: a friend walks up, their foreheads meet at the same moment, twice, and each goes its own way', () => {
  const clear = (a, b) => safeSegment(a, b, isGardenGroundBlocked);
  const me = { id: 'white', loop: LOOP, reach: 51 }, other = { id: 'blackface', loop: 46.5, reach: 55.5 };
  let played = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const visit = lamb(seed), now = visit.start + visit.duration + 0.1;
    const walk = visits.planNextLeg({ visit, now, network: WALK_NETWORK, edges, points, random: seeded(seed) });
    const spar = visits.planSpar({ visit, walk, now, me, other, key: 9, clear });
    if (!spar) continue;
    played++;
    const here = visits.visitPose(visit, now);
    // The friend comes on foot over free ground, on whole strides, and never through the first lamb.
    assert.ok(clear(spar.mate.path[0], spar.mate.path[1]) && clear(here, spar.mate.path[1]));
    const strides = visits.pathLength(spar.mate.path) / other.loop;
    assert.ok(Math.abs(strides - Math.round(strides)) < 1e-6, 'it stops standing');
    // (The Garden looks every 150 ms, so its next leg starts a little late: they still butt together.)
    const beside = visits.nextAct(spar.mate, spar.mate.start + spar.mate.duration + 0.13);
    for (const hit of spar.hits) {
      const a = visits.visitPose(spar.lamb, hit), b = visits.visitPose(beside, hit);
      assert.ok(Math.hypot(a.x - here.x, a.y - here.y) < 0.02, 'the first one stays where it was');
      assert.equal(Math.sign(a.dx), -Math.sign(b.dx), 'face to face');
      assert.equal(Math.sign(b.x - a.x), Math.sign(a.dx));
      assert.ok(Math.abs(Math.abs(b.x - a.x) - (me.reach + other.reach - 3)) < 0.03 && Math.abs(a.y - b.y) < 0.01, 'foreheads touch, not faces inside each other');
      const turn = v => (hit - v.start - v.butt) % visits.SPAR_EACH;
      assert.ok(Math.abs(turn(spar.lamb) - visits.BUTT_HIT) < 1e-6 && Math.abs(turn(beside) - visits.BUTT_HIT) < 1e-6, 'at the same moment');
    }
    const last = spar.hits.at(-1) - visits.BUTT_HIT + visits.BUTT_SECONDS;
    assert.ok(spar.lamb.start + spar.lamb.lead >= last && beside.start + beside.lead >= last, 'the last butt plays out');
    assert.equal(visits.pokeLamb(spar.lamb, now + 1), null, 'a tap does not break it off');
    // After it: on with its walk; the friend goes back the way it came, then fades.
    const on = visits.nextAct(spar.lamb, spar.lamb.start + spar.lamb.duration), home = visits.nextAct(beside, beside.start + beside.duration);
    assert.deepEqual(on.path, walk.path);
    assert.equal(on.butt, undefined);
    assert.equal(visits.nextAct(on, on.start + on.duration), null);
    assert.ok(home.mate);
    assert.ok(Math.hypot(home.path.at(-1).x - spar.mate.path[0].x, home.path.at(-1).y - spar.mate.path[0].y) < 1e-6);
    assert.equal(visits.nextAct(home, home.start + home.duration), null);
  }
  // (Whole lambs on dry ground, hind hooves too. With no room here, the Garden tries again after the next walk.)
  assert.ok(played > 40, `there is room for it in many places (${played} of 120)`);
  // Not on top of a dog.
  const visit = lamb(5), now = visit.start + visit.duration, end = visits.visitPose(visit, now), dogs = [-1, 1].map(d => ({ x: end.x + d * 103.5, y: end.y }));
  const walk = visits.planNextLeg({ visit, now, network: WALK_NETWORK, edges, points, random: seeded(5) });
  assert.equal(visits.planSpar({ visit, walk, now, me, other, key: 9, clear: () => true, others: dogs }), null);
});

test('a lamb and a dog: the dog sits facing it, one soft butt, then they part or the dog runs after it', () => {
  const me = { id: 'white', loop: LOOP, reach: 51 };
  for (const id of ['puppy', 'maltese']) for (const [to, runs] of [[1, true], [-1, true], [1, false]]) for (const sitting of [false, true]) {
    const now = 500, stroll = { key: 2, id, path: [{ x: 1000 - to * 50, y: 800 }, { x: 1000 + to * 150, y: 800 }], start: now - 2, lead: 0.5, speed: visits.CRITTERS[id].speed, rhythm: { cycle: 0, moving: 1 }, fadeIn: false, walked: 0, duration: 8 };
    const dog = sitting ? visits.sitDown(stroll, now - 1, 9) : stroll;
    assert.ok(visits.mayPlay(dog, now));
    const { spot, dir } = visits.lambPlaySpot(dog, now, me.reach), at = visits.visitPose(dog, now);
    assert.equal(dir, to, 'in front of it');
    const visit = { key: 1, id: 'lamb', coat: 'white', path: [{ x: 0, y: 0 }, { x: 1, y: 0 }], start: 0, lead: 0, duration: 1, speed: visits.LAMB_SPEED, rhythm: { cycle: 0, moving: 1 }, fadeIn: false, walked: 5 };
    const approach = [{ x: spot.x + dir * 120, y: 780 }, spot], skip = [spot, { x: spot.x + dir * 260, y: 800 }];
    const play = visits.planLambPlay({ visit, dog, now, me, approach, skip: runs ? skip : null });
    assert.ok(play, `${id} ${to} ${runs} ${sitting}`);
    const butts = visits.nextAct(play.lamb, play.lamb.start + play.lamb.duration + 0.14), hit = butts.start + butts.butt + visits.BUTT_HIT;
    const sat = visits.visitPose(play.dog, hit), lambAt = visits.visitPose(butts, hit);
    assert.ok(play.dog.sits && hit < play.dog.start + play.dog.lead, 'the dog is still sitting there');
    assert.ok(Math.hypot(sat.x - at.x, sat.y - at.y) < 0.02 && Math.sign(sat.dx) === to && Math.sign(lambAt.dx) === -to, 'face to face');
    assert.ok(Math.abs(Math.abs(lambAt.x - sat.x) - me.reach - visits.DOG_CHEST[id]) < 0.05, 'the forehead just reaches its chest');
    assert.ok(butts.start + butts.lead >= hit - visits.BUTT_HIT + visits.BUTT_SECONDS);
    assert.ok(!visits.mayPlay(play.dog, now + 1), 'nobody else calls it away');
    // Coming from behind it, the dog turns to the lamb.
    const back = visits.lambPlaySpot(dog, now, me.reach, -to), turned = visits.planLambPlay({ visit, dog, now, me, approach: [{ x: back.spot.x - to * 120, y: 790 }, back.spot], skip: null, side: -to });
    assert.ok(turned && back.dir === -to && Math.sign(visits.visitPose(turned.dog, turned.ends).dx) === -to && Math.abs(visits.visitPose(turned.dog, turned.ends).x - at.x) < 0.02);
    const off = visits.nextAct(butts, butts.start + butts.duration), run = visits.nextAct(play.dog, play.dog.start + play.dog.duration);
    if (!runs) { assert.equal(off, null); assert.equal(run, null); assert.equal(play.dog.acts.length, 0); continue; }
    const strides = visits.pathLength(off.path) / LOOP;
    assert.ok(Math.abs(strides - Math.round(strides)) < 1e-6, 'it stops standing');
    assert.ok(id === 'puppy' ? run.chase : run.running, 'on its own painted run');
    for (let t = run.start; t < run.start + run.duration + 1; t += 0.1) {
      const a = visits.visitPose(off, t), b = visits.visitPose(run, t);
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 60, 'it never runs through the lamb');
    }
    assert.ok(play.ends >= run.start + run.duration - 0.2 && play.ends >= off.start + off.duration - 0.2, 'hearts come when they have stopped');
  }
  const busy = { key: 2, id: 'puppy', path: [{ x: 0, y: 0 }, { x: 9, y: 0 }], start: 0, lead: 0, duration: 9, speed: 38, rhythm: { cycle: 0, moving: 1 }, fadeIn: false, walked: 0 };
  for (const state of [{ held: true }, { chase: true }, { play: true }, { homing: 'going' }, { leaving: true }, { acts: [] }]) assert.equal(visits.mayPlay({ ...busy, ...state }, 1), false);
  // Patted or called home in the middle of it, the dog gives the game up.
  assert.equal(visits.sitDown({ ...busy, acts: [{ path: busy.path }] }, 1, 3).acts, undefined);
  assert.equal(visits.leaveVisit({ ...busy, acts: [{ path: busy.path }] }, 1).acts, undefined);
});

test('the other lambs are the ones that may come to play; none when the lamb rests indoors', () => {
  const source = read('../src/services/gardenLamb.ts');
  assert.match(source, /mates: lamb \? \(state\?\.lambs \?\? \[\]\)\.map\(l => l\.id\)\.filter\(id => id !== lamb\) : \[\]/);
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
