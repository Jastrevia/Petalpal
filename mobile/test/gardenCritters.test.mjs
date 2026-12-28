import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { loadPlantingModules } from './loadPlantingModules.mjs';

const load = loadPlantingModules();
const visits = load('../critters/critterVisits');
const { WALK_NETWORK, safeSegment } = load('../fairy/walkNetwork');
const { isGardenGroundBlocked } = load('../fairy/gardenGround');
const plain = value => JSON.parse(JSON.stringify(value));
const seeded = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const edges = visits.walkableEdges(WALK_NETWORK, isGardenGroundBlocked, (a, b) => safeSegment(a, b, isGardenGroundBlocked));
const points = WALK_NETWORK.nodes.filter(node => !isGardenGroundBlocked(node));
// Everyone but `id`, so planVisit can only bring `id` (the puppy otherwise always comes first).
const others = id => visits.CRITTER_IDS.filter(other => other !== id);

test('walkers only use connected dry paths and never stand in the pond', () => {
  assert.ok(edges.length > 10, 'the Garden has dry paths to walk');
  const connected = new Set(edges.flatMap(edge => [`${edge.a}-${edge.b}`, `${edge.b}-${edge.a}`]));
  const index = point => WALK_NETWORK.nodes.indexOf(point);
  for (let seed = 1; seed <= 60; seed++) {
    const path = visits.planWalk(WALK_NETWORK, edges, seeded(seed));
    assert.ok(path.length >= 2);
    for (let i = 1; i < path.length; i++) {
      assert.ok(connected.has(`${index(path[i - 1])}-${index(path[i])}`), 'each step follows a dry path segment');
      assert.ok(safeSegment(path[i - 1], path[i], isGardenGroundBlocked));
    }
  }
});

test('flyers hop between dry path points, high above them', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const spec = visits.CRITTERS.butterfly;
    const path = visits.planFlight(points, spec, seeded(seed));
    assert.ok(path.length >= 3);
    for (const stop of path) {
      const under = points.find(point => point.x === stop.x && point.y - stop.y >= spec.altitude[0] - 1e-9 && point.y - stop.y <= spec.altitude[1] + 1e-9);
      assert.ok(under, 'every stop is above a dry path point within the altitude band');
    }
  }
});

test('at most MAX_VISITORS visitors, never the same one twice at once', () => {
  const random = seeded(7);
  const active = [];
  for (let key = 1; key <= 5; key++) {
    const visit = visits.planVisit({ key, now: 0, active, network: WALK_NETWORK, edges, points, random });
    if (active.length >= visits.MAX_VISITORS) assert.equal(visit, null);
    else { assert.ok(visit); assert.ok(!active.some(item => item.id === visit.id)); active.push(visit); }
  }
  assert.equal(active.length, visits.MAX_VISITORS);
});

test('a visitor fades in, travels its whole path in its rhythm, and stays in sight', () => {
  for (const id of visits.CRITTER_IDS) {
    let visit = null;
    for (let seed = 1; !visit || visit.id !== id; seed++) visit = visits.planVisit({ key: 1, now: 100, active: [], network: WALK_NETWORK, edges, points, random: seeded(seed), excluded: others(id) });
    const start = plain(visits.visitPose(visit, 100)), mid = plain(visits.visitPose(visit, 100 + visit.duration / 2));
    const end = plain(visits.visitPose(visit, 100 + visit.duration));
    assert.equal(start.opacity, 0, `${id} starts invisible`);
    assert.equal(mid.opacity, 1, `${id} is fully visible mid-visit`);
    assert.equal(end.opacity, 1, `${id} does not fade out: it stays`);
    const length = visits.pathLength(visit.path), burst = visit.rhythm.cycle * visit.rhythm.moving * visit.speed;
    const gone = visits.visitDistance(visit, 100 + visit.duration);
    assert.ok(gone <= length + 1e-6 && gone >= length - (burst || 1e-6) - 1e-6, `${id} ends on its path, at most one burst short of the end`);
    // Travel never goes backwards.
    let previous = -1;
    for (let s = 0; s <= visit.duration; s += 0.05) {
      const moved = visits.travelled(s, visit.rhythm);
      assert.ok(moved >= previous - 1e-9); previous = moved;
    }
  }
});

test('rhythms: steady flyers glide, the rabbit moves in hops', () => {
  const steady = visits.RHYTHMS.bluebird, hop = visits.RHYTHMS.rabbit;
  assert.equal(visits.travelled(2, steady), 2);
  // A rabbit is still for the second half of each hop cycle.
  assert.equal(visits.travelled(hop.cycle * 0.5, hop), visits.travelled(hop.cycle * 0.99, hop));
  assert.ok(visits.travelled(hop.cycle * 0.25, hop) > 0);
});

test('distance along the path grows with travel and stops at the end', () => {
  const visit = { key: 1, id: 'puppy', path: [{ x: 0, y: 0 }, { x: 300, y: 0 }], start: 10, duration: 0, speed: 62, rhythm: visits.RHYTHMS.puppy, lead: visits.FADE_SECONDS, fadeIn: true, walked: 0 };
  visit.duration = visits.FADE_SECONDS + visits.travelSeconds(visits.pathLength(visit.path) / visit.speed, visit.rhythm);
  assert.equal(visits.visitDistance(visit, 10), 0);
  let previous = 0;
  for (let s = 10; s <= 10 + visit.duration; s += 0.1) {
    const d = visits.visitDistance(visit, s);
    assert.ok(d >= previous - 1e-9); previous = d;
  }
  const end = visits.visitDistance(visit, 10 + visit.duration + 5);
  assert.ok(end <= 300 && end > 300 - 62 * 7 * 0.8, 'stops on the path, short of the end by less than one burst');
});

test('every rabbit pause lands on a whole hop, so its painted frames show it sitting', () => {
  const hop = visits.burstLength('rabbit'), rhythm = visits.RHYTHMS.rabbit;
  assert.ok(Math.abs(hop - 45.3) < 1, 'one hop covers the ground its painted hop does');
  const visit = { key: 1, id: 'rabbit', path: [{ x: 0, y: 0 }, { x: 1000, y: 0 }], start: 0, duration: 0, speed: visits.CRITTERS.rabbit.speed, rhythm, lead: visits.FADE_SECONDS, fadeIn: true, walked: 0 };
  visit.duration = visits.FADE_SECONDS + visits.travelSeconds(visits.pathLength(visit.path) / visit.speed, rhythm);
  for (let burst = 1; burst * rhythm.cycle < visit.duration - visits.FADE_SECONDS; burst++) {
    // Mid-pause, after this burst.
    const d = visits.visitDistance(visit, visits.FADE_SECONDS + (burst - 0.25) * rhythm.cycle);
    assert.ok(Math.abs(d - burst * hop) < 1e-6, `pause ${burst} at ${d.toFixed(2)}, not ${(burst * hop).toFixed(2)}`);
  }
});

test('visitors stay: each leg rests where the last one stopped, then sets off on dry paths', () => {
  const walkable = new Set(edges.map(edge => `${Math.min(edge.a, edge.b)}-${Math.max(edge.a, edge.b)}`));
  for (const id of visits.CRITTER_IDS) {
    let visit = null;
    for (let seed = 1; !visit || visit.id !== id; seed++) visit = visits.planVisit({ key: 7, now: 0, active: [], network: WALK_NETWORK, edges, points, random: seeded(seed), excluded: others(id) });
    const random = seeded(99);
    for (let leg = 0; leg < 12; leg++) {
      const end = visit.start + visit.duration, stop = plain(visits.visitPose(visit, end));
      const walked = visit.walked + visits.visitDistance(visit, end);
      const next = visits.planNextLeg({ visit, now: end + 0.1, network: WALK_NETWORK, edges, points, random });
      assert.ok(next, `${id} finds a way on after leg ${leg}`);
      const rest = plain(visits.visitPose(next, end + 0.1)), [low, high] = visits.REST[id];
      assert.ok(Math.hypot(rest.x - stop.x, rest.y - stop.y) < 1e-6, `${id} leg ${leg + 1} starts where leg ${leg} stopped`);
      assert.equal(rest.opacity, 1, `${id} does not fade between legs`);
      assert.equal(next.key, visit.key, 'the same visitor');
      assert.ok(next.lead >= low && next.lead <= high, `${id} rests ${next.lead.toFixed(2)} s`);
      assert.ok(Math.abs(next.walked - walked) < 1e-6, `${id} strides carry on from the ground already covered`);
      if (visits.CRITTERS[id].kind === 'walker') {
        // After the stretch to the node ahead, only dry path segments.
        const nodes = next.path.map(point => WALK_NETWORK.nodes.indexOf(point));
        for (let i = 2; i < nodes.length; i++) assert.ok(walkable.has(`${Math.min(nodes[i - 1], nodes[i])}-${Math.max(nodes[i - 1], nodes[i])}`), `${id} leg ${leg + 1} keeps to dry paths`);
        assert.ok(nodes[1] >= 0 && nodes.slice(1).every(n => n >= 0), `${id} heads for path points`);
      }
      visit = next;
    }
  }
});

test('visitors go home only after the Garden has been away a good while', () => {
  assert.ok(visits.AWAY_SECONDS >= 5 * 60);
});

const ground = load('../fairy/gardenGround');
const lawnsWith = (unplanted, taken = () => []) => ({ unplanted, taken, isOn: ground.isOnMonthLawn, bounds: ground.monthLawnBounds });

test('the rabbit and the hedgehog stroll only inside an unplanted lawn, clear of its edge', () => {
  for (let month = 1; month <= 12; month++) {
    const lawns = lawnsWith([month]);
    const path = visits.planLawnWalk(month, lawns, seeded(month));
    assert.ok(path, `a stroll fits on lawn ${month}`);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], d = Math.hypot(b.x - a.x, b.y - a.y);
      for (let s = 0; s <= d; s += 4) {
        const p = { x: a.x + (b.x - a.x) * s / d, y: a.y + (b.y - a.y) * s / d };
        assert.ok(ground.isOnMonthLawn(month, p), `lawn ${month} stroll stays on the lawn`);
      }
    }
  }
});

test('one animal to a lawn; planted lawns are off limits; with none left they walk the paths', () => {
  const taken = { rabbit: [], hedgehog: [] };
  const lawns = lawnsWith([3, 7], id => (id === 'rabbit' ? taken.hedgehog : taken.rabbit));
  const random = seeded(11);
  const active = [];
  for (let key = 1; key <= 6 && active.length < visits.MAX_VISITORS; key++) {
    const visit = visits.planVisit({ key, now: 0, active, network: WALK_NETWORK, edges, points, random, lawns });
    if (!visit) continue;
    active.push(visit);
    if (visit.id === 'rabbit' || visit.id === 'hedgehog') {
      assert.ok([3, 7].includes(visit.lawn), `${visit.id} is on an unplanted lawn`);
      taken[visit.id] = [visit.lawn];
    }
  }
  const rabbit = active.find(v => v.id === 'rabbit'), hedgehog = active.find(v => v.id === 'hedgehog');
  if (rabbit && hedgehog) assert.notEqual(rabbit.lawn, hedgehog.lawn, 'never the same lawn');
  // Every lawn planted: a lawn animal walks the paths instead.
  let onPaths = null;
  for (let seed = 1; !onPaths; seed++) {
    const v = visits.planVisit({ key: 1, now: 0, active: [], network: WALK_NETWORK, edges, points, random: seeded(seed), lawns: lawnsWith([]), excluded: ['puppy'] });
    if (v && v.id === 'rabbit') onPaths = v;
  }
  assert.equal(onPaths.lawn, undefined);
  // Only one free lawn, already taken: the other lawn animal stays away.
  const full = lawnsWith([5], () => [5]);
  for (let seed = 1; seed < 40; seed++) {
    const v = visits.planVisit({ key: 1, now: 0, active: [], network: WALK_NETWORK, edges, points, random: seeded(seed), lawns: full });
    assert.ok(!v || (v.id !== 'rabbit' && v.id !== 'hedgehog'), 'no lawn for it, so it does not come');
  }
});

test('the golden puppy lives here: it comes first, and again first after the Garden has been away', () => {
  assert.equal(visits.RESIDENT, 'puppy');
  assert.deepEqual([...visits.CRITTER_IDS].sort(), ['hedgehog', 'puppy', 'rabbit'], 'the rabbit and the hedgehog stay the random visitors');
  for (let seed = 1; seed <= 40; seed++) {
    const first = visits.planVisit({ key: 1, now: 0, active: [], network: WALK_NETWORK, edges, points, random: seeded(seed) });
    assert.equal(first?.id, 'puppy', `seed ${seed}: the puppy arrives first`);
    assert.ok(first.fadeIn && first.path.length >= 2);
    // With lawns to play on too, the puppy still comes first and walks the paths.
    const onLawns = visits.planVisit({ key: 1, now: 0, active: [], network: WALK_NETWORK, edges, points, random: seeded(seed), lawns: lawnsWith([2, 9]) });
    assert.equal(onLawns?.id, 'puppy');
    assert.equal(onLawns.lawn, undefined);
    // Once it is in, the next visitor is the rabbit or the hedgehog, never a second puppy.
    const next = visits.planVisit({ key: 2, now: 5, active: [first], network: WALK_NETWORK, edges, points, random: seeded(seed) });
    assert.ok(next && ['rabbit', 'hedgehog'].includes(next.id), `seed ${seed}: then a random visitor`);
  }
  // Both random visitors turn up over many sessions.
  const seen = new Set(), random = seeded(23);
  for (let session = 0; session < 40; session++) {
    const first = visits.planVisit({ key: 1, now: 0, active: [], network: WALK_NETWORK, edges, points, random });
    seen.add(visits.planVisit({ key: 2, now: 5, active: [first], network: WALK_NETWORK, edges, points, random }).id);
  }
  assert.deepEqual([...seen].sort(), ['hedgehog', 'rabbit']);
  // The Maltese follows the puppy in, as before; it never comes without it.
  const puppy = visits.planVisit({ key: 1, now: 0, active: [], network: WALK_NETWORK, edges, points, random: seeded(3) });
  assert.equal(visits.planFriendVisit({ key: 2, now: 1, active: [], network: WALK_NETWORK, edges, random: seeded(3) }), null);
  assert.equal(visits.planFriendVisit({ key: 2, now: 1, active: [puppy], network: WALK_NETWORK, edges, random: seeded(3) })?.id, 'maltese');
  // After AWAY_SECONDS away the Garden starts empty again: the puppy is first once more, even
  // with the rabbit's lawn free and the hedgehog excluded this session.
  const back = visits.planVisit({ key: 9, now: 700, active: [], network: WALK_NETWORK, edges, points, random: seeded(17), lawns: lawnsWith([4]), excluded: ['hedgehog'] });
  assert.equal(back?.id, 'puppy');
  // A full Garden takes no one, the puppy included.
  const full = [{ id: 'rabbit' }, { id: 'hedgehog' }, { id: 'maltese' }];
  assert.equal(visits.planVisit({ key: 3, now: 0, active: full, network: WALK_NETWORK, edges, points, random: seeded(1) }), null);
});

test('a lawn animal whose lawn gets flowers fades out where it stands', () => {
  const lawns = lawnsWith([4]);
  const path = visits.planLawnWalk(4, lawns, seeded(2));
  const visit = { key: 1, id: 'rabbit', path, start: 0, duration: 20, speed: 138, rhythm: visits.RHYTHMS.rabbit, lead: 0.8, fadeIn: true, walked: 0, lawn: 4 };
  const at = plain(visits.visitPose(visit, 5)), gone = visits.leaveVisit(visit, 5);
  const start = plain(visits.visitPose(gone, 5)), end = plain(visits.visitPose(gone, 5 + visits.FADE_SECONDS));
  assert.ok(Math.hypot(start.x - at.x, start.y - at.y) < 1e-6 && start.opacity === 1, 'fades from where it was');
  assert.ok(end.opacity < 1e-9, 'gone after the fade');
});

test('the puppy chases the bluebird at a run, sits where it caught up, then strolls on', () => {
  const nodes = WALK_NETWORK.nodes, edge = edges[0];
  const a = nodes[edge.a], b = nodes[edge.b];
  const walking = { key: 1, id: 'puppy', path: [a, b], start: 0, lead: 0, fadeIn: false, walked: 0, duration: 100,
    speed: visits.CRITTERS.puppy.speed, rhythm: visits.RHYTHMS.puppy };
  assert.equal(visits.planChase({ visit: walking, now: 1, path: [a, { x: a.x + 10, y: a.y }] }), null, 'too short a run is not worth it');
  const chase = visits.planChase({ visit: walking, now: 1, path: [a, b] });
  assert.ok(chase.chase && !chase.rising && chase.speed === visits.RUN_SPEED);
  assert.ok(Math.abs(chase.duration - (chase.lead + visits.pathLength([a, b]) / visits.RUN_SPEED)) < 1e-9);
  // Caught up: it sits a while, then walks on at its own pace.
  const sitting = visits.planNextLeg({ visit: chase, now: chase.start + chase.duration, network: WALK_NETWORK, edges, points, random: seeded(3) });
  assert.ok(sitting && sitting.sits && !sitting.chase);
  assert.ok(sitting.lead >= visits.SIT_SECONDS[0] && sitting.lead <= visits.SIT_SECONDS[1]);
  assert.equal(sitting.speed, visits.CRITTERS.puppy.speed);
  // Off again while sitting: it gets up first.
  const again = visits.planChase({ visit: sitting, now: sitting.start + 2, path: [sitting.path[0], b] });
  if (again) assert.ok(again.rising && again.lead === visits.RISE_SECONDS);
  // A change of outfit mid-run: the chase ends where it is, and the next leg is the sit.
  const mid = chase.start + chase.lead + 0.5, stopped = visits.stopChase(chase, mid);
  assert.ok(Math.abs(stopped.start + stopped.duration - mid) < 1e-9 && stopped.chase);
  const held = visits.visitPose(stopped, mid + 3), there = visits.visitPose(chase, mid);
  assert.ok(Math.hypot(held.x - there.x, held.y - there.y) < 1e-6, 'stays where it stopped');
  const sitsDown = visits.planNextLeg({ visit: stopped, now: mid, network: WALK_NETWORK, edges, points, random: seeded(5) });
  assert.ok(sitsDown && sitsDown.sits && !sitsDown.chase);
  assert.equal(visits.stopChase(walking, 2), walking, 'only a run is stopped');
  // A walk after the sit is an ordinary one.
  const on = visits.planNextLeg({ visit: sitting, now: sitting.start + sitting.duration, network: WALK_NETWORK, edges, points, random: seeded(4) });
  assert.ok(on && !on.sits && !on.chase);
});

test('the puppy wears one painted look per outfit, one set at a time, and every look has its sheets', async () => {
  const fs = await import('node:fs');
  const looks = load('../critters/puppyLooks');
  const of = (hat, collar, pendant) => looks.puppyLookOf({ hat, collar, pendant });
  assert.equal(looks.puppyLookOf(null), 'bare');
  assert.equal(of(null, null, null), 'bare');
  // Set 1: a cape carries its own clasp, so a pendant shows only without one.
  assert.equal(of('lilac-beret', null, null), 'hat');
  assert.equal(of(null, null, 'compass-star'), 'necklace');
  assert.equal(of('lilac-beret', null, 'compass-star'), 'hat-necklace');
  assert.equal(of(null, 'lilac-cape', 'compass-star'), 'cape');
  assert.equal(of('lilac-beret', 'lilac-cape', null), 'cape-hat');
  // Set 2: the flower sprig, the petal capelet and the crystal drop.
  assert.equal(of('flower-sprig', null, null), 'hat2');
  assert.equal(of(null, null, 'crystal-drop'), 'necklace2');
  assert.equal(of('flower-sprig', null, 'crystal-drop'), 'hat-necklace2');
  assert.equal(of('flower-sprig', 'petal-capelet', 'crystal-drop'), 'cape2-hat');
  // Mixed sets: the cape's set wins, else the hat's; the other set's piece is left off.
  assert.equal(of('flower-sprig', 'lilac-cape', null), 'cape');
  assert.equal(of('lilac-beret', 'petal-capelet', null), 'cape2');
  assert.equal(of('flower-sprig', null, 'compass-star'), 'hat2');
  for (const [name, look] of Object.entries(looks.PUPPY_LOOKS)) {
    for (const source of [look.source, look.run.source, look.rest.source]) {
      assert.ok(fs.existsSync(new URL(`../${source.replace('@/', '')}`, import.meta.url)), `${name}: ${source}`);
    }
  }
  // Every clip can carry a step on into every other.
  for (const [from, to] of Object.entries(looks.MATCHING_FRAME))
    for (const [clip, frames] of Object.entries(to)) assert.equal(frames.length, Object.values(looks.PUPPY_LOOKS).find(l => l.clip === from).count, `${from} -> ${clip}`);
});

test('a tapped puppy sits where it is until let go, then gets up and walks on along its path', () => {
  const nodes = WALK_NETWORK.nodes, edge = edges[0];
  const a = nodes[edge.a], b = nodes[edge.b];
  const walking = { key: 1, id: 'puppy', path: [a, b], start: 0, lead: 0, fadeIn: false, walked: 5,
    speed: visits.CRITTERS.puppy.speed, rhythm: visits.RHYTHMS.puppy, duration: visits.travelSeconds(visits.pathLength([a, b]) / visits.CRITTERS.puppy.speed, visits.RHYTHMS.puppy) };
  const now = 1.5, there = visits.visitPose(walking, now);
  const held = visits.holdVisit(walking, now);
  assert.ok(held.held && held.sits && !held.chase && held.lead === visits.HOLD_SECONDS);
  assert.equal(visits.holdVisit(held, now + 1), held, 'holding twice changes nothing');
  for (const t of [now, now + 30, now + 600]) {
    const pose = visits.visitPose(held, t);
    assert.ok(Math.hypot(pose.x - there.x, pose.y - there.y) < 1e-6, 'stays where it was tapped');
  }
  assert.equal(Math.sign(visits.visitPose(held, now + 5).dx), Math.sign(there.dx), 'still faces the way it went');
  assert.ok(Math.abs(held.walked - (walking.walked + visits.visitDistance(walking, now))) < 1e-9, 'its stride carries on');
  assert.deepEqual(plain(held.path.at(-1)), plain(b), 'the rest of its path is kept');
  // Let go a while later: it gets up (rise seconds) and walks the rest of the way.
  const released = visits.releaseVisit(held, now + 20, 1.3, 1.25);
  assert.ok(!released.held && Math.abs(released.lead - (20 + 1.25)) < 1e-9);
  assert.ok(Math.abs(released.start + released.duration - (now + 21.25 + (held.duration - held.lead))) < 1e-9);
  const end = visits.visitPose(released, released.start + released.duration + 1);
  assert.ok(Math.hypot(end.x - b.x, end.y - b.y) < 1e-6);
  // Let go at once: it still finishes sitting down before it gets up.
  assert.ok(Math.abs(visits.releaseVisit(held, now + 0.2, 1.3, 1.25).lead - 2.55) < 1e-9);
  assert.equal(visits.releaseVisit(walking, now, 1, 1), walking, 'only a held pet is let go');
  // Tapped at the end of a leg, it sits on the path point it reached, and the next leg starts there.
  const done = visits.holdVisit(walking, walking.duration + 2);
  const next = visits.planNextLeg({ visit: visits.releaseVisit(done, walking.duration + 4, 1.3, 1.25), now: walking.duration + 9, network: WALK_NETWORK, edges, points, random: seeded(7) });
  assert.ok(next && Math.hypot(next.path[0].x - b.x, next.path[0].y - b.y) < 1e-6);
  // Sitting already (after a chase): it simply sits on.
  const sitting = { ...walking, sits: true, lead: 10, duration: 10 + walking.duration };
  const still = visits.holdVisit(sitting, 4);
  assert.ok(still.held && still.start === sitting.start && still.lead === 4 + visits.HOLD_SECONDS);
});

test('the camera comes near a tapped pet and nearer to dress it, with room for the menu, and never moves away', () => {
  const ring = load('../critters/petRing'), bounds = load('../rendering/gardenWorldBounds'), size = 113;
  for (const [width, height] of [[375, 812], [844, 390], [820, 1180], [1440, 900]]) {
    const fit = Math.min(width / 2400, height / 1800), baseX = (width - 2400 * fit) / 2, baseY = (height - 1800 * fit) / 2;
    const min = bounds.constrainGardenCamera(width, height, fit, baseX, baseY, 0, 0, 1).minimumZoom, limits = { min, max: Math.max(3, min * 3) };
    for (const at of [{ x: 1200, y: 700 }, { x: 300, y: 1500 }, { x: 2271, y: 1323 }]) {
      const near = {};
      for (const nearness of ['ring', 'dress']) {
        const want = ring.petCloseUp(at, size, nearness, { width, height, fit, baseX, baseY, zoom: min, limits });
        const to = bounds.constrainGardenCamera(width, height, fit, baseX, baseY, want.x, want.y, want.zoom), scale = fit * to.zoom;
        assert.ok(to.zoom >= min && to.zoom <= limits.max + 1e-9);
        const pet = { x: baseX + to.x + at.x * scale, y: baseY + to.y + at.y * scale, body: size * scale };
        assert.ok(pet.x > 20 && pet.x < width - 20 && pet.y > 60 && pet.y < height, `${width}x${height} ${JSON.stringify(pet)}`);
        const layout = ring.ringLayout(pet, { width, height }, nearness === 'dress'), edge = ring.ringPoint(layout, layout.outer, 0);
        assert.ok(edge.x >= 0 && edge.x <= width);
        near[nearness] = pet.body;
      }
      assert.ok(near.ring > size * fit * min * 1.3, 'clearly larger than in the whole view');
      assert.ok(near.dress > near.ring);
      // Already nearer than that: it stays as near as it was.
      assert.equal(ring.petCloseUp(at, size, 'ring', { width, height, fit, baseX, baseY, zoom: limits.max, limits }).zoom, limits.max);
    }
  }
});

test('the pet menu ignores presses until it shows, so the touch that opened it cannot close it', () => {
  const menu = fs.readFileSync(new URL('../src/components/garden/critters/PetRingMenu.tsx', import.meta.url), 'utf8');
  const press = menu.slice(menu.indexOf('const onBackdrop'), menu.indexOf('const spot = ringSpot'));
  assert.match(press, /if \(playing \|\| !shown\) return;/);
  assert.doesNotMatch(press, /onClose/);
});

test('the pet ring is a 120° third of a ring beside the pet, whole on a phone screen', () => {
  const ring = load('../critters/petRing');
  const phone = { width: 375, height: 740 };
  for (const panel of [false, true]) {
    for (const pet of [{ x: 60, y: 400, body: 40 }, { x: 340, y: 300, body: 40 }, { x: 190, y: 90, body: 60 }, { x: 200, y: 720, body: 30 }]) {
      const layout = ring.ringLayout(pet, phone, panel);
      assert.equal(ring.RING_DEGREES, 120);
      assert.equal(ring.ringArc(layout).sweep, 120);
      assert.ok(layout.inner >= 54, 'room for the labels, beside the small dog too');
      // Its corners and its outer edge stay on screen, clear of the Garden's top buttons and tab bar.
      for (let t = -1; t <= 1; t += 0.25) for (const r of [layout.inner, layout.outer]) {
        const p = ring.ringPoint(layout, r, t);
        assert.ok(p.x >= 0 && p.x <= phone.width, `x ${p.x}`);
        assert.ok(p.y >= ring.TOP_CLEAR - 1e-9 && p.y <= phone.height - ring.BOTTOM_CLEAR + 1e-9, `y ${p.y}`);
      }
      // Top to bottom: feed, pat, dress up.
      const spot = t => { const p = ring.ringPoint(layout, (layout.inner + layout.outer) / 2, t); return ring.ringSpot(layout, p.x, p.y); };
      assert.deepEqual([spot(-0.7).segment, spot(0).segment, spot(0.7).segment], [0, 1, 2]);
      assert.equal(ring.RING_ACTIONS.join(), 'feed,pat,dress');
      assert.equal(ring.ringSpot(layout, layout.cx, layout.cy), null, 'the pet itself is not part of the ring');
      assert.equal(ring.ringSpot(layout, layout.cx - layout.side * layout.outer * 0.8, layout.cy), null, 'nor the other side');
    }
  }
  // Room to its right: it opens to the right; at the right edge, to the left.
  // A press without a position (keyboard) is outside the ring, never an unknown segment.
  assert.equal(ring.ringSpot(ring.ringLayout({ x: 200, y: 400, body: 40 }, phone), undefined, undefined), null);
  assert.equal(ring.ringSpot(ring.ringLayout({ x: 200, y: 400, body: 40 }, phone), NaN, 400), null);
  assert.equal(ring.ringLayout({ x: 60, y: 400, body: 40 }, phone).side, 1);
  assert.equal(ring.ringLayout({ x: 340, y: 400, body: 40 }, phone).side, -1);
  const left = ring.ringLayout({ x: 340, y: 400, body: 40 }, phone), up = ring.ringPoint(left, left.outer, -1);
  assert.ok(up.y < left.cy && up.x < left.cx, 'on the left it still runs from top to bottom');
});

test('the wardrobe shows every piece, sends the whole outfit, and only opened pieces can be chosen', () => {
  const ring = load('../critters/petRing');
  const piece = (id, row, unlocked = true) => ({ id, row, collection: 'c', name: id, unlocked, unlockedAtLevel: unlocked ? 4 : null });
  const pieces = [piece('lilac-beret', 'hat'), piece('flower-sprig', 'hat'), piece('lilac-cape', 'collar', false), piece('compass-star', 'pendant')];
  assert.deepEqual(ring.shelfOf(pieces, 'hat').map(p => p.id), ['lilac-beret', 'flower-sprig']);
  assert.equal(ring.shelfOf(pieces, 'collar').length, 1, 'a piece not opened yet still shows');
  const worn = { hat: null, collar: null, pendant: 'compass-star' };
  assert.deepEqual(plain(ring.outfitWith(worn, pieces[0])), { hat: 'lilac-beret', collar: null, pendant: 'compass-star' }, 'all three slots');
  assert.deepEqual(plain(ring.outfitWith(null, pieces[1])), { hat: 'flower-sprig', collar: null, pendant: null });
  assert.deepEqual(plain(ring.outfitWith(worn, pieces[3])), { hat: null, collar: null, pendant: null }, 'a worn piece comes off');
  assert.equal(ring.outfitWith(worn, pieces[2]), null, 'locked');
  assert.ok(ring.isWorn(worn, pieces[3]) && !ring.isWorn(worn, pieces[0]));
  // Worn but not shown: the other set's hat under a cape, and a pendant under any cape.
  assert.deepEqual([...ring.puppyHiddenPieces({ hat: 'flower-sprig', collar: 'lilac-cape', pendant: 'compass-star' })].sort(), ['compass-star', 'flower-sprig']);
  assert.deepEqual([...ring.puppyHiddenPieces({ hat: 'flower-sprig', collar: null, pendant: 'compass-star' })], ['compass-star']);
  assert.equal(ring.puppyHiddenPieces({ hat: 'lilac-beret', collar: null, pendant: 'compass-star' }).size, 0);
});

test('a holiday piece whose letter was opened is worn alone, in its own closet tab, and shows its painted look', async () => {
  const fs = await import('node:fs');
  const { HOLIDAY_WEAR } = await import('../../lib/garden-pets.js');
  const ring = load('../critters/petRing'), looks = load('../critters/puppyLooks'), icons = load('../critters/accessoryIcons').OWN_PIECE_ICONS;
  const { withHolidayWorn } = load('../../../services/gardenPets');
  const none = { hat: null, collar: null, pendant: null };
  const server = { accessories: [], outfits: { puppy: none, maltese: none },
    holidayPieces: { puppy: [{ id: 'holly-wreath', row: 'collar', name: 'x' }], maltese: [] }, holidayWorn: { puppy: 'holly-wreath', maltese: null } };
  const pets = withHolidayWorn(server);
  assert.deepEqual(plain(pets.outfits.puppy), { hat: null, collar: 'holly-wreath', pendant: null });
  assert.deepEqual(plain(pets.outfits.maltese), none);
  assert.equal(looks.puppyLookOf(pets.outfits.puppy), 'star');
  assert.equal(looks.malteseLookOfOutfit({ ...none, pendant: 'christmas-bell' }), 'bell');
  // The sets the two dogs share look the same on both.
  for (const [outfit, look] of [[{ ...none, collar: 'rose-garland' }, 'rose'], [{ ...none, collar: 'spring-cape' }, 'spring'], [{ ...none, hat: 'mooncake-clip' }, 'mooncake']])
    assert.deepEqual([looks.puppyLookOf(outfit), looks.malteseLookOfOutfit(outfit)], [look, look]);
  // The tab: the piece that came, and the other dog's still in its letter. An older server: no tab.
  assert.deepEqual(plain(ring.closetShelves(pets, 'puppy', 'en')), ['hat', 'collar', 'pendant', 'holiday']);
  const shelf = (pet, locale) => ring.closetShelf(pets, 'holiday', pet, locale), christmas = item => item.holiday === 'christmas';
  assert.deepEqual(plain(shelf('puppy', 'en').map(item => item.id)), ['holly-wreath', 'rose-garland', 'spring-cape', 'mooncake-clip'], 'what was collected first, then in calendar order');
  const star = shelf('puppy', 'zh-Hans').find(christmas), bell = shelf('maltese', 'en').find(christmas);
  assert.deepEqual([star.id, star.name, star.unlocked, star.row], ['holly-wreath', '圣诞星星', true, 'collar']);
  assert.deepEqual([bell.name, bell.unlocked, bell.holiday], ['Christmas Bell', false, 'christmas']);
  assert.deepEqual(plain(ring.closetShelves({ accessories: [], outfits: {} }, 'puppy', 'en')), ['hat', 'collar', 'pendant']);
  // On its own, both ways round.
  const hat = { id: 'flower-sprig', row: 'hat', unlocked: true };
  assert.deepEqual(plain(ring.outfitWith({ hat: 'flower-sprig', collar: null, pendant: 'crystal-drop' }, star)), { hat: null, collar: 'holly-wreath', pendant: null });
  assert.deepEqual(plain(ring.outfitWith(pets.outfits.puppy, hat)), { hat: 'flower-sprig', collar: null, pendant: null });
  assert.deepEqual(plain(ring.outfitWith(pets.outfits.puppy, star)), none);
  assert.equal(ring.outfitWith(none, bell), null, 'its letter first');
  assert.equal(ring.puppyHiddenPieces(pets.outfits.puppy).size, 0);
  // What the server lets a dog wear is what the app calls wearable, with the same names, a look and a picture.
  const { HOLIDAY_PIECES } = load('../../mailbox/holidayArt');
  assert.deepEqual(['puppy', 'maltese'].flatMap(pet => plain(HOLIDAY_PIECES.filter(item => item.petId === pet && item.wearable).map(item => [item.petId, item.id, item.name]))),
    Object.entries(HOLIDAY_WEAR).flatMap(([petId, pieces]) => pieces.map(piece => [petId, piece.id, { ...piece.name }])));
  for (const item of HOLIDAY_PIECES) {
    assert.ok(fs.existsSync(new URL(`../${item.art.replace('@/', '')}`, import.meta.url)), item.art);
    if (item.wearable) { assert.ok(icons[item.petId][item.id]); assert.ok((item.petId === 'puppy' ? looks.PUPPY_HOLIDAY_LOOKS : looks.MALTESE_HOLIDAY_LOOKS)[item.id]); }
  }
});

test('the star and the bell have a place to glow in every painted frame', () => {
  const looks = load('../critters/puppyLooks'), { LIGHT_POINTS } = load('../critters/holidayLightPoints');
  const star = looks.PUPPY_LOOKS.star;
  const cells = { star: { walk: [star.count, 418, 300], run: [star.run.count, 418, 300], rest: [star.rest.count, 418, 300] },
    bell: { walk: [48, 293, 220], run: [60, 395, 237], rest: [20, 293, 220] } };
  for (const [look, actions] of [['star', looks.PUPPY_ACTIONS.star], ['bell', looks.MALTESE_ACTIONS.bell]]) {
    for (const kind of ['eat', 'pat']) cells[look][kind] = [actions[kind].count, actions[kind].w, actions[kind].h];
    for (const [sheet, [count, w, h]] of Object.entries(cells[look])) {
      const points = LIGHT_POINTS[look][sheet];
      assert.equal(points.length, count * 2, `${look} ${sheet}`);
      for (let i = 0; i < count; i++) assert.ok(points[i * 2] > 0 && points[i * 2] < w && points[i * 2 + 1] > 0 && points[i * 2 + 1] < h, `${look} ${sheet} ${i}`);
    }
  }
});

test('every catalog piece has its wardrobe icon', async () => {
  const fs = await import('node:fs');
  const { PET_ACCESSORIES } = await import('../../lib/garden-pets.js');
  const icons = load('../critters/accessoryIcons').ACCESSORY_ICONS;
  assert.equal(Object.keys(icons).length, PET_ACCESSORIES.length);
  for (const { id } of PET_ACCESSORIES) {
    assert.ok(icons[id], id);
    assert.ok(fs.existsSync(new URL(`../${icons[id].replace('@/', '')}`, import.meta.url)), id);
  }
});

test('the Maltese comes only with the puppy and follows it, sitting beside it once close', () => {
  const random = seeded(3);
  assert.equal(visits.planFriendVisit({ key: 1, now: 0, active: [], network: WALK_NETWORK, edges, random }), null);
  const puppy = visits.planVisit({ key: 2, now: 0, active: [], network: WALK_NETWORK, edges, points, random: seeded(5), excluded: ['rabbit', 'hedgehog'] });
  assert.equal(puppy.id, 'puppy');
  const friend = visits.planFriendVisit({ key: 3, now: 0, active: [puppy], network: WALK_NETWORK, edges, random });
  assert.equal(friend.id, 'maltese');
  assert.equal(visits.planFriendVisit({ key: 4, now: 0, active: [puppy, friend], network: WALK_NETWORK, edges, random }), null);
  // Close by: it sits down facing the puppy.
  const here = { x: 100, y: 100 };
  const sit = visits.planFollow({ visit: friend, now: 10, here, leader: { x: 190, y: 100 }, path: null, random });
  assert.equal(sit.sits, true);
  assert.ok(sit.path[1].x > sit.path[0].x, 'faces the puppy');
  // Far: it goes a stretch of the way, stopping short of the puppy, faster when far behind.
  const far = visits.planFollow({ visit: friend, now: 10, here, leader: { x: 700, y: 100 }, path: [here, { x: 400, y: 100 }, { x: 700, y: 100 }], random });
  assert.equal(far.sits, false);
  assert.ok(visits.pathLength(far.path) <= 160 + 1e-6);
  assert.ok(far.speed > visits.CRITTERS.maltese.speed);
  // It stops short, never on top of the puppy.
  const end = far.path.at(-1);
  assert.ok(700 - end.x >= visits.APART, `stops ${700 - end.x} short`);
  // Too close: it steps aside first, then sits.
  const aside = visits.asideFrom(here, { x: 120, y: 100 }, () => true);
  assert.ok(Math.abs(aside.x - 120) >= visits.APART - 1e-6);
  const step = visits.planFollow({ visit: friend, now: 10, here, leader: { x: 120, y: 100 }, path: null, random, aside });
  assert.equal(step.sits, false);
  assert.deepEqual(step.path.at(-1), aside);
});

// Seen on 1.0.2: the puppy sat on the water between the May lawn and the tea courtyard. The spot it
// stepped aside to was dry, on the far bank, and it stopped halfway.
test('stepping aside never leaves a dog on the water', () => {
  const clear = (a, b) => safeSegment(a, b, isGardenGroundBlocked), spots = [];
  for (const edge of edges) {
    const a = WALK_NETWORK.nodes[edge.a], b = WALK_NETWORK.nodes[edge.b], length = Math.hypot(b.x - a.x, b.y - a.y);
    for (let s = 0; s < length; s += 20) spots.push({ x: a.x + (b.x - a.x) * s / length, y: a.y + (b.y - a.y) * s / length });
  }
  let close = 0, stuck = 0;
  for (const here of spots) for (const leader of spots) {
    const gap = Math.hypot(here.x - leader.x, here.y - leader.y);
    if (gap < 1 || gap >= visits.APART) continue;
    close++;
    const aside = visits.asideFrom(here, leader, clear);
    if (!aside) { stuck++; continue; }
    for (const id of ['puppy', 'maltese']) {
      const visit = { key: 1, id, path: [here, here], start: 0, duration: 1, speed: visits.CRITTERS[id].speed, rhythm: visits.RHYTHMS[id], lead: 0, fadeIn: false, walked: 0 };
      const step = visits.planFollow({ visit, now: 1, here, leader, path: null, random: () => 0.5, aside });
      const end = visits.visitPose(step, step.start + step.duration);
      assert.ok(!isGardenGroundBlocked(end), `${id} from ${here.x.toFixed()},${here.y.toFixed()} stops at ${end.x.toFixed()},${end.y.toFixed()}`);
    }
  }
  assert.ok(close > 1000, `${close} close pairs tried`);
  assert.ok(stuck / close < 0.01, `${stuck} of ${close} find no spot`);
});

test('the Maltese leads about seven walks in ten; a game of chase ends with the puppy catching up', () => {
  const random = seeded(11);
  let maltese = 0;
  for (let i = 0; i < 2000; i++) if (visits.pickLeader(random) === 'maltese') maltese++;
  assert.ok(Math.abs(maltese / 2000 - visits.MALTESE_LEADS) < 0.04, `${maltese / 2000}`);
  const puppy = visits.planVisit({ key: 2, now: 0, active: [], network: WALK_NETWORK, edges, points, random: seeded(5), excluded: ['rabbit', 'hedgehog'] });
  const friend = visits.planFriendVisit({ key: 3, now: 0, active: [puppy], network: WALK_NETWORK, edges, random });
  const dash = [{ x: 100, y: 100 }, { x: 300, y: 100 }], chase = [{ x: 60, y: 100 }, { x: 100, y: 100 }];
  const game = visits.planPlay({ maltese: friend, puppy, now: 50, dash, chase });
  assert.ok(game);
  assert.equal(game.maltese.play, true);
  assert.equal(game.puppy.chase, true);
  assert.ok(game.puppy.speed <= visits.RUN_SPEED + 1e-6);
  const stops = game.maltese.start + game.maltese.duration, caught = game.puppy.start + game.puppy.duration;
  assert.ok(Math.abs(caught - stops) < 0.6, `caught ${caught.toFixed(2)} vs stops ${stops.toFixed(2)}`);
  // Never through the Maltese: at every moment of the run it keeps at least a body length behind.
  // (They start close: it only waits until the Maltese is a body length ahead, and never closes in again.)
  let apart = false;
  for (let t = 50; t <= stops; t += 0.05) {
    const m = visits.visitPose(game.maltese, t), p = visits.visitPose(game.puppy, t), gap = Math.hypot(m.x - p.x, m.y - p.y);
    if (gap >= visits.APART) apart = true;
    if (apart) assert.ok(gap >= visits.APART - 1, `at ${t.toFixed(2)}: ${gap.toFixed(1)}`);
    else assert.equal(visits.visitDistance(game.puppy, t), 0, 'it waits while the Maltese is close');
  }
  assert.ok(apart);
  assert.ok(game.ends >= caught);
  // It pulls up beside the Maltese, not on top of it.
  const sat = game.puppy.path.at(-1), stopped = game.maltese.path.at(-1);
  assert.ok(Math.hypot(sat.x - stopped.x, sat.y - stopped.y) > 40);
  // A puppy on its ring menu (held) does not play.
  assert.equal(visits.planPlay({ maltese: friend, puppy: { ...puppy, held: true }, now: 50, dash, chase }), null);
});

test('pair scenes: the Maltese walks up beside the puppy, both stay for the clip, then it is over', () => {
  const random = seeded(4);
  const puppy = visits.planVisit({ key: 2, now: 0, active: [], network: WALK_NETWORK, edges, points, random: seeded(5), excluded: ['rabbit', 'hedgehog'] });
  const friend = visits.planFriendVisit({ key: 3, now: 0, active: [puppy], network: WALK_NETWORK, edges, random });
  for (const kind of ['tug', 'hug']) {
    const pAt = { x: 500, y: 400 }, mAt = { x: 620, y: 400 }, spot = { x: 500 + visits.SCENE_SPECS[kind].apart, y: 400 };
    const s = visits.planScene({ key: 9, kind, maltese: friend, puppy, now: 10, mAt, pAt, approach: [mAt, spot] });
    assert.ok(s);
    assert.equal(s.scene.dir, 1);
    const end = s.maltese.path.at(-1);
    assert.ok(Math.abs(end.x - spot.x) < 1, `${kind}: walks to its place`);
    assert.ok(s.maltese.start + s.maltese.duration <= s.scene.start, `${kind}: there before the clip`);
    assert.ok(s.puppy.start + s.puppy.duration >= s.scene.end, `${kind}: the puppy stays for it`);
    assert.equal(visits.sceneShown(s.scene, s.scene.start + 1), 1);
    assert.equal(visits.sceneShown(s.scene, s.scene.end + 0.1), 0);
  }
  // The puppy can run and the Maltese chase it.
  const g = visits.planPlay({ maltese: friend, puppy, now: 50, dash: [{ x: 100, y: 100 }, { x: 320, y: 100 }], chase: [{ x: 60, y: 100 }, { x: 100, y: 100 }], runner: 'puppy' });
  assert.ok(g);
  assert.equal(g.puppy.chase, true);
  assert.equal(g.maltese.running, true);
});

test('the puppy eats and is patted in every look: each has both painted sheets, on the sit cells', async () => {
  const fs = await import('node:fs');
  const looks = load('../critters/puppyLooks');
  for (const look of Object.keys(looks.PUPPY_LOOKS)) {
    const actions = looks.PUPPY_ACTIONS[look];
    assert.ok(actions, `${look} has eat and pat`);
    for (const kind of ['eat', 'pat']) {
      const frames = actions[kind];
      assert.ok(fs.existsSync(new URL(`../${frames.source.replace('@/', '')}`, import.meta.url)), `${look} ${kind}: ${frames.source}`);
      assert.equal(frames.anchorX, 209, 'the clip lies over the sitting puppy');
      assert.ok(looks.actionSeconds(frames) > 5 && looks.actionSeconds(frames) < 7);
    }
  }
});

test('the Maltese eats and is patted in every look: each has both painted sheets, on its sit cells', async () => {
  const fs = await import('node:fs');
  const looks = load('../critters/puppyLooks');
  const all = ['bare', 'hat', 'necklace', 'hat-necklace', 'cape', 'cape-hat', 'cape-necklace', 'petal',
    'noble-hat', 'noble-necklace', 'noble-hat-necklace', 'noble-cape', 'noble', 'bell', 'rose', 'spring', 'mooncake'];
  assert.deepEqual(Object.keys(looks.MALTESE_ACTIONS).sort(), [...all].sort());
  for (const look of all) {
    for (const kind of ['eat', 'pat']) {
      const frames = looks.MALTESE_ACTIONS[look][kind];
      assert.ok(fs.existsSync(new URL(`../${frames.source.replace('@/', '')}`, import.meta.url)), `${look} ${kind}: ${frames.source}`);
      // The sit cell's centre (146.5 of its 293, crop from video x 190, scale 220 / 690) in a cell
      // cut from video x 110.
      assert.ok(Math.abs(frames.anchorX - (146.5 + 80 * 220 / 690)) < 0.5, 'the clip lies over the sitting Maltese');
      assert.ok(looks.actionSeconds(frames) > 5 && looks.actionSeconds(frames) < 7);
    }
  }
});
test('the Maltese walks, sits and runs in every look, about half the puppy\'s size', async () => {
  const fs = await import('node:fs');
  const source = fs.readFileSync(new URL('../src/components/garden/critters/GardenCritters.tsx', import.meta.url), 'utf8');
  const block = source.slice(source.indexOf('const MALTESE_LOOKS'), source.indexOf('const ART:'));
  for (const look of ['bare', 'hat', 'necklace', 'hat-necklace', 'cape', 'cape-hat', 'cape-necklace', 'petal', 'noble', 'bell', 'rose', 'spring', 'mooncake']) {
    const at = block.search(new RegExp(`\\n  '?${look}'?: `));
    assert.ok(at >= 0, `${look} is drawn`);
    const sheets = [...block.slice(at).matchAll(/require\('@\/(assets\/garden\/critters\/[^']+)'\)/g)].slice(0, 3).map(m => m[1]);
    assert.equal(sheets.length, 3, `${look}: walk, sit and run`);
    for (const sheet of sheets) assert.ok(fs.existsSync(new URL(`../${sheet}`, import.meta.url)), sheet);
  }
  const ratio = visits.CRITTERS.maltese.size / visits.CRITTERS.puppy.size;
  assert.ok(ratio > 0.4 && ratio < 0.5, `${ratio}`);
});

test('the Maltese wears the kinds of piece its friend wears: hat, necklace, cape, any of them together', () => {
  const { malteseLookOf, malteseLookOfOutfit, PUPPY_LOOKS } = load('../critters/puppyLooks');
  const outfit = (hat, collar, pendant) => ({ hat, collar, pendant });
  assert.equal(malteseLookOfOutfit(null), 'bare');
  assert.equal(malteseLookOfOutfit(outfit(null, null, null)), 'bare');
  assert.equal(malteseLookOfOutfit(outfit('flower-sprig', null, null)), 'hat');
  assert.equal(malteseLookOfOutfit(outfit(null, null, 'crystal-drop')), 'necklace');
  assert.equal(malteseLookOfOutfit(outfit('a', null, 'b')), 'hat-necklace');
  assert.equal(malteseLookOfOutfit(outfit(null, 'petal-capelet', null)), 'cape');
  assert.equal(malteseLookOfOutfit(outfit('a', 'b', null)), 'cape-hat');
  assert.equal(malteseLookOfOutfit(outfit(null, 'b', 'c')), 'cape-necklace');
  assert.equal(malteseLookOfOutfit(outfit('a', 'b', 'c')), 'petal');
  // Its Noble set, piece by piece; the capelet carries its own clasp.
  assert.equal(malteseLookOfOutfit(outfit('golden-circlet', null, null)), 'noble-hat');
  assert.equal(malteseLookOfOutfit(outfit(null, null, 'crystal-spire')), 'noble-necklace');
  assert.equal(malteseLookOfOutfit(outfit('golden-circlet', null, 'crystal-spire')), 'noble-hat-necklace');
  assert.equal(malteseLookOfOutfit(outfit(null, 'midnight-cape', 'crystal-spire')), 'noble-cape');
  assert.equal(malteseLookOfOutfit(outfit('golden-circlet', 'midnight-cape', 'crystal-spire')), 'noble');
  // One set at a time: the cape's set wins, else the hat's.
  assert.equal(malteseLookOfOutfit(outfit('flower-sprig', 'midnight-cape', null)), 'noble-cape');
  assert.equal(malteseLookOfOutfit(outfit('golden-circlet', 'petal-capelet', null)), 'cape');
  assert.equal(malteseLookOfOutfit(outfit('golden-circlet', null, 'crystal-drop')), 'noble-hat');
  // From a puppy look alone (the preview), what the puppy shows: its cape hides a necklace.
  const expected = { bare: 'bare', hat: 'hat', hat2: 'hat', necklace: 'necklace', necklace2: 'necklace', 'hat-necklace': 'hat-necklace',
    'hat-necklace2': 'hat-necklace', cape: 'cape', 'cape-hat': 'cape-hat', cape2: 'cape', 'cape2-hat': 'cape-hat', star: 'bell',
    rose: 'rose', spring: 'spring', mooncake: 'mooncake' };
  assert.deepEqual(Object.keys(expected).sort(), Object.keys(PUPPY_LOOKS).sort());
  for (const [look, maltese] of Object.entries(expected)) assert.equal(malteseLookOf(look), maltese, look);
});

test('a new outfit stops a game: both sit down where they are, out of their run, then walk on', () => {
  const puppy = visits.planVisit({ key: 2, now: 0, active: [], network: WALK_NETWORK, edges, points, random: seeded(5), excluded: ['rabbit', 'hedgehog'] });
  const friend = visits.planFriendVisit({ key: 3, now: 0, active: [puppy], network: WALK_NETWORK, edges, random: seeded(11) });
  const game = visits.planPlay({ maltese: friend, puppy, now: 50, dash: [{ x: 100, y: 100 }, { x: 300, y: 100 }], chase: [{ x: 60, y: 100 }, { x: 100, y: 100 }] });
  const now = game.maltese.start + 1.2;
  assert.ok(visits.isRunning(game.maltese, now) && visits.isRunning(game.puppy, now), 'both are in the game');
  for (const runner of [game.maltese, game.puppy]) {
    const at = visits.visitPose(runner, now);
    const sat = visits.sitDown(runner, now, 3.5);
    assert.equal(visits.isRunning(sat, now + 0.1), false, `${runner.id} is no longer running`);
    assert.equal(sat.sits, true); assert.equal(sat.held, false); assert.equal(sat.running, false); assert.equal(sat.play, false); assert.equal(sat.chase, false);
    const still = visits.visitPose(sat, now + 3);
    assert.ok(Math.hypot(still.x - at.x, still.y - at.y) < 1, `${runner.id} sits where it stopped`);
    assert.ok(sat.start + sat.duration >= now + 3.5, 'it sits a while, then walks on');
  }
  assert.equal(visits.isRunning(game.maltese, game.maltese.start + game.maltese.duration + 0.01), false, 'a run that is over is not running');
});

test('tapping the puppy holds its friend too: a running Maltese sits with it, not on its gallop', () => {
  const puppy = visits.planVisit({ key: 2, now: 0, active: [], network: WALK_NETWORK, edges, points, random: seeded(5), excluded: ['rabbit', 'hedgehog'] });
  const friend = visits.planFriendVisit({ key: 3, now: 0, active: [puppy], network: WALK_NETWORK, edges, random: seeded(11) });
  const game = visits.planPlay({ maltese: friend, puppy, now: 50, dash: [{ x: 100, y: 100 }, { x: 300, y: 100 }], chase: [{ x: 60, y: 100 }, { x: 100, y: 100 }] });
  const held = visits.holdVisit(game.maltese, game.maltese.start + 1);
  assert.equal(held.held, true); assert.equal(held.sits, true); assert.equal(held.running, false); assert.equal(held.play, false);
  const up = visits.releaseVisit(held, held.start + 10, 20 / 12, 19 / 12);
  assert.equal(up.held, false);
});

test('Xiaobai\'s closet holds its own pieces (light and Noble), named as its own; the puppy\'s holds every row', async () => {
  const ring = load('../critters/petRing');
  const accessories = [
    { id: 'flower-sprig', row: 'hat', collection: 'light', name: 'Flower Sprig', unlocked: true, unlockedAtLevel: 4 },
    { id: 'lilac-beret', row: 'hat', collection: 'light', name: 'Lilac Beret', unlocked: true, unlockedAtLevel: 4 },
    { id: 'petal-capelet', row: 'collar', collection: 'light', name: 'Petal Capelet', unlocked: false, unlockedAtLevel: null },
    { id: 'lilac-cape', row: 'collar', collection: 'light', name: 'Lilac Cape', unlocked: false, unlockedAtLevel: null },
    { id: 'crystal-drop', row: 'pendant', collection: 'light', name: 'Crystal Drop', unlocked: true, unlockedAtLevel: 9 },
  ];
  assert.deepEqual(ring.petShelf(accessories, 'hat', 'maltese', 'zh-Hans').map(p => [p.id, p.name, p.unlocked]), [['flower-sprig', '小花夹', true]]);
  assert.deepEqual(ring.petShelf(accessories, 'collar', 'maltese', 'en').map(p => [p.id, p.name, p.unlocked]), [['petal-capelet', 'Lilac Capelet', false]], 'still locked until it opens');
  assert.deepEqual(ring.petShelf(accessories, 'pendant', 'maltese', 'en').map(p => p.name), ['Pink Bow']);
  // The golden puppy too has only its own two per shelf now (its set 2, then set 1), never the rest of the catalog.
  assert.deepEqual(ring.petShelf(accessories, 'hat', 'puppy', 'en').map(p => p.id), ['flower-sprig']);
  assert.deepEqual(ring.petShelf([...accessories, { id: 'golden-circlet', row: 'hat', collection: 'noble', name: 'Golden Circlet', unlocked: true, unlockedAtLevel: 16 }], 'hat', 'puppy', 'zh-Hans').map(p => [p.id, p.name]),
    [['flower-sprig', '鬓边花枝'], ['golden-circlet', '金叶头环']]);
  // Its pieces are the ones the server lets it wear (lib/garden-pets.js PET_OWN_PIECES), light then Noble.
  const { PET_OWN_PIECES: server } = await import('../../lib/garden-pets.js');
  // Each pet's pieces open on their own (the server's petPieces): one the other pet has stays locked here.
  const both = { accessories: [{ id: 'flower-sprig', row: 'hat', collection: 'light', name: 'Flower Sprig', unlocked: true, unlockedAtLevel: 4 }],
    petPieces: { puppy: { 'flower-sprig': null }, maltese: { 'flower-sprig': 4 } } };
  assert.deepEqual(plain(ring.forPet(both, 'puppy').map(p => [p.id, p.unlocked])), [['flower-sprig', false]]);
  assert.deepEqual(plain(ring.forPet(both, 'maltese').map(p => [p.id, p.unlocked, p.unlockedAtLevel])), [['flower-sprig', true, 4]]);
  assert.deepEqual(plain(ring.forPet({ accessories: both.accessories }, 'puppy').map(p => p.unlocked)), [true], 'an older server: one flag for both');
  for (const pet of ['puppy', 'maltese']) assert.deepEqual(plain(Object.fromEntries(Object.entries(ring.PET_OWN_PIECES[pet]).map(([slot, pieces]) => [slot, pieces.map(piece => piece.id)]))),
    plain(server[pet]), `${pet}: the closet shows exactly what the server lets it wear`);
  const withNoble = [...accessories, { id: 'golden-circlet', row: 'hat', collection: 'noble', name: 'Golden Circlet', unlocked: false, unlockedAtLevel: null }];
  assert.deepEqual(ring.petShelf(withNoble, 'hat', 'maltese', 'zh-Hans').map(p => [p.id, p.name]), [['flower-sprig', '小花夹'], ['golden-circlet', '紫藤金叶头饰']]);
  // Worn but not shown: the other set's pieces, and a pendant under the Noble capelet (it has its own clasp).
  assert.deepEqual([...ring.malteseHiddenPieces({ hat: 'flower-sprig', collar: 'midnight-cape', pendant: 'crystal-spire' })].sort(), ['crystal-spire', 'flower-sprig']);
  assert.equal(ring.malteseHiddenPieces({ hat: 'flower-sprig', collar: 'petal-capelet', pendant: 'crystal-drop' }).size, 0);
});

test('a locked piece says the level it opens at; pieces show their set (花间 / 星夜) and each dog\'s own name', () => {
  const ring = load('../critters/petRing');
  const both = { accessories: [{ id: 'crystal-drop', row: 'pendant', collection: 'light', name: 'Crystal Drop', unlocked: false, unlockedAtLevel: null }],
    petPieces: { puppy: { 'crystal-drop': null }, maltese: { 'crystal-drop': null } }, pieceLevels: { puppy: { 'crystal-drop': 9 }, maltese: { 'crystal-drop': 12 } } };
  assert.deepEqual(plain(ring.forPet(both, 'puppy').map(p => [p.unlocked, p.opensAtLevel])), [[false, 9]]);
  assert.deepEqual(plain(ring.forPet(both, 'maltese').map(p => p.opensAtLevel)), [12], 'each dog opens its pieces on its own');
  assert.deepEqual(plain(ring.forPet({ accessories: both.accessories, petPieces: both.petPieces }, 'puppy').map(p => p.opensAtLevel)), [null], 'an older server: no level shown');
  assert.equal(ring.pieceSetName('light', 'zh-Hans'), '花间');
  assert.equal(ring.pieceSetName('noble', 'en'), 'Starlit');
  assert.equal(ring.pieceSetName('unknown', 'en'), null);
  assert.equal(ring.ownPieceName('maltese', 'crystal-drop', 'zh-Hans'), '粉色蝴蝶结');
  assert.equal(ring.ownPieceName('puppy', 'crystal-drop', 'zh-Hans'), '水晶坠');
  assert.equal(ring.ownPieceName('puppy', 'lilac-beret', 'en'), null);
});

test('the Silktail Fox trails silk and blossoms while it runs, draws them back in, and rests without them', () => {
  const trail = load('../critters/foxTrail');
  const path = [{ x: 1200, y: 982 }, { x: 1334, y: 963 }, { x: 1430, y: 896 }, { x: 1300, y: 860 }];
  const speed = visits.CRITTERS.silktail.speed, lead = 12;
  const length = path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - path[i].x, p.y - path[i].y), 0);
  const visit = { key: 1, id: 'silktail', path, start: 5, lead, duration: lead + length / speed, speed, rhythm: { cycle: 0, moving: 1 }, walked: 0, fadeIn: false };
  const end = visit.start + visit.duration;
  let last = null, most = 0;
  for (let now = visit.start + lead - 0.5; now < end + trail.GATHER; now += 1 / 60) {
    const { moved, left, silk } = trail.trailState(visit, now, Infinity);
    assert.ok(left >= 0 && left <= 1 && silk >= 0 && silk <= 1);
    const { points, textures } = trail.ribbonMesh(path, moved, left, now);
    assert.equal(points.length, textures.length);
    assert.equal(Math.max(...trail.RIBBON_TRIANGLES), points.length - 1, 'the triangles use every edge point and no other');
    assert.ok(points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
    // The middle of the silk flows: no node of it ever jumps from one frame to the next.
    const middle = points.filter((_, i) => i % 2 === 0).map((p, i) => ({ x: (p.x + points[i * 2 + 1].x) / 2, y: (p.y + points[i * 2 + 1].y) / 2 }));
    if (last) for (let i = 0; i < middle.length; i++) assert.ok(Math.hypot(middle[i].x - last[i].x, middle[i].y - last[i].y) < 9, `node ${i} at ${now}`);
    last = middle;
    let shown = 0;
    for (let i = 0; i < trail.BLOOMS; i++) {
      const b = trail.trailBloom(visit, moved, now, i);
      assert.ok(b.alpha >= 0 && b.alpha <= 1 && b.kind >= 0 && b.kind < 8 && Number.isFinite(b.x + b.y + b.angle + b.size));
      if (b.alpha > 0.05) shown++;
    }
    most = Math.max(most, shown);
  }
  assert.ok(most > 40, 'many blossoms, petals and lights at once');
  // Every one still showing is within reach of the Atlas (none is cut off before it has faded).
  const { moved } = trail.trailState(visit, end, Infinity);
  assert.ok(trail.trailBloom(visit, moved, end, trail.BLOOMS - 1).alpha < 0.05);
  // At rest nothing is worked out or drawn; a leg cut short lets its silk go from then on.
  assert.equal(trail.trailShows(visit, visit.start + 3, Infinity), false);
  assert.equal(trail.trailShows(visit, end - 1, Infinity), true);
  assert.equal(trail.trailShows(visit, end + 5, Infinity), false);
  assert.ok(trail.trailState(visit, end - 0.5 + trail.GATHER, end - 0.5).left < 1e-6);
});

test('the Fairy steps aside when she hides the pet that was tapped, and stays where she is when she does not', () => {
  const { stepAside } = load('../critters/petRing'), { WALK_NETWORK } = load('../fairy/walkNetwork');
  const pet = { x: 500, y: 500, size: 113 }, points = [{ x: 520, y: 470 }, { x: 690, y: 480 }, { x: 900, y: 500 }];
  assert.deepEqual(plain(stepAside({ x: 490, y: 480 }, pet, points)), { x: 690, y: 480 }, 'to the nearest point that is clear');
  assert.equal(stepAside({ x: 700, y: 500 }, pet, points), null);
  assert.equal(stepAside({ x: 500, y: 360 }, pet, points), null, 'behind it, her feet above its head');
  assert.deepEqual(plain(stepAside({ x: 700, y: 500 }, pet, points, true)), { x: 690, y: 480 }, 'still walking there');
  assert.equal(stepAside({ x: 490, y: 480 }, pet, [points[0]]), null);
  // Everywhere on the paths there is a clear point a few steps away.
  for (const node of WALK_NETWORK.nodes) {
    const to = stepAside(node, { ...node, size: 113 }, WALK_NETWORK.nodes);
    assert.ok(to && Math.hypot(to.x - node.x, to.y - node.y) < 420, `${node.id}`);
  }
});

test('a pet never turns see-through while a clip fades in or out over it', () => {
  const { underClip } = load('../critters/critterVisits');
  assert.deepEqual([underClip(0), underClip(1)], [1, 0]);
  for (let shown = 0; shown <= 1; shown += 0.01) {
    const covered = 1 - (1 - shown) * (1 - underClip(shown));
    assert.ok(covered > 0.93, `${shown.toFixed(2)}: ${covered.toFixed(2)}`);
  }
});

test('the pet menu can always be closed: its button is clear of the status bar and of the ring', () => {
  const ring = load('../critters/petRing'), { width, height } = ring.CLOSE_SIZE;
  // An Android phone held sideways and upright (its bar 45 high), an iPhone upright.
  for (const [view, safeTop] of [[{ width: 800, height: 360 }, 45], [{ width: 360, height: 800 }, 45], [{ width: 393, height: 852 }, 59]]) {
    for (const body of [40, 108]) for (let x = 120; x < view.width - 120; x += 40) for (let y = 60; y < view.height - 60; y += 40) {
      const layout = ring.ringLayout({ x, y, body }, view), at = ring.closeSpot(layout, view, safeTop);
      assert.ok(at.top >= safeTop && at.left >= 8 && at.left + width <= view.width - 8, `${x},${y}`);
      for (let i = 0; i <= 6; i++) for (let j = 0; j <= 3; j++)
        assert.equal(ring.ringSpot(layout, at.left + width * i / 6, at.top + height * j / 3), null, `${view.width}: ${x},${y}, side ${layout.side}`);
    }
  }
  // Where there is room above, as on an iPhone held sideways, it stays there.
  const layout = ring.ringLayout({ x: 400, y: 200, body: 108 }, { width: 844, height: 390 });
  assert.ok(ring.closeSpot(layout, { width: 844, height: 390 }, 0).top < ring.ringPoint(layout, layout.outer, -1).y - 30);
});
