import type { PetOutfit } from '@/services/gardenPets';

// The puppy, bare or dressed: one painted walk per look (scripts/critters/video-frames.py, all
// cut with crop 200,30,920,660 into 418 × 300 cells, so every look is the same dog, same size).
// The puppy has two sets of its own, three pieces each: a headpiece (hat row), a crystal pendant
// (pendant row) and a cape (collar row); set 2 is the flower sprig, petal capelet and crystal
// drop (PUPPY_SET_2), set 1 every other piece. A cape carries its own crystal clasp, so a pendant
// only shows without a cape, as a necklace. Hats and necklaces are painted onto the bare walking
// clip, each set's cape looks onto that cape's clip: putting a hat on or off never changes the gait. Each look also gallops (`run`, chasing the bluebird) and
// sits down where it caught up (`rest`, from a run-to-sit clip that starts on the gallop's first
// frame), painted the same way. `loop` is in Garden units (cell pixels × 113 / 418).
export type PuppyLook = 'bare' | 'hat' | 'necklace' | 'hat-necklace' | 'cape' | 'cape-hat'
  | 'hat2' | 'necklace2' | 'hat-necklace2' | 'cape2' | 'cape2-hat' | 'star' | 'rose' | 'spring' | 'mooncake';
export type Clip = 'walk' | 'cape' | 'cape2' | 'star' | 'rose' | 'spring' | 'mooncake';
// A sheet in other cells than the walk's: their size, and where their top left lies in the walk's cell.
export type OwnCell = { w: number; h: number; x: number; y: number };
export type LookFrames = { source: number; clip: Clip; columns: number; count: number; ground: number; loop: number;
  run: { source: number; columns: number; count: number; loop: number; cell?: OwnCell }; rest: { source: number; count: number; rise: number } };
const BARE_CLIP = { clip: 'walk' as const, columns: 6, count: 33, ground: 279, loop: 123.7 };
const CAPE_CLIP = { clip: 'cape' as const, columns: 5, count: 15, ground: 280, loop: 43.3 };
// The rest sheets share their walk's columns (GardenCritters draws them with the walk's grid).
const bareMoves = (run: number, sit: number) => ({ run: { source: run, columns: 5, count: 25, loop: 178.2 }, rest: { source: sit, count: 16, rise: 1 } });
const capeMoves = (run: number, sit: number) => ({ run: { source: run, columns: 5, count: 15, loop: 68.2 }, rest: { source: sit, count: 12, rise: 1 } });
// The petal cape's walk measures 24.3 units a stride, short for the puppy's pace (its legs would
// step half again too fast); 34 steps it at the velvet cape's cadence, at the cost of a little slide.
const CAPE2_CLIP = { clip: 'cape2' as const, columns: 4, count: 12, ground: 277, loop: 34 };
const cape2Moves = (run: number, sit: number) => ({ run: { source: run, columns: 5, count: 14, loop: 79.1 }, rest: { source: sit, count: 12, rise: 1 } });
// The Christmas Star (2026-12-24): the red ribbon, bow and gold star painted on the bare puppy's own
// still, then its own oil-motion clips from that still, their fur matched to the bare walk's
// (~/dev/petalpal-motion/holiday/worn); its walk is one stride.
const STAR_CLIP = { clip: 'star' as const, columns: 6, count: 34, ground: 280, loop: 50.1 };
// The Rose Garland, the Brocade Cape and the Mooncake Clip (2026-12-25): each piece laid on the two dogs' own stills, then
// oil-motion clips of both side by side (~/dev/petalpal-motion/holiday/clips3: pair.py, pack.py), so both wear it in the same
// moves; their fur is matched to those stills. Each walk and run is one stride; the runs' is
// longer than the painted paws cover, or at RUN_SPEED these short trots would blur.
const ROSE_CLIP = { clip: 'rose' as const, columns: 6, count: 25, ground: 276, loop: 34.6 };
const SPRING_CLIP = { clip: 'spring' as const, columns: 6, count: 25, ground: 276, loop: 48.8 };
const MOONCAKE_CLIP = { clip: 'mooncake' as const, columns: 6, count: 26, ground: 276, loop: 40.2 };
const holidayMoves = (run: number, sit: number, count: number, loop: number, cell?: OwnCell) => ({ run: { source: run, columns: 5, count, loop, cell }, rest: { source: sit, count: 16, rise: 1 } });
const starMoves = (run: number, sit: number) => ({ run: { source: run, columns: 5, count: 25, loop: 172 }, rest: { source: sit, count: 16, rise: 1 } });
// For each frame of one clip, the frame of another whose legs are closest (compared on the leg
// silhouettes), so a change between the clips carries on in the same step.
export const MATCHING_FRAME: Record<Clip, Partial<Record<Clip, readonly number[]>>> = {
  walk: {
    cape: [9, 2, 3, 5, 6, 7, 8, 9, 11, 12, 13, 6, 7, 1, 2, 3, 4, 5, 6, 8, 9, 11, 4, 5, 6, 7, 8, 9, 11, 12, 5, 6, 8],
    cape2: [4, 10, 11, 1, 1, 3, 9, 10, 10, 11, 1, 2, 3, 3, 4, 5, 0, 1, 2, 3, 10, 11, 11, 1, 2, 3, 9, 10, 10, 11, 1, 2, 3],
    star: [7, 10, 12, 14, 16, 19, 23, 25, 28, 30, 33, 1, 3, 6, 9, 11, 32, 15, 1, 4, 7, 11, 13, 15, 17, 20, 24, 26, 29, 31, 33, 1, 4],
    rose: [0, 3, 5, 6, 9, 10, 12, 14, 16, 17, 20, 22, 24, 0, 2, 4, 19, 7, 22, 24, 1, 3, 5, 7, 9, 10, 13, 14, 17, 18, 7, 22, 24],
    spring: [13, 15, 16, 17, 8, 21, 12, 13, 3, 5, 6, 8, 10, 13, 14, 16, 17, 18, 8, 10, 13, 15, 16, 18, 20, 10, 12, 13, 4, 5, 7, 8, 10],
    mooncake: [14, 5, 7, 21, 23, 24, 1, 3, 5, 6, 9, 10, 13, 13, 17, 18, 8, 22, 11, 13, 15, 6, 8, 22, 23, 25, 1, 3, 5, 7, 9, 11, 13],
  },
  cape: {
    walk: [12, 13, 14, 15, 22, 23, 4, 5, 6, 7, 8, 28, 29, 10, 11],
    cape2: [3, 3, 4, 6, 6, 1, 2, 3, 3, 4, 10, 11, 11, 8, 2],
    star: [3, 4, 9, 11, 13, 14, 17, 19, 20, 25, 27, 11, 31, 33, 1],
    rose: [23, 0, 2, 4, 5, 6, 8, 10, 11, 14, 15, 17, 18, 20, 22],
    spring: [9, 13, 14, 16, 16, 17, 8, 9, 11, 13, 14, 15, 5, 6, 8],
    mooncake: [12, 15, 17, 15, 8, 21, 23, 24, 25, 3, 4, 6, 7, 9, 10],
  },
  cape2: {
    walk: [3, 30, 31, 12, 1, 15, 15, 23, 10, 25, 1, 9],
    cape: [3, 5, 6, 7, 2, 3, 3, 5, 6, 8, 10, 11],
    star: [14, 15, 1, 3, 30, 30, 13, 14, 33, 26, 10, 30],
    rose: [6, 7, 22, 23, 2, 4, 6, 7, 9, 15, 16, 18],
    spring: [17, 7, 8, 13, 15, 15, 17, 18, 6, 13, 15, 16],
    mooncake: [9, 21, 23, 12, 17, 18, 19, 21, 23, 3, 5, 7],
  },
  star: {
    walk: [11, 11, 31, 12, 19, 19, 13, 20, 20, 1, 1, 21, 2, 22, 3, 23, 4, 24, 24, 5, 25, 6, 6, 6, 26, 7, 27, 8, 8, 28, 9, 29, 16, 10],
    cape: [6, 14, 14, 0, 1, 8, 8, 9, 9, 2, 11, 11, 4, 4, 5, 5, 6, 6, 6, 7, 8, 8, 8, 8, 8, 9, 9, 10, 11, 11, 11, 12, 13, 13],
    cape2: [2, 2, 2, 3, 3, 3, 3, 10, 9, 10, 10, 10, 4, 0, 8, 1, 1, 2, 2, 3, 3, 3, 9, 9, 9, 9, 9, 10, 10, 10, 10, 4, 8, 8],
    rose: [21, 22, 22, 23, 24, 0, 0, 1, 1, 2, 3, 3, 3, 19, 6, 8, 8, 9, 9, 10, 11, 12, 12, 12, 13, 14, 14, 16, 16, 17, 17, 18, 19, 21],
    spring: [7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 15, 15, 16, 6, 17, 18, 19, 20, 20, 21, 22, 22, 23, 0, 0, 1, 1, 2, 3, 4, 4, 5, 6, 7],
    mooncake: [10, 10, 11, 12, 13, 13, 13, 3, 3, 4, 5, 6, 7, 8, 22, 22, 22, 23, 23, 24, 25, 0, 0, 1, 1, 2, 3, 5, 5, 6, 6, 7, 8, 9],
  },
  rose: {
    walk: [0, 0, 14, 15, 15, 15, 3, 23, 4, 24, 25, 26, 26, 26, 27, 27, 8, 28, 9, 16, 10, 10, 31, 12, 12],
    cape: [1, 1, 2, 3, 3, 4, 5, 5, 6, 6, 8, 8, 8, 8, 9, 9, 10, 11, 12, 4, 13, 6, 14, 0, 1],
    cape2: [3, 3, 4, 4, 5, 5, 7, 7, 7, 8, 9, 9, 9, 9, 9, 9, 10, 10, 11, 0, 1, 1, 2, 3, 3],
    star: [4, 7, 9, 11, 11, 12, 14, 15, 16, 17, 19, 22, 23, 23, 25, 26, 28, 29, 31, 32, 33, 0, 2, 3, 4],
    spring: [13, 13, 14, 15, 15, 16, 17, 18, 19, 20, 21, 22, 0, 0, 1, 2, 4, 4, 16, 6, 6, 8, 9, 10, 13],
    mooncake: [14, 15, 17, 18, 18, 19, 21, 21, 22, 23, 24, 25, 0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  },
  spring: {
    walk: [26, 7, 27, 8, 28, 29, 10, 30, 4, 31, 32, 6, 26, 0, 14, 21, 22, 3, 23, 4, 24, 5, 6, 6, 26],
    cape: [8, 9, 10, 11, 11, 12, 13, 5, 6, 7, 8, 8, 8, 9, 10, 11, 4, 5, 5, 6, 6, 7, 8, 8, 8],
    cape2: [9, 9, 9, 10, 10, 11, 0, 1, 2, 2, 3, 3, 3, 3, 4, 4, 11, 0, 1, 7, 8, 1, 9, 9, 9],
    star: [24, 25, 27, 28, 29, 31, 13, 14, 1, 2, 4, 5, 5, 7, 9, 11, 12, 14, 15, 16, 17, 19, 20, 22, 22],
    rose: [12, 14, 15, 17, 17, 18, 20, 7, 21, 22, 24, 24, 24, 0, 2, 3, 3, 6, 7, 8, 9, 10, 11, 12, 12],
    mooncake: [1, 2, 4, 5, 5, 6, 9, 21, 10, 11, 13, 0, 1, 13, 4, 6, 18, 21, 22, 22, 23, 24, 25, 0, 0],
  },
  mooncake: {
    walk: [26, 26, 7, 27, 27, 8, 28, 9, 16, 10, 11, 31, 12, 12, 12, 13, 14, 14, 15, 15, 16, 23, 23, 24, 5, 26],
    cape: [8, 8, 8, 9, 10, 10, 11, 12, 4, 13, 14, 14, 0, 1, 1, 1, 1, 2, 3, 4, 13, 5, 6, 6, 7, 8],
    cape2: [9, 9, 9, 9, 9, 10, 10, 11, 6, 1, 2, 2, 3, 3, 3, 3, 3, 4, 5, 6, 6, 7, 7, 8, 9, 9],
    star: [23, 24, 25, 25, 26, 28, 30, 31, 32, 33, 0, 2, 3, 4, 3, 3, 3, 9, 11, 12, 33, 0, 0, 17, 19, 23],
    rose: [12, 13, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 1, 1, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11],
    spring: [0, 0, 1, 1, 2, 4, 15, 16, 6, 6, 8, 9, 10, 13, 13, 13, 14, 15, 16, 16, 17, 7, 18, 20, 21, 22],
  },
};
export const PUPPY_LOOKS: Record<PuppyLook, LookFrames> = {
  bare: { source: require('@/assets/garden/critters/puppy-looks/walk-bare.webp'), ...BARE_CLIP,
    ...bareMoves(require('@/assets/garden/critters/puppy-looks/run-bare.webp'), require('@/assets/garden/critters/puppy-looks/sit-bare.webp')) },
  hat: { source: require('@/assets/garden/critters/puppy-looks/walk-hat.webp'), ...BARE_CLIP,
    ...bareMoves(require('@/assets/garden/critters/puppy-looks/run-hat.webp'), require('@/assets/garden/critters/puppy-looks/sit-hat.webp')) },
  necklace: { source: require('@/assets/garden/critters/puppy-looks/walk-necklace.webp'), ...BARE_CLIP,
    ...bareMoves(require('@/assets/garden/critters/puppy-looks/run-necklace.webp'), require('@/assets/garden/critters/puppy-looks/sit-necklace.webp')) },
  'hat-necklace': { source: require('@/assets/garden/critters/puppy-looks/walk-hat-necklace.webp'), ...BARE_CLIP,
    ...bareMoves(require('@/assets/garden/critters/puppy-looks/run-hat-necklace.webp'), require('@/assets/garden/critters/puppy-looks/sit-hat-necklace.webp')) },
  cape: { source: require('@/assets/garden/critters/puppy-looks/walk-cape.webp'), ...CAPE_CLIP,
    ...capeMoves(require('@/assets/garden/critters/puppy-looks/run-cape.webp'), require('@/assets/garden/critters/puppy-looks/sit-cape.webp')) },
  'cape-hat': { source: require('@/assets/garden/critters/puppy-looks/walk-cape-hat.webp'), ...CAPE_CLIP,
    ...capeMoves(require('@/assets/garden/critters/puppy-looks/run-cape-hat.webp'), require('@/assets/garden/critters/puppy-looks/sit-cape-hat.webp')) },
  hat2: { source: require('@/assets/garden/critters/puppy-looks/walk-hat2.webp'), ...BARE_CLIP,
    ...bareMoves(require('@/assets/garden/critters/puppy-looks/run-hat2.webp'), require('@/assets/garden/critters/puppy-looks/sit-hat2.webp')) },
  necklace2: { source: require('@/assets/garden/critters/puppy-looks/walk-necklace2.webp'), ...BARE_CLIP,
    ...bareMoves(require('@/assets/garden/critters/puppy-looks/run-necklace2.webp'), require('@/assets/garden/critters/puppy-looks/sit-necklace2.webp')) },
  'hat-necklace2': { source: require('@/assets/garden/critters/puppy-looks/walk-hat-necklace2.webp'), ...BARE_CLIP,
    ...bareMoves(require('@/assets/garden/critters/puppy-looks/run-hat-necklace2.webp'), require('@/assets/garden/critters/puppy-looks/sit-hat-necklace2.webp')) },
  cape2: { source: require('@/assets/garden/critters/puppy-looks/walk-cape2.webp'), ...CAPE2_CLIP,
    ...cape2Moves(require('@/assets/garden/critters/puppy-looks/run-cape2.webp'), require('@/assets/garden/critters/puppy-looks/sit-cape2.webp')) },
  'cape2-hat': { source: require('@/assets/garden/critters/puppy-looks/walk-cape2-hat.webp'), ...CAPE2_CLIP,
    ...cape2Moves(require('@/assets/garden/critters/puppy-looks/run-cape2-hat.webp'), require('@/assets/garden/critters/puppy-looks/sit-cape2-hat.webp')) },
  star: { source: require('@/assets/garden/critters/puppy-looks/walk-star.webp'), ...STAR_CLIP,
    ...starMoves(require('@/assets/garden/critters/puppy-looks/run-star.webp'), require('@/assets/garden/critters/puppy-looks/sit-star.webp')) },
  rose: { source: require('@/assets/garden/critters/puppy-looks/walk-rose.webp'), ...ROSE_CLIP,
    ...holidayMoves(require('@/assets/garden/critters/puppy-looks/run-rose.webp'), require('@/assets/garden/critters/puppy-looks/sit-rose.webp'), 15, 52) },
  spring: { source: require('@/assets/garden/critters/puppy-looks/walk-spring.webp'), ...SPRING_CLIP,
    ...holidayMoves(require('@/assets/garden/critters/puppy-looks/run-spring.webp'), require('@/assets/garden/critters/puppy-looks/sit-spring.webp'), 13, 48) },
  mooncake: { source: require('@/assets/garden/critters/puppy-looks/walk-mooncake.webp'), ...MOONCAKE_CLIP,
    ...holidayMoves(require('@/assets/garden/critters/puppy-looks/run-mooncake.webp'), require('@/assets/garden/critters/puppy-looks/sit-mooncake.webp'), 14, 48, { w: 418, h: 300, x: 18.18, y: 0 }) },
};

// Eating and being patted (the ring menu's Feed and Pat), for every look: oil-motion clips
// (minimax h3) of the bare puppy, the velvet cape and the petal cape that start and end on that
// look's sitting frame (sit sheet's last cell), cut from the same video canvas at the same scale
// (300 / 660), so the clip lies exactly over the sitting puppy. Hats and necklaces are laid onto
// those clips frame by frame like the walks (~/dev/petalpal-motion/dressed/actions/build_looks.sh:
// the head followed frame to frame as it dips into the bowl; on the pat clips the hand stays over
// the pieces). Eating brings its own bowl (it fades in and out with the clip); the pat
// clip's cell is wider and taller, for the hand coming in from the top right (its edges fade).
// `anchorX`, `ground`: where the puppy's centre and paws are in a cell (the sit sheets: 209, 277).
export type PuppyAction = 'eat' | 'pat';
export type ActionFrames = { source: number; columns: number; count: number; w: number; h: number; anchorX: number; ground: number };
export type PetActions = Record<PuppyAction, ActionFrames>;
export const ACTION_FPS = 12;
// (Same cells for every look.)
const actions = (eat: number, pat: number): PetActions => ({
  eat: { source: eat, columns: 9, count: 71, w: 418, h: 300, anchorX: 209, ground: 277 },
  pat: { source: pat, columns: 7, count: 71, w: 520, h: 314, anchorX: 209, ground: 291 },
});
// The holiday looks eat in their own clips (their dogs stand a little higher in the cell) and are patted in the bare
// puppy's, like every look, each piece laid on it frame by frame (~/dev/petalpal-motion/holiday/clips3/wear.py).
const holidayActions = (eat: number, pat: number): PetActions => ({
  eat: { source: eat, columns: 9, count: 71, w: 418, h: 300, anchorX: 209, ground: 276 },
  pat: { source: pat, columns: 7, count: 71, w: 520, h: 314, anchorX: 209, ground: 291 },
});
export const PUPPY_ACTIONS: Record<PuppyLook, PetActions> = {
  bare: actions(require('@/assets/garden/critters/puppy-looks/eat-bare.webp'), require('@/assets/garden/critters/puppy-looks/pat-bare.webp')),
  hat: actions(require('@/assets/garden/critters/puppy-looks/eat-hat.webp'), require('@/assets/garden/critters/puppy-looks/pat-hat.webp')),
  necklace: actions(require('@/assets/garden/critters/puppy-looks/eat-necklace.webp'), require('@/assets/garden/critters/puppy-looks/pat-necklace.webp')),
  'hat-necklace': actions(require('@/assets/garden/critters/puppy-looks/eat-hat-necklace.webp'), require('@/assets/garden/critters/puppy-looks/pat-hat-necklace.webp')),
  cape: actions(require('@/assets/garden/critters/puppy-looks/eat-cape.webp'), require('@/assets/garden/critters/puppy-looks/pat-cape.webp')),
  'cape-hat': actions(require('@/assets/garden/critters/puppy-looks/eat-cape-hat.webp'), require('@/assets/garden/critters/puppy-looks/pat-cape-hat.webp')),
  hat2: actions(require('@/assets/garden/critters/puppy-looks/eat-hat2.webp'), require('@/assets/garden/critters/puppy-looks/pat-hat2.webp')),
  necklace2: actions(require('@/assets/garden/critters/puppy-looks/eat-necklace2.webp'), require('@/assets/garden/critters/puppy-looks/pat-necklace2.webp')),
  'hat-necklace2': actions(require('@/assets/garden/critters/puppy-looks/eat-hat-necklace2.webp'), require('@/assets/garden/critters/puppy-looks/pat-hat-necklace2.webp')),
  cape2: actions(require('@/assets/garden/critters/puppy-looks/eat-cape2.webp'), require('@/assets/garden/critters/puppy-looks/pat-cape2.webp')),
  'cape2-hat': actions(require('@/assets/garden/critters/puppy-looks/eat-cape2-hat.webp'), require('@/assets/garden/critters/puppy-looks/pat-cape2-hat.webp')),
  star: actions(require('@/assets/garden/critters/puppy-looks/eat-star.webp'), require('@/assets/garden/critters/puppy-looks/pat-star.webp')),
  rose: holidayActions(require('@/assets/garden/critters/puppy-looks/eat-rose.webp'), require('@/assets/garden/critters/puppy-looks/pat-rose.webp')),
  spring: holidayActions(require('@/assets/garden/critters/puppy-looks/eat-spring.webp'), require('@/assets/garden/critters/puppy-looks/pat-spring.webp')),
  mooncake: holidayActions(require('@/assets/garden/critters/puppy-looks/eat-mooncake.webp'), require('@/assets/garden/critters/puppy-looks/pat-mooncake.webp')),
};
export const actionSeconds = (frames: ActionFrames) => frames.count / ACTION_FPS;

// Xiaobai eats and is patted too, in every look, with the golden's bowl and the golden's hand
// (2026-11-05, Kiro; ~/dev/petalpal-motion/maltese/actions): oil-motion clips that start and end on
// each look's held sitting frame (its sit sheet's last cell), cut at the sit sheets' scale
// (220 / 690). Its own clips for bare, the light capelet, petal and the Noble capelet; the light
// and Noble hats and necklaces are laid onto the bare clips, the light ones onto the capelet's, and
// the whole Noble look's eat and pat are the Noble capelet's with the headpiece laid on, like its
// walk, sit and run (2026-11-06: its own Noble eating clip sat differently from its sit; its own
// pat clips both brought a long lace sleeve, unlike the golden's hand). Cells start 80 video px left of the
// sit cells (the capelets' tails reach past them), eat cells a little taller (the bowl), pat cells
// up to the frame's top and right edge for the hand; `anchorX` is the sit cell's centre in them.
// Every look is patted exactly as the golden is (2026-12-25): the golden's own hand, head tilt and closing eyes on the
// look's own sitting frame, so all of them match frame by frame (~/dev/petalpal-motion/holiday/clips3/hand/layer.py).
const malteseActions = (eat: number, pat: number): PetActions => ({
  eat: { source: eat, columns: 8, count: 71, w: 319, h: 230, anchorX: 172, ground: 216 },
  pat: { source: pat, columns: 8, count: 71, w: 480, h: 300, anchorX: 172, ground: 286.6 },
});
// (Its holiday looks bow lower: a wider eat cell.)
const malteseHolidayActions = (eat: number, pat: number): PetActions => ({
  eat: { source: eat, columns: 8, count: 71, w: 360, h: 230, anchorX: 172, ground: 216 },
  pat: { source: pat, columns: 8, count: 71, w: 480, h: 300, anchorX: 172, ground: 286.6 },
});
export const MALTESE_ACTIONS: Record<MalteseLook, PetActions> = {
  bare: malteseActions(require('@/assets/garden/critters/maltese-actions/eat-bare.webp'), require('@/assets/garden/critters/maltese-actions/pat-bare.webp')),
  hat: malteseActions(require('@/assets/garden/critters/maltese-actions/eat-hat.webp'), require('@/assets/garden/critters/maltese-actions/pat-hat.webp')),
  necklace: malteseActions(require('@/assets/garden/critters/maltese-actions/eat-necklace.webp'), require('@/assets/garden/critters/maltese-actions/pat-necklace.webp')),
  'hat-necklace': malteseActions(require('@/assets/garden/critters/maltese-actions/eat-hat-necklace.webp'), require('@/assets/garden/critters/maltese-actions/pat-hat-necklace.webp')),
  cape: malteseActions(require('@/assets/garden/critters/maltese-actions/eat-cape.webp'), require('@/assets/garden/critters/maltese-actions/pat-cape.webp')),
  'cape-hat': malteseActions(require('@/assets/garden/critters/maltese-actions/eat-cape-hat.webp'), require('@/assets/garden/critters/maltese-actions/pat-cape-hat.webp')),
  'cape-necklace': malteseActions(require('@/assets/garden/critters/maltese-actions/eat-cape-necklace.webp'), require('@/assets/garden/critters/maltese-actions/pat-cape-necklace.webp')),
  petal: malteseActions(require('@/assets/garden/critters/maltese-actions/eat-petal.webp'), require('@/assets/garden/critters/maltese-actions/pat-petal.webp')),
  'noble-hat': malteseActions(require('@/assets/garden/critters/maltese-actions/eat-noble-hat.webp'), require('@/assets/garden/critters/maltese-actions/pat-noble-hat.webp')),
  'noble-necklace': malteseActions(require('@/assets/garden/critters/maltese-actions/eat-noble-necklace.webp'), require('@/assets/garden/critters/maltese-actions/pat-noble-necklace.webp')),
  'noble-hat-necklace': malteseActions(require('@/assets/garden/critters/maltese-actions/eat-noble-hat-necklace.webp'), require('@/assets/garden/critters/maltese-actions/pat-noble-hat-necklace.webp')),
  'noble-cape': malteseActions(require('@/assets/garden/critters/maltese-actions/eat-noble-cape.webp'), require('@/assets/garden/critters/maltese-actions/pat-noble-cape.webp')),
  noble: malteseActions(require('@/assets/garden/critters/maltese-actions/eat-noble.webp'), require('@/assets/garden/critters/maltese-actions/pat-noble.webp')),
  bell: malteseActions(require('@/assets/garden/critters/maltese-actions/eat-bell.webp'), require('@/assets/garden/critters/maltese-actions/pat-bell.webp')),
  rose: malteseHolidayActions(require('@/assets/garden/critters/maltese-actions/eat-rose.webp'), require('@/assets/garden/critters/maltese-actions/pat-rose.webp')),
  spring: malteseHolidayActions(require('@/assets/garden/critters/maltese-actions/eat-spring.webp'), require('@/assets/garden/critters/maltese-actions/pat-spring.webp')),
  mooncake: malteseHolidayActions(require('@/assets/garden/critters/maltese-actions/eat-mooncake.webp'), require('@/assets/garden/critters/maltese-actions/pat-mooncake.webp')),
};

// Set 2's pieces (catalog ids, lib/garden-pets.js); every other piece the puppy wears is set 1.
export const PUPPY_SET_2: ReadonlySet<string> = new Set(['flower-sprig', 'petal-capelet', 'crystal-drop']);
const setOf = (id: string | null) => (id ? (PUPPY_SET_2.has(id) ? 2 : 1) : 0);

// The dogs' holiday pieces that have a painted look (lib/garden-pets.js HOLIDAY_WEAR): each is worn
// alone. The puppy's keeps the catalog id its Christmas letters gave it under; it is now the star.
export const PUPPY_HOLIDAY_LOOKS: Readonly<Record<string, PuppyLook>> = { 'holly-wreath': 'star', 'rose-garland': 'rose', 'spring-cape': 'spring', 'mooncake-clip': 'mooncake' };
export const MALTESE_HOLIDAY_LOOKS: Readonly<Record<string, MalteseLook>> = { 'christmas-bell': 'bell', 'rose-garland': 'rose', 'spring-cape': 'spring', 'mooncake-clip': 'mooncake' };
const holidayLook = <T,>(looks: Readonly<Record<string, T>>, outfit: PetOutfit): T | undefined =>
  [outfit.collar, outfit.hat, outfit.pendant].map(id => (id && Object.hasOwn(looks, id) ? looks[id] : undefined)).find(Boolean);

// The look for an outfit (null: not known, nothing on). Looks are painted one set at a time:
// the cape's set wins, else the hat's, and a piece of the other set is left off.
export function puppyLookOf(outfit: PetOutfit | null): PuppyLook {
  if (!outfit) return 'bare';
  const holiday = holidayLook(PUPPY_HOLIDAY_LOOKS, outfit);
  if (holiday) return holiday;
  const set = setOf(outfit.collar) || setOf(outfit.hat) || setOf(outfit.pendant);
  if (!set) return 'bare';
  const hat = setOf(outfit.hat) === set, pendant = setOf(outfit.pendant) === set, n = set === 2 ? '2' : '';
  if (outfit.collar) return set === 2 ? (hat ? 'cape2-hat' : 'cape2') : (hat ? 'cape-hat' : 'cape');
  if (pendant) return `${hat ? 'hat-' : ''}necklace${n}` as PuppyLook;
  return hat ? `hat${n}` as PuppyLook : 'bare';
}

// The Maltese's looks (its sheets: MALTESE_LOOKS in GardenCritters.tsx), in its own pieces: a
// flower clip (hat), a pink bow with two charms (necklace) and a lilac capelet fastened by a gold
// clasp (cape); all three on is its petal look. It wears its own outfit (the server keeps one for
// it): malteseLookOfOutfit; on a server from before it had one, the kinds of piece its friend wears.
// Its second set, Noble (the Noble design sheet: lilac flower headpiece with gold beads, deep violet
// capelet with gold embroidery, violet crystal clasp), piece by piece like the first: `noble-hat`,
// `noble-necklace` (the clasp on a fine gold chain), `noble-hat-necklace`, `noble-cape` (the capelet
// carries the clasp, so a pendant under it adds nothing) and `noble` (capelet and headpiece). One set
// is worn at a time, as the puppy wears its sets: the cape's set wins, else the hat's, else the
// pendant's, and a piece of the other set is left off.
export type MalteseLook = 'bare' | 'hat' | 'necklace' | 'hat-necklace' | 'cape' | 'cape-hat' | 'cape-necklace' | 'petal'
  | 'noble-hat' | 'noble-necklace' | 'noble-hat-necklace' | 'noble-cape' | 'noble'
  | 'bell' // its Christmas Bell, laid onto the bare clips like its necklaces
  | 'rose' | 'spring' | 'mooncake'; // the holiday sets it shares with its friend
export const MALTESE_NOBLE: ReadonlySet<string> = new Set(['golden-circlet', 'midnight-cape', 'crystal-spire']);
const MALTESE_BY_PIECES: Record<string, MalteseLook> = {
  '': 'bare', h: 'hat', n: 'necklace', hn: 'hat-necklace', c: 'cape', ch: 'cape-hat', cn: 'cape-necklace', chn: 'petal',
};
const NOBLE_BY_PIECES: Record<string, MalteseLook> = {
  '': 'bare', h: 'noble-hat', n: 'noble-necklace', hn: 'noble-hat-necklace', c: 'noble-cape', ch: 'noble', cn: 'noble-cape', chn: 'noble',
};
const malteseLookWith = (cape: boolean, hat: boolean, necklace: boolean, noble = false) =>
  (noble ? NOBLE_BY_PIECES : MALTESE_BY_PIECES)[`${cape ? 'c' : ''}${hat ? 'h' : ''}${necklace ? 'n' : ''}`];
const malteseSetOf = (id: string | null) => (id ? (MALTESE_NOBLE.has(id) ? 2 : 1) : 0);
export function malteseLookOfOutfit(outfit: PetOutfit | null): MalteseLook {
  if (!outfit) return 'bare';
  const holiday = holidayLook(MALTESE_HOLIDAY_LOOKS, outfit);
  if (holiday) return holiday;
  const set = malteseSetOf(outfit.collar) || malteseSetOf(outfit.hat) || malteseSetOf(outfit.pendant);
  const on = (id: string | null) => !!id && malteseSetOf(id) === set;
  return malteseLookWith(on(outfit.collar), on(outfit.hat), on(outfit.pendant), set === 2);
}
// From a puppy look alone (the preview's chosen look): what it shows (a cape hides its necklace).
export function malteseLookOf(look: PuppyLook): MalteseLook {
  if (look === 'star') return 'bell';
  if (look === 'rose' || look === 'spring' || look === 'mooncake') return look;
  const cape = look.startsWith('cape');
  return malteseLookWith(cape, look.includes('hat'), !cape && look.includes('necklace'));
}
