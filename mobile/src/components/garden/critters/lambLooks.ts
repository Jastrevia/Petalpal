import type { LambId } from '@/services/yearLambs';

// The six Year of the Goat lambs in the Garden (2026-12-28; ~/dev/petalpal-motion/lambs): the white, black-faced and spotted
// lambs each have their own oil-motion clips; the grey, brown and black ones are the white lamb's with its wool recoloured
// (coat.py). Three sheets each, all cut with crop 110,0,1040,740 into 281 × 200 cells, 8 columns: `walk`, one stride played by
// the ground it covers; `rest`, lying down (played backwards to get up); `butt`, a play head-butt, forehead
// first (2nd take, 2026-12-30), cut 90 px further right in the clip than the others: BUTT_SHIFT, in cell pixels.
// `reach`: how far in front of its middle the forehead is in the thrust, at LAMB_SIZE.
// `loop`: the ground one stride covers at LAMB_SIZE; the walk starts at its frame most like standing.
export type LambLook = { walk: number; rest: number; butt: number; loop: number; reach: number };
export const LAMB_CELL = { w: 281, h: 200, ground: 195, columns: 8, walk: 32 } as const;
export const BUTT_SHIFT = 90 * 281 / 1040;
export const LAMB_LOOKS: Record<LambId, LambLook> = {
  white: { walk: require('@/assets/garden/critters/lambs/white-walk.webp'), rest: require('@/assets/garden/critters/lambs/white-rest.webp'), butt: require('@/assets/garden/critters/lambs/white-butt.webp'), loop: 33.7, reach: 51 },
  black: { walk: require('@/assets/garden/critters/lambs/black-walk.webp'), rest: require('@/assets/garden/critters/lambs/black-rest.webp'), butt: require('@/assets/garden/critters/lambs/black-butt.webp'), loop: 33.7, reach: 51 },
  blackface: { walk: require('@/assets/garden/critters/lambs/blackface-walk.webp'), rest: require('@/assets/garden/critters/lambs/blackface-rest.webp'), butt: require('@/assets/garden/critters/lambs/blackface-butt.webp'), loop: 46.5, reach: 55.5 },
  grey: { walk: require('@/assets/garden/critters/lambs/grey-walk.webp'), rest: require('@/assets/garden/critters/lambs/grey-rest.webp'), butt: require('@/assets/garden/critters/lambs/grey-butt.webp'), loop: 33.7, reach: 51 },
  brown: { walk: require('@/assets/garden/critters/lambs/brown-walk.webp'), rest: require('@/assets/garden/critters/lambs/brown-rest.webp'), butt: require('@/assets/garden/critters/lambs/brown-butt.webp'), loop: 33.7, reach: 51 },
  spotted: { walk: require('@/assets/garden/critters/lambs/spotted-walk.webp'), rest: require('@/assets/garden/critters/lambs/spotted-rest.webp'), butt: require('@/assets/garden/critters/lambs/spotted-butt.webp'), loop: 32.8, reach: 51.5 },
};
