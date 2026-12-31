import SHEET from './feelingSheet.json';

/**
 * How the 18 feelings AI can read in an Event move around its flower. Every small thing is a cell of one painted sheet
 * (scripts/flower-feelings/paintSheet.mjs), and this file only says where each is at a given second, so the whole
 * Garden's feelings are drawn in one go (FlowerFeelings.tsx). Lengths are parts of the flower's drawn width; 0,0 is
 * where it stands, up is negative, and `tall` is its height.
 */
export type FeelingCell = keyof typeof SHEET.cells;
/** Behind the flower, in front of it, or circling it and so now one, now the other. */
export type FeelingSide = 'behind' | 'front' | 'both';
export interface FeelingPart { cell: FeelingCell; side: FeelingSide }

// The keys are lib/flower-variant-config.js SECONDARY_FLOWER_MODIFIERS.
export const FEELINGS = ['joy', 'caring', 'curiosity', 'surprise', 'optimism', 'confusion', 'amusement', 'excitement', 'admiration', 'gratitude',
  'love', 'sadness', 'disappointment', 'remorse', 'anger', 'annoyance', 'disgust', 'fear'] as const;
export type Feeling = typeof FEELINGS[number];
export const feelingKind = (feeling: Feeling) => FEELINGS.indexOf(feeling);
/**
 * The feelings shown around a flower in the Garden: at most two, the strongest first. They come from `secondaryEmotions`,
 * which only the owner ever receives (services/garden.ts): a visiting friend sees the plain flower.
 */
export const flowerFeelings = (emotions: readonly string[] | undefined): Feeling[] =>
  [...new Set(emotions ?? [])].filter((emotion): emotion is Feeling => (FEELINGS as readonly string[]).includes(emotion)).slice(0, 2);

const many = (count: number, make: (j: number) => FeelingPart) => Array.from({ length: count }, (_, j) => make(j));
const mixed = (cell: FeelingCell) => (j: number): FeelingPart => ({ cell, side: j % 3 === 1 ? 'behind' : 'front' });
const TRAIL = 9, SPARKS = 5, WANDER = 16, THREAD = 84, MOTES = 7;
/** What each feeling is made of. Where fewer can be shown, the last are left out: what makes it itself comes first. */
const PARTS: Readonly<Record<Feeling, readonly FeelingPart[]>> = {
  joy: [{ cell: 'sun', side: 'behind' }, ...many(12, mixed('gold'))],
  caring: [{ cell: 'halo', side: 'behind' }, { cell: 'moon', side: 'behind' }, ...many(9, () => ({ cell: 'flake', side: 'front' }))],
  curiosity: many(SPARKS * TRAIL, j => ({ cell: j % TRAIL ? 'gold' : 'star', side: 'both' })),
  surprise: [...many(3, j => ({ cell: 'meteor', side: j === 1 ? 'front' : 'behind' } as FeelingPart)), ...many(8, () => ({ cell: 'star', side: 'behind' }))],
  optimism: [{ cell: 'bow', side: 'behind' }, ...many(10, j => ({ cell: j % 2 ? 'gold' : 'flake', side: 'front' } as FeelingPart))],
  confusion: [...many(6, j => ({ cell: 'fog', side: j % 2 ? 'behind' : 'front' } as FeelingPart)), ...many(WANDER, () => ({ cell: 'gold', side: 'both' }))],
  amusement: many(14, mixed('bubble')),
  excitement: many(5, j => ({ cell: j % 2 ? 'burstEmber' : 'burstGold', side: j % 3 === 2 ? 'front' : 'behind' } as FeelingPart)),
  admiration: [...many(33, j => ({ cell: (['auroraGreen', 'auroraBlue', 'auroraViolet'] as const)[j % 3], side: 'behind' } as FeelingPart)), ...many(6, () => ({ cell: 'star', side: 'front' }))],
  gratitude: many(7, j => ({ cell: 'lantern', side: j % 3 === 0 ? 'front' : 'behind' } as FeelingPart)),
  love: many(11, () => ({ cell: 'petal', side: 'both' })),
  sadness: [...many(24, mixed('rain')), ...many(5, () => ({ cell: 'ring', side: 'front' }))],
  disappointment: many(6, j => ({ cell: 'feather', side: j % 3 === 1 ? 'behind' : 'front' } as FeelingPart)),
  remorse: [...many(13, () => ({ cell: 'pale', side: 'front' })), { cell: 'flake', side: 'front' }],
  anger: many(24, mixed('ember')),
  annoyance: many(THREAD, () => ({ cell: 'thread', side: 'both' })),
  disgust: [{ cell: 'dome', side: 'front' }, ...many(MOTES, () => ({ cell: 'smut', side: 'front' } as FeelingPart)), ...many(MOTES, () => ({ cell: 'star', side: 'front' } as FeelingPart))],
  fear: [{ cell: 'gold', side: 'front' }, { cell: 'halo', side: 'front' }, ...many(11, () => ({ cell: 'shade', side: 'behind' } as FeelingPart)), { cell: 'ring', side: 'front' }],
};
/** Broken into fewer pieces these would come apart, so they are shown whole or not at all. */
const WHOLE: ReadonlySet<Feeling> = new Set(['annoyance', 'curiosity', 'confusion', 'admiration', 'disgust', 'fear', 'love', 'caring', 'optimism']);
export const feelingParts = (feeling: Feeling, share = 1) => share >= 1 || WHOLE.has(feeling) ? PARTS[feeling]
  : PARTS[feeling].slice(0, Math.max(4, Math.round(PARTS[feeling].length * share)));

/** These carry no light of their own, so the night dims them. */
const UNLIT: ReadonlySet<FeelingCell> = new Set(['petal', 'pale', 'feather', 'smut', 'shade', 'fog', 'rain', 'ring', 'bubble']);
/** The sheet's cells as numbers: x, y, width, height on the sheet, and whether the cell is dimmed at night. */
const CELL_NAMES = Object.keys(SHEET.cells) as FeelingCell[];
export const CELLS = CELL_NAMES.map(name => [...SHEET.cells[name].map(n => n * SHEET.scale), UNLIT.has(name) ? 1 : 0]);
/** These move fast enough for the eye to follow frame by frame; the rest drift, and are placed every other frame, half of them
 * in each: the same to look at, and close to half the work on a slow phone. */
const QUICK: ReadonlySet<Feeling> = new Set(['surprise', 'excitement', 'sadness', 'anger', 'curiosity', 'fear']);
const QUICK_KINDS = FEELINGS.map(feeling => QUICK.has(feeling));
export function placedNow(kind: number, slot: number, turn: number) { 'worklet'; return QUICK_KINDS[kind] || slot % 2 === turn; }
/** Each feeling's parts as numbers, for the thread that paints: the cell and the side (0 behind, 1 in front, 2 both) in turn. */
const KINDS = FEELINGS.map(feeling => ({ whole: WHOLE.has(feeling),
  parts: PARTS[feeling].flatMap(part => [CELL_NAMES.indexOf(part.cell), part.side === 'behind' ? 0 : part.side === 'front' ? 1 : 2]) }));
function shownParts(kind: number, share: number) {
  'worklet';
  const all = KINDS[kind].parts.length / 2;
  return share >= 1 || KINDS[kind].whole ? all : Math.min(all, Math.max(4, Math.round(all * share)));
}

/** A flower whose feelings are drawn. `kinds` are its feelings as numbers, the strongest first. */
export interface FeelingFlower { x: number; y: number; width: number; tall: number; seed: number; kinds: number[] }
/** The part of the Garden in view while the camera rests, in world units, with a margin for the next drag. */
export interface FeelingView { x: number; y: number; halfWidth: number; halfHeight: number }
/** What each small thing takes in the list below. */
export const SLOT = 10;
export const feelingCost = (flowers: readonly FeelingFlower[]) => flowers.reduce((sum, flower) => sum + flower.kinds.reduce((n, kind) => n + shownParts(kind, 1), 0), 0);

/** Which flowers in view show their feelings, the nearest to its middle first. */
export function feelingsInView(flowers: readonly FeelingFlower[], view: FeelingView, most: number) {
  'worklet';
  const near: { at: number; away: number }[] = [];
  let all = 0;
  for (let i = 0; i < flowers.length; i++) {
    const flower = flowers[i], dx = Math.abs(flower.x - view.x) / view.halfWidth, dy = Math.abs(flower.y - flower.width * .5 - view.y) / view.halfHeight;
    if (dx > 1 || dy > 1) continue;
    near.push({ at: i, away: dx * dx + dy * dy });
    for (const kind of flower.kinds) all += shownParts(kind, 1);
  }
  near.sort((a, b) => a.away - b.away || a.at - b.at);
  // Many flowers in view are small on screen: each then shows fewer things, so more of them can show any.
  const share = all ? Math.min(1, Math.max(.4, most / all)) : 1, chosen: number[] = [];
  let left = most;
  for (const { at } of near) {
    let cost = 0;
    for (const kind of flowers[at].kinds) cost += shownParts(kind, share);
    if (cost > left) continue;
    left -= cost; chosen.push(at);
  }
  return { chosen, share };
}
/** Every small thing those flowers show, SLOT numbers each: cell, side, feeling, which one it is, seed, x, y, width, tall, strength.
 * The second feeling is a little smaller and softer than the first. */
export function feelingSlots(flowers: readonly FeelingFlower[], chosen: readonly number[], share: number) {
  'worklet';
  const slots: number[] = [];
  for (const at of chosen) {
    const flower = flowers[at];
    for (let n = 0; n < flower.kinds.length; n++) {
      const kind = flower.kinds[n], parts = KINDS[kind].parts, count = shownParts(kind, share), soft = n ? .88 : 1;
      for (let j = 0; j < count; j++) slots.push(parts[j * 2], parts[j * 2 + 1], kind, j, flower.seed + n * 11, flower.x, flower.y, flower.width * soft, flower.tall, soft);
    }
  }
  return slots;
}

/** How clearly something at (x, y), belonging to a flower standing at `ground`, shows past the Fairy whose feet are at `fairy`:
 * 0 where she stands in front of it, 1 away from her, and always 1 when the flower is in front of her. */
export function pastFairy(x: number, y: number, ground: number, fairy: { x: number; y: number }) {
  'worklet';
  return fairy.y > ground ? Math.min(1, Math.max(0, (Math.hypot((x - fairy.x) / 40, (y - fairy.y + 62) / 72) - .9) / .3)) : 1;
}

const TAU = Math.PI * 2;
function rnd(n: number) { 'worklet'; const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }
/** In and out again, once. */
function swell(u: number) { 'worklet'; return u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u); }
function clamp(v: number) { 'worklet'; return v < 0 ? 0 : v > 1 ? 1 : v; }
function smooth(v: number) { 'worklet'; const u = clamp(v); return u * u * (3 - 2 * u); }
// The thread of a restless mind: an easy ring that ties itself up and lets go again.
function threadX(a: number, knot: number) { 'worklet'; return .5 * Math.cos(a) * (1 - knot) + knot * (.38 * Math.sin(3 * a + 1) + .15 * Math.cos(5 * a)); }
function threadY(a: number, knot: number) { 'worklet'; return .12 * Math.sin(a) * (1 - knot) + knot * (.22 * Math.cos(4 * a) + .15 * Math.sin(5 * a + .6)); }

/** Set by `placeFeeling`: the middle, the cell's width, its turn, how clearly it shows, and whether it is in front now. */
export interface Placed { x: number; y: number; width: number; angle: number; alpha: number; front: boolean }

/** Where part `j` of a feeling is at second `t`. `seed` makes each flower its own. */
export function placeFeeling(kind: number, j: number, seed: number, t: number, tall: number, out: Placed) {
  'worklet';
  const s = seed + j * 7.31;
  let x = 0, y = 0, width = 0, angle = 0, alpha = 0, front = true;
  switch (kind) {
    case 0: { // joy: a small sun comes up from behind the flower, and its light rises like dust
      if (!j) {
        const u = (t / 24 + rnd(seed)) % 1, up = smooth(u / .24) * (1 - smooth((u - .82) / .18));
        x = -.27 + .015 * Math.sin(t * .35); y = -tall * .5 - up * (tall * .5 + .05) + Math.sin(t * .8) * .012; width = .76 + .03 * Math.sin(t * 1.1); angle = t * .09; alpha = .55 + .45 * up;
      } else {
        const v = t / (5 + rnd(s) * 3) + rnd(s + 1), u = v % 1;
        x = (rnd(s + 2) - .5) * .95 + Math.sin(t * .8 + s) * .04 * u; y = -tall * (.35 + .4 * rnd(s + 3)) - u * .45; width = .1 + rnd(s + 4) * .09; alpha = swell(u);
      }
      break;
    }
    case 1: { // caring: the moon comes up from behind the flower and stays a while
      const u = (t / 22 + rnd(seed)) % 1, up = 1 - Math.pow(1 - Math.min(1, u / .3), 3);
      if (j < 2) {
        x = .3 + .02 * Math.sin(t * .4); y = -tall * .5 - up * (tall * .5 + .06) + Math.sin(t * .7) * .012;
        width = j ? .42 : 1.02; alpha = Math.min(1, u * 9) * Math.min(1, (1 - u) * 9);
      } else {
        const v = (t / (6 + rnd(s) * 3) + rnd(s + 1)) % 1;
        x = (rnd(s + 2) - .4) * .8 + Math.sin(t * .5 + s) * .03; y = -tall - .06 + v * tall * .75; width = .045 + rnd(s + 3) * .04; alpha = swell(v) * .85;
      }
      break;
    }
    case 2: { // curiosity: small stars circling, each with its trail
      const q = j % 9, a = t * .55 + Math.floor(j / 9) * TAU / 5 + seed - q * .062, ex = Math.cos(a) * .6, ey = Math.sin(a) * .15;
      x = ex * .98 + ey * .2; y = -tall * .52 + ey * .98 - ex * .2; front = Math.sin(a) > 0;
      width = q ? .058 * (1 - q / 11) : .19 + .04 * Math.sin(a); alpha = q ? .5 * (1 - q / 9) : 1; angle = q ? 0 : t * .4 + j;
      break;
    }
    case 3: { // surprise: shooting stars
      if (j < 3) {
        const v = t / 4.4 + j * .37 + rnd(seed), n = Math.floor(v), u = (v - n) / .34, r = seed + n * 5.3 + j;
        x = .55 * rnd(r) + .22 - u * .95; y = -tall - .16 - rnd(r + 1) * .22 + u * .47; width = .92; angle = -.46; alpha = swell(u);
      } else { x = (rnd(s) - .5) * 1.2; y = -tall - .24 + rnd(s + 1) * .5; width = .08 + rnd(s + 2) * .08; alpha = .3 + .7 * Math.pow(Math.sin(t * 1.4 + s), 2); }
      break;
    }
    case 4: { // optimism: a rainbow after all
      if (!j) { width = 1.34; x = 0; y = -.06 - width * 196 / 512; alpha = .8 + .2 * Math.sin(t * .6 + seed); }
      else { const u = (t / (4 + rnd(s) * 3) + rnd(s + 1)) % 1; x = rnd(s + 2) - .5; y = -tall * (.3 + u * .75); width = .06 + rnd(s + 3) * .06; alpha = swell(u) * .9; }
      break;
    }
    case 5: { // confusion: one light looking for its way through the mist
      if (j < 6) {
        const u = (t / (19 + rnd(s) * 6) + j / 6) % 1;
        x = -.62 + u * 1.24; y = -.13 - (j % 3) * .17 + Math.sin(t * .25 + s) * .025; width = .95; alpha = swell(u) * .95;
      } else {
        // It walks on, waits, and turns back.
        const q = j - 6, at = t - q * .1, way = at * .42 + .8 * Math.sin(at * .9 + seed);
        x = .42 * Math.sin(way) + .16 * Math.sin(way * 2.3 + seed); y = -tall * .5 + .17 * Math.sin(way * 1.37 + 1) + .06 * Math.cos(way * 3.1); front = Math.cos(way) > -.35;
        width = q ? .07 * (1 - q / 18) : .19; alpha = q ? .5 * (1 - q / 16) : .85 + .15 * Math.sin(t * 2);
      }
      break;
    }
    case 6: { // amusement: bubbles
      const v = t / (7 + rnd(s) * 4) + rnd(s + 1), n = Math.floor(v), u = v - n;
      x = rnd(s + 2 + n) - .5 + Math.sin(t * .9 + s) * .05; y = -.06 - u * (tall + .3); width = (.09 + rnd(s + 3) * .13) * (1 + Math.max(0, u - .95) * 5);
      alpha = Math.min(1, u * 7) * Math.min(1, (1 - u) * 18);
      break;
    }
    case 7: { // excitement: small bursts of light
      const v = t / 3 + j / 5 + rnd(seed), n = Math.floor(v), u = v - n, r = seed + n * 7.7 + j * 3, q = 1 - Math.pow(1 - u, 3);
      x = (rnd(r) - .5) * .95; y = -tall * (.72 + .5 * rnd(r + 1)) + u * u * .08; width = .06 + q * .56; angle = rnd(r + 2) * TAU; alpha = Math.min(1, u * 12) * Math.pow(1 - u, 1.1);
      break;
    }
    case 8: { // admiration: northern lights behind it, and their glints on its petals
      if (j < 33) {
        const band = j % 3, q = (Math.floor(j / 3) + .5) / 11;
        x = (q - .5) * 1.34; y = -tall * .84 - .12 + band * .1 + Math.sin(q * 5 + t * .5 + band * 2) * .08 + Math.sin(q * 11 - t * .35 + band) * .03;
        width = .36 + .07 * Math.sin(q * 7 + t * .8 + band * 1.7); alpha = swell(.06 + q * .88) * (.62 + .38 * Math.sin(q * 9 - t * .9 + band * 2.4));
      } else {
        const v = t / (2.6 + rnd(s) * 1.6) + rnd(s + 1), n = Math.floor(v), u = v - n, r = s + n * 3.7;
        x = (rnd(r) - .5) * .8; y = -tall * (.45 + .5 * rnd(r + 1)); width = .14 + .12 * rnd(r + 2); alpha = Math.pow(swell(u), 2);
      }
      break;
    }
    case 9: { // gratitude: sky lanterns let go one after another
      const v = t / 15 + j / 7 + rnd(seed), n = Math.floor(v), u = v - n, r = seed + n * 4.1 + j * 2.3;
      x = (rnd(r) - .5) * .95 + Math.sin(t * .5 + r) * .05 + u * .08; y = -.18 - u * (tall + .5); width = .3 - u * .12; angle = Math.sin(t * .8 + r) * .1;
      alpha = Math.min(1, u * 8) * Math.min(1, (1 - u) * 5);
      break;
    }
    case 10: { // love: petals that keep circling it
      const a = t * .4 + j * TAU / 11 + seed, z = Math.sin(a);
      x = Math.cos(a) * (.46 + rnd(s) * .13); y = -tall * (.34 + rnd(s + 1) * .4) + z * .1 + Math.sin(t * .9 + s) * .03; front = z > 0;
      width = .12 + z * .02 + rnd(s + 2) * .035; angle = a * 1.7 + Math.sin(t + s) * .6; alpha = .95;
      break;
    }
    case 11: { // sadness: a fine rain of its own
      if (j < 24) {
        const v = t / (1.25 + rnd(s) * .5) + rnd(s + 1), n = Math.floor(v), u = v - n;
        x = (rnd(s + 2 + n) - .5) * 1.1 - u * .05; y = -tall - .26 + u * (tall + .26) * (.74 + rnd(s + 4) * .24); width = .052; angle = .06; alpha = swell(Math.min(1, u * 1.02));
      } else {
        const v = t / 1.9 + (j - 24) / 5, n = Math.floor(v), u = v - n;
        x = (rnd(s + n) - .5) * .95; y = -.04 + rnd(s + n + 2) * .06; width = .05 + u * .2; alpha = .9 * (1 - u);
      }
      break;
    }
    case 12: { // disappointment: feathers coming down slowly
      const v = t / 11 + j / 6 + rnd(seed), n = Math.floor(v), u = v - n, r = seed + n * 3.9 + j * 5.1, rock = Math.sin(t * 1.15 + r);
      const down = smooth(u / .86);
      x = (rnd(r) - .5) * .85 + rock * .1 * (1 - down * .7); y = -tall - .3 + down * (tall + .27) - Math.abs(rock) * .035 * (1 - down);
      width = .2 + rnd(r + 1) * .08; angle = (rock * .5 - .15) * (1 - down * .75) + (rnd(r + 2) > .5 ? 0 : Math.PI); alpha = Math.min(1, u * 8) * Math.min(1, (1 - u) * 8);
      break;
    }
    case 13: { // remorse: fallen petals go back up to the flower, as if the moment could be taken back
      if (j < 13) {
        const u = (t / 9 + rnd(s) * .22 + rnd(seed)) % 1, go = smooth((u - .26) / .5), side = (rnd(s + 1) - .5) * 1.25;
        x = side * (1 - go) + (rnd(s + 2) - .5) * .4 * go + Math.sin(go * 5 + s) * .1 * swell(go); y = -.02 + rnd(s + 3) * .07 - go * (tall * (.55 + rnd(s + 4) * .32));
        width = .13 - go * .035; angle = s + go * 4.6; alpha = Math.min(1, u * 9) * (1 - smooth((go - .82) / .18));
      } else { const u = (t / 9 + rnd(seed) + .11) % 1; y = -tall * .7; width = 1.05; alpha = .26 * swell((u - .5) / .45); }
      break;
    }
    case 14: { // anger: embers
      const v = t / (3.4 + rnd(s) * 2.4) + rnd(s + 1), u = v % 1;
      x = (rnd(s + 2) - .5) * .78 + Math.sin(t * 1.7 + s) * .045 * u; y = -tall * .28 - u * (tall * .78 + .22); width = (.11 + rnd(s + 3) * .12) * (1 - u * .45); alpha = swell(u) * (.78 + .22 * Math.sin(t * 7 + s));
      break;
    }
    case 15: { // annoyance: a thread that ties itself up, and lets go
      const knot = smooth(.5 - .72 * Math.cos(t * .5 + seed)), turn = t * .22, step = TAU / 84, a = j * step + turn, b = a + step;
      const ax = threadX(a, knot), ay = threadY(a, knot), dx = threadX(b, knot) - ax, dy = threadY(b, knot) - ay, long = Math.sqrt(dx * dx + dy * dy);
      x = ax + dx / 2; y = -tall * .56 + ay + dy / 2 + Math.sin(t * 6 + j * .9) * .004 * knot; angle = Math.atan2(dy, dx); front = Math.sin(a + knot * 1.3) > -.25;
      width = Math.max(.05, long * 1.42); alpha = .78;
      break;
    }
    case 16: { // disgust: a clear veil; what drifts in glances off it
      const middle = -tall * .5, radius = .64;
      if (!j) { y = middle; width = radius * 2.06; alpha = .8 + .2 * Math.sin(t * .8 + seed); break; }
      const part = (j - 1) % 7, v = t / 5.2 + part / 7 + rnd(seed), n = Math.floor(v), u = v - n, r = seed + n * 2.7 + part * 6.3;
      const from = -Math.PI * (.04 + .92 * rnd(r)), hit = .46;
      if (j <= 7) {
        const reach = u < hit ? radius + .06 + .46 * (1 - u / hit) : radius + .06 + .34 * Math.sqrt((u - hit) / (1 - hit)), away = from + (u < hit ? 0 : (u - hit) * (rnd(r + 1) > .5 ? 1.1 : -1.1));
        x = Math.cos(away) * reach; y = middle + Math.sin(away) * reach; width = .2 + rnd(r + 2) * .1; angle = t * .7 + r; alpha = .85 * Math.min(1, u * 5) * (u < hit ? 1 : Math.pow(1 - (u - hit) / (1 - hit), 1.4));
      } else { const w = (u - hit + .02) / .2; x = Math.cos(from) * radius; y = middle + Math.sin(from) * radius; width = .16 + .2 * clamp(w); alpha = swell(w); }
      break;
    }
    default: { // fear: shadows creep up, and with every heartbeat its own light sends them back
      const beat = (t / 2.6 + rnd(seed)) % 1, thump = Math.exp(-Math.pow((beat - .12) / .055, 2)) * .75 + Math.exp(-Math.pow((beat - .3) / .075, 2)), core = -tall * .58;
      const calm = beat < .3 ? thump : Math.max(thump, 1 - smooth((beat - .3) / .6));
      if (j === 0) { y = core; width = .34 + .24 * thump; alpha = .7 + .3 * thump; }
      else if (j === 1) { y = core; width = 1.1 + .6 * thump; alpha = .6 + .4 * thump; }
      else if (j < 13) {
        const a = (j - 2) * TAU / 11 + Math.sin(t * .3 + s) * .25, reach = .4 + .24 * calm + .03 * Math.sin(t * .8 + s);
        x = Math.cos(a) * reach; y = -tall * .45 + Math.sin(a) * reach * .74; width = .86 + .08 * Math.sin(t * .6 + s); angle = a; alpha = .5 - .3 * calm;
      } else { const u = (beat - .28) / .55; y = -.04; width = .3 + 1.1 * clamp(u); alpha = .35 * swell(u); }
    }
  }
  out.x = x; out.y = y; out.width = width; out.angle = angle; out.alpha = alpha > 0 ? (alpha < 1 ? alpha : 1) : 0; out.front = front;
}
