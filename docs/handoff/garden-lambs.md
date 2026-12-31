# Handoff: the Year of the Goat lambs in the Garden

Written 2026-12-28. Read [AGENTS.md](../../AGENTS.md) and [WARNING.md](../../WARNING.md) first; they take precedence.

A lamb the owner has collected ([lib/year-lambs.js](../../lib/year-lambs.js)) also lives in their Garden, like the dogs.

- **Which one:** one at a time, so only one lamb's sheets are in memory. The newest that came, or the one chosen on its card
  in Collection ("Let it into the Garden" / "Let it rest indoors"). The choice is kept per account on the device
  (`mobile/src/services/gardenLamb.ts`); the server is unchanged. Only in the owner's own Garden, never a friend's.
- **What it does** (`critterVisits.ts`: `planLambVisit`, `lambPause`, `pokeLamb`): strolls the paths, and where a walk ends lies
  down, plays a head-butt or stands. In the rain and at the dogs' bedtime it lies down and stays. A tap makes it stop (get up
  first if it is lying) and head-butt, with small hearts. It takes no visitor's place and keeps out of the dogs' way.
- **Its walk ends on a whole stride** (`wholeStrides`), and the sheet's first frame is the one most like standing, so it does
  not stop mid-step. `loop` in `lambLooks.ts` is the ground a stride covers at `LAMB_SIZE`: change them together.
- **Art:** three sheets a lamb in `mobile/assets/garden/critters/lambs/` (walk 32, rest 32, butt 48 frames, 281 × 200 cells; the butt is a second take, forehead first, drawn 90 px further on: `BUTT_SHIFT`). A lamb casts no oval shadow.
  The white, black-faced and spotted lambs have their own clips (oil-motion: 3 pictures and 9 clips of 5 s). Grey, brown and
  black are the white one's, recoloured. Sources, prompts and clips: `~/dev/petalpal-motion/lambs/`; packers:
  `mobile/scripts/critters/lambs/pack.py` and `coat.py` (run in that folder, on frames taken out with ffmpeg).
- **Try it:** `npm run web:local`, `http://localhost:8081/?lambs=last`; `__gardenCritters.lamb('butt')` or `('lie')` in the console.

- **Playing** (`critterVisits.ts`): with two lambs or more another one sometimes walks up, they butt foreheads twice and it goes
  home (`planSpar`). Or the lamb goes to one of the dogs: the dog sits and turns to it, gets one soft butt, and then runs after it
  or they part (`planLambPlay`). What each of them does next is told in advance on the Garden's clock (`acts`, `nextAct`). The
  first walk's end always tries a game; later ones now and then. A tap, the rain or a new outfit ends it.
