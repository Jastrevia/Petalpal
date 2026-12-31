// The painted tea table in its own pixels: x 0–1024, y 0–1536 is the first painting; it goes on above it (tall) and to both
// sides (wide). ~/dev/petalpal-motion/activities: scene.txt … paint.sh, ware.py, stage.py, which print these numbers.
export interface Box { x: number; y: number; w: number; h: number }
/** A piece on the table: its middle, and its size. */
const piece = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });
export const POT = { ...piece(335, 716, 250, 266), mouth: [.593, .42], spout: [.026, .476], tilt: -30 } as const;
export const KETTLE = { ...piece(672, 744, 165, 191), spout: [.02, .42], tilt: -36 } as const;
export const LID = { ...piece(506, 800, 112, 94) } as const;
export const CUP = { ...piece(455, 1146, 165, 131), tea: [.482, .27, .55, .3] } as const;
/** A cold drink goes into a tall glass instead. */
export const GLASS = { ...piece(455, 1122, 92, 167), tea: [.5, .108] } as const;
/** For fun: a lamp that lights up, and a music box whose dancer turns once it is open. Neither stands before the Fairy. */
export const LAMP = { ...piece(150, 872, 122, 208), bud: [.76, .3] } as const;
export const BOX = { shut: { x: 742, y: 885, w: 130, h: 136 }, open: { x: 742, y: 820, w: 173, h: 201 }, stand: [806, 936], dancer: { w: 140, h: 176, views: 8 } } as const;
/** The pail for what they do not want after all; it stands on the ground beside the table (owner, 2026-12-31), where each painting has room. */
export const PAIL = { w: 156, h: 147, tall: { x: 128, y: 1312 }, wide: { x: -40, y: 1118 } } as const;
/** The middle of its open mouth. */
export const pailMouth = (pail: { x: number; y: number }) => ({ x: pail.x - 2, y: pail.y - PAIL.h * .18 });
/** The Fairy in her chair (left, top, size), and the tea in the cup she holds. */
export const HER = { rest: { x: 632, y: 272.2, w: 434, h: 641 }, restTea: { x: 788.6, y: 458.2, w: 36, h: 14.4 }, drink: { x: 632, y: 278.2, w: 434, h: 635 }, drinkTea: { x: 816.2, y: 423.4, w: 34.2, h: 9.6 }, cup: [807, 466] } as const;
export const FRONT: Box = { x: 620, y: 490, w: 480, h: 430 };
/** What must always be in view: from her hair to under the cup, the whole table and her chair. */
export const NEEDED: Box = { x: 45, y: 318, w: 925, h: 896 };

/** Which painting, how large, and which of its points is the top left of a w × h screen. */
export function teaView(w: number, h: number) {
  if (w > h) {
    const scale = Math.max(w / 2048, h / 1024), seen = { w: w / scale, h: h / scale };
    return { art: 'wide' as const, picture: { x: -560, y: 240, w: 2048, h: 1024 }, scale,
      x: Math.min(1488 - seen.w, Math.max(-560, 480 - seen.w / 2)), y: Math.min(1264 - seen.h, Math.max(240, 766 - seen.h / 2)) };
  }
  // A narrow phone shows the table from rim to rim; the lake above it takes the rest.
  const scale = Math.max(w / 960, h / 2272), seen = { w: w / scale, h: h / scale };
  return { art: 'tall' as const, picture: { x: 0, y: -736, w: 1024, h: 2272 }, scale,
    x: Math.min(1024 - seen.w, Math.max(0, 508 - seen.w / 2)), y: Math.min(1536 - seen.h, Math.max(-736, 1262 + seen.h * .1 - seen.h)) };
}
/** Where a spout's tip is from the middle of its piece, once tipped by `tilt` degrees; mirrored, it points to the right. */
export function spoutTip({ w, h, spout, tilt }: { w: number; h: number; spout: readonly [number, number]; tilt: number }, mirrored = false): [number, number] {
  const x = (spout[0] - .5) * w, y = (spout[1] - .5) * h, turn = tilt * Math.PI / 180, across = x * Math.cos(turn) - y * Math.sin(turn);
  return [mirrored ? -across : across, x * Math.sin(turn) + y * Math.cos(turn)];
}

// The cabinet that floats over the lake, in parts of its own width: where a vessel's foot stands, shelf by shelf and from left to right.
const SHELVES = [.290, .447, .598], ACROSS = [.250, .416, .582, .748], TALL = .788, BODY = { left: .13, right: .87, foot: .655 };
/** Room for one vessel, and the painted vessels' sizes beside each other. */
export const ROOM = { w: .154, h: .150 };
const VESSEL = { coffee: [94, 149], leaves: [94, 149], matcha: [158, 143], flowers: [171, 142], milk: [155, 142], honey: [120, 167], lemon: [172, 136], orange: [166, 144], strawberry: [168, 156], blueberry: [165, 138], mint: [166, 150], ice: [139, 128] } as const;
/** Where everything that is not on the table goes, on any screen: the cabinet in the painting's pixels, her words in the screen's. */
export function teaLayout(w: number, h: number, inset: { left: number; top: number; right: number }) {
  const view = teaView(w, h), { scale } = view, right = w - inset.right - 68, top = inset.top + 12;
  let x: number, y: number, size: number, words: { left: number; top: number; width: number };
  if (w > h) {
    const rim = 45 - view.x - inset.left / scale; // free to the left of the table
    if (rim >= 420) {
      size = Math.min(720, Math.max(rim / BODY.right, 52 / (ACROSS[1] - ACROSS[0]) / scale)); x = Math.max(40 - BODY.right * size, view.x + inset.left / scale + 6 - BODY.left * size); y = view.y + Math.max(inset.top / scale, (h / scale - TALL * size) * .3);
      const left = (x + size - view.x) * scale - 6; words = { left, top, width: Math.min(300, Math.max(190, (770 - view.x) * scale - left)) };
    } else { size = 500; x = view.x + 4 + inset.left / scale; y = view.y + 8 + inset.top / scale; const left = (x + size - view.x) * scale + 4; words = { left, top, width: Math.min(330, right - left, Math.max(190, (770 - view.x) * scale - left)) }; }
  } else if (318 - view.y < 420) { // a tablet held upright: the words beside the cabinet
    size = 500; x = view.x + 6; y = view.y + 14 + inset.top / scale; const left = (x + size - view.x) * scale + 8; words = { left, top, width: right - left };
  } else {
    const under = view.y + (top + 86) / scale, room = (330 - under) / BODY.foot; // above her hair it may be as wide as the table
    size = Math.min(870, Math.max(790, room)); x = 505 - size / 2 - (870 - size) * 1.25; y = Math.max(under, Math.min(330 - BODY.foot * size, under + 60)); words = { left: inset.left + 14, top, width: right - inset.left - 14 };
  }
  return { view, words, pail: PAIL[view.art], cabinet: { x, y, w: size, h: size * TALL } };
}
/** The vessels on the shelves: middle, size, and the place to press. */
export function vesselsOf({ x, y, w }: Box) {
  return Object.values(VESSEL).map(([vw, vh], index) => {
    const row = Math.floor(index / 4), fit = Math.min(ROOM.w * .86 * w / vw, ROOM.h * .84 * w / vh), size = { w: vw * fit, h: vh * fit }, foot = y + SHELVES[row] * w;
    return { x: x + ACROSS[index % 4] * w, y: foot - size.h / 2, ...size, press: { x: x + ACROSS[index % 4] * w, y: foot - ROOM.h * w * .45, w: (ACROSS[1] - ACROSS[0]) * w, h: ROOM.h * w } };
  });
}

/** How each thing leaves the hand: simply let fall, or tipped out over the pot from its 'spout'. */
export const HANDS = {
  coffee: { w: 96, h: 83 }, leaves: { w: 96, h: 74 }, flowers: { w: 112, h: 112 }, lemon: { w: 104, h: 89 }, orange: { w: 106, h: 89 }, strawberry: { w: 104, h: 87 }, blueberry: { w: 96, h: 70 }, mint: { w: 104, h: 87 }, ice: { w: 100, h: 87 },
  matcha: { w: 118, h: 100, spout: [.10, .84], tilt: -38, wide: 20 }, honey: { w: 82, h: 136, spout: [.42, .97], tilt: 0, wide: 8 }, milk: { w: 112, h: 103, spout: [.03, .10], tilt: -46, wide: 13 },
} as const;
/** In the painting: the middle of the pot's mouth, and where a thing let go falls to. */
export const MOUTH = { x: POT.x + (POT.mouth[0] - .5) * POT.w, y: POT.y + (POT.mouth[1] - .5) * POT.h } as const;
/** In the pot's own pixels: the water's surface at a level (the same numbers as the shader's), and the floor. */
export const potSurface = (level: number) => { 'worklet'; return 250 - 78 * level; };
export const POT_FLOOR = 226;
/** Four places in the pot: across from its middle and down from its floor. */
export const FLOOR_X = [-34, 34, -4, 14], FLOOR_Y = [0, 0, 9, -14];
/** Which of the places that hold something a finger at (x, y) means; -1 beside the pot. */
export function placeAt(x: number, y: number, taken: readonly boolean[]) {
  'worklet';
  const px = x - POT.x + POT.w / 2 - 152, py = y - POT.y + POT.h / 2;
  if (Math.abs(px) > 105 || py < 96 || py > 285) return -1;
  let best = -1, far = Infinity;
  for (let at = 0; at < taken.length; at += 1) { const off = Math.abs(px - FLOOR_X[at] * .85) + .5 * Math.abs(py - POT_FLOOR + 14 - FLOOR_Y[at]); if (taken[at] && off < far) { best = at; far = off; } }
  return best;
}
/** Where a piece stands with its spout over a point (x, y). */
export function poseOver(piece: { w: number; h: number; spout: readonly [number, number]; tilt: number }, x: number, y: number, mirrored = false) {
  const [dx, dy] = spoutTip(piece, mirrored);
  return { x: x - dx, y: y - dy };
}
/** Over the table's cup, and over hers. */
export const CUP_TEA = { x: CUP.x + (CUP.tea[0] - .5) * CUP.w, y: CUP.y + (CUP.tea[1] - .5) * CUP.h } as const;
export const GLASS_TEA = { x: GLASS.x, y: GLASS.y + (GLASS.tea[1] - .5) * GLASS.h } as const;
/** In the glass's own pixels: the drink's surface at a level (as in its shader). */
export const glassSurface = (level: number) => { 'worklet'; return 136 - 98 * level; };
export const POURS = { kettle: { from: [MOUTH.x + 16, MOUTH.y - 62] }, mine: { from: [CUP_TEA.x + 7, CUP_TEA.y - 66] }, glass: { from: [GLASS_TEA.x + 5, GLASS_TEA.y - 58] }, hers: { from: [HER.cup[0] - 7, HER.cup[1] - 60] } } as const;
