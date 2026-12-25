import type { Point } from '../fairy/walkNetwork';
import { pointAlong, visitDistance, type Visit } from './critterVisits';

// The Silktail Fox's trail (2026-12-25), all worked out here so tests and the preview film draw the
// very same thing: silk ribbons that follow the ground it covered, turning over as they float, and
// blossoms, petals, sparkles and gold dust let go along them. Art: silktail-silk.webp (its own silk,
// unrolled: the lit front above, the shaded back below) and silktail-bloom.webp; ~/dev/petalpal-motion/silktail/trail/art.py.
export const SILK = { w: 1024, h: 128 };
export const BLOOM_CELL = 96;

// How long each ribbon is (world units behind the fox), half its width, how high it is held, how far
// it swings and how it is phased; `u`: where on the silk strip it is cut from.
const RIBBONS = [
  { length: 300, half: 10, rise: 66, swing: 20, wave: 0.043, pace: 2.6, turn: 0.030, phase: 0.0, u: 0 },
  { length: 270, half: 8.5, rise: 46, swing: 25, wave: 0.050, pace: 3.0, turn: 0.036, phase: 2.2, u: 380 },
  { length: 235, half: 7, rise: 28, swing: 17, wave: 0.057, pace: 3.4, turn: 0.041, phase: 4.1, u: 700 },
  { length: 285, half: 3.6, rise: 54, swing: 31, wave: 0.047, pace: 2.8, turn: 0.050, phase: 5.3, u: 200 },
] as const;
const NODES = 48;
// Seconds the silk takes to be drawn back in and melt away once the fox has stopped.
export const GATHER = 2.2;

// One mesh for all the ribbons, two edge points a node; its triangles never change.
const SILK_PER_UNIT = 3.2;
export const RIBBON_TRIANGLES: number[] = RIBBONS.flatMap((_, r) => Array.from({ length: NODES - 1 }, (__, i) => {
  const a = (r * NODES + i) * 2;
  return [a, a + 1, a + 2, a + 1, a + 3, a + 2];
}).flat());

// A leg's trail at `now`: how far the fox has come, how much of the trail is left (1 while it moves;
// then down to 0 over GATHER) and how clearly the silk shows. `until`: when the leg was cut short (the next one began).
export function trailState(visit: Visit, now: number, until: number) {
  'worklet';
  const end = Math.min(visit.start + visit.duration, until);
  const left = 1 - Math.min(1, Math.max(0, (now - end) / GATHER));
  const moved = visitDistance(visit, Math.min(now, end));
  return { moved, left, silk: Math.min(1, left * 1.8, moved / 40) };
}

// The middle of the trail `behind` units back, corners rounded off, and the way the fox was heading.
function trailPoint(path: readonly Point[], at: number) {
  'worklet';
  const a = pointAlong(path, at - 26), b = pointAlong(path, at), c = pointAlong(path, at + 26);
  return { x: (a.x + 2 * b.x + c.x) / 4, y: (a.y + 2 * b.y + c.y) / 4 };
}

// The ribbons' edge points and where on the silk each lies: the silk turns over as it floats, so it
// narrows to a thread and shows its shaded back, like the painted silk. (The light is in the art,
// not in vertex colours: Skia's Vertices would take their blend mode for the whole mesh too.)
export function ribbonMesh(path: readonly Point[], moved: number, left: number, now: number) {
  'worklet';
  const points: Point[] = [], textures: Point[] = [];
  const ease = left * left * (3 - 2 * left);
  const reach = Math.min(1, moved / 150);
  for (let r = 0; r < RIBBONS.length; r++) {
    const ribbon = RIBBONS[r];
    const length = Math.min(moved, ribbon.length) * (0.25 + 0.75 * ease);
    const step = length / (NODES - 1);
    // One node before the first and one after the last give the ends their direction.
    let px = 0, py = 0, x = 0, y = 0;
    for (let i = -1; i <= NODES; i++) {
      const d = i * step, k = Math.max(0, d) / ribbon.length;
      const p = trailPoint(path, moved - d);
      const swing = ribbon.swing * Math.min(1, k * 4) * (0.55 + 0.45 * reach);
      const t = d * ribbon.wave - now * ribbon.pace + ribbon.phase;
      const nx = p.x + Math.cos(t) * swing * 0.8;
      const ny = p.y - ribbon.rise + Math.sin(t) * swing + Math.sin(t * 0.47 + r) * swing * 0.5 + k * k * 16 + (1 - ease) * (8 + 26 * k);
      if (i >= 1) {
        // The node before this one: across its direction, as wide as it is turned to us.
        const dx = nx - px, dy = ny - py, n = Math.hypot(dx, dy) || 1;
        const q = (i - 1) / (NODES - 1), back = q * length;
        const turn = back * ribbon.turn - now * ribbon.pace * 0.42 + ribbon.phase * 1.7;
        const face = Math.cos(turn);
        // Tapered to a point at the far end; full where it leaves the fox.
        const taper = Math.min(1, (1 - q) * 2.2) * Math.min(1, 0.55 + q * 4);
        const half = ribbon.half * taper * (Math.abs(face) * 0.86 + 0.14) * (face < 0 ? -1 : 1);
        const ox = -dy / n * half, oy = dx / n * half;
        points.push({ x: x + ox, y: y + oy }, { x: x - ox, y: y - oy });
        const u = ribbon.u + back * SILK_PER_UNIT;
        textures.push({ x: u, y: face < 0 ? SILK.h : 0 }, { x: u, y: SILK.h / 2 });
      }
      if (i === -1) { px = nx; py = ny; } else if (i === 0) { x = nx; y = ny; } else { px = x; py = y; x = nx; y = ny; }
    }
  }
  return { points, textures };
}

// What is let go along the way, one every SPACING units: mostly petals, sparkles and gold dust, a
// blossom now and then. Each keeps the spot it left from; its age is how long ago the fox passed.
const SPACING = 3.1;
export const BLOOMS = 116;
const KINDS = [6, 0, 5, 1, 6, 3, 0, 5, 2, 6, 1, 5, 4, 0, 6, 1, 5, 2] as const;
//            pale rose side blossom tilted star dust glow
const SIZE = [13, 13, 12, 22, 20, 30, 19, 30] as const;
const LIFE = [3.0, 2.8, 2.6, 3.6, 3.4, 1.7, 2.3, 1.5] as const;
const noise = (n: number, k: number) => { 'worklet'; const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
export const bloomKind = (n: number) => { 'worklet'; return KINDS[((n % KINDS.length) + KINDS.length) % KINDS.length]; };

export type Bloom = { x: number; y: number; angle: number; size: number; alpha: number; kind: number };
export function trailBloom(visit: Visit, moved: number, now: number, index: number): Bloom {
  'worklet';
  const n = Math.floor(moved / SPACING) - index, at = n * SPACING, kind = bloomKind(n);
  const age = now - (visit.start + visit.lead + at / visit.speed), life = LIFE[kind] * (0.75 + 0.5 * noise(n, 1));
  if (n < 1 || age <= 0 || age >= life) return { x: 0, y: 0, angle: 0, size: 0, alpha: 0, kind };
  const p = trailPoint(visit.path, at - 34), u = age / life, flat = kind >= 5;
  const side = noise(n, 2) * 2 - 1, high = noise(n, 3);
  // Petals flutter down and aside; lights rise a little and twinkle.
  const x = p.x + side * 20 + Math.sin(age * 2.1 + n) * (flat ? 5 : 11) + side * age * 7;
  const y = p.y - 14 - high * 84 + (flat ? -age * 9 : age * age * 3.2 + age * 6 + Math.cos(age * 3.1 + n) * 3);
  const rise = Math.min(1, age / 0.28), fall = Math.min(1, (1 - u) * 2.4);
  const twinkle = kind === 5 ? 0.45 + 0.55 * Math.abs(Math.sin(age * 5.2 + n * 1.7)) : 1;
  return { x, y, kind, angle: kind === 5 ? 0 : side * 3 + age * (0.7 + side), size: SIZE[kind] * (0.72 + 0.5 * noise(n, 4)) * (0.35 + 0.65 * rise) * (flat ? twinkle : 1),
    alpha: rise * fall * twinkle };
}

// Whether a leg has anything to show at `now`: from the moment the fox sets off until its last petal
// is gone. (Nothing is worked out or drawn for the trail the rest of the time.)
const LAST_PETAL = Math.max(...LIFE) * 1.25;
export function trailShows(visit: Visit, now: number, until: number) {
  return now >= visit.start + visit.lead - 0.6 && now <= Math.min(visit.start + visit.duration, until) + LAST_PETAL;
}
