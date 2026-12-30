# Handoff: Activities and the class timetable

Written 2026-12-28. Read [AGENTS.md](../../AGENTS.md) and [WARNING.md](../../WARNING.md) first; they take precedence.

**Activities** is a dock button under Collection (`GardenDock.tsx`, `components/activities/ActivitiesPanel.tsx`) with two cards: the
class timetable and tea with the Fairy. It glows gold each day until opened that day, like the other dock icons.

- **The week** (`TimetableSheet.tsx`, `WeekGrid.tsx`): Monday to Friday, 8:00 to 21:00, wider when a class needs it. Tap an empty
  half hour to put a class there (as long as most of the others, an hour at first), tap a class to change it, drag its lower edge
  to make it longer. Its card has a bar to drag (30 minutes to 4 hours) and 1, 1.5 and 2 hours at one tap. A class may fall on several days;
  its name is optional.
- **Server** ([lib/class-timetable.js](../../lib/class-timetable.js)): `GET`/`PUT /api/activities/timetable`, one row an owner in
  `ClassTimetable` (migration `202612280003_class_timetable`, additive). Times are wall-clock times of the week; see [time.md](../../time.md).
  Names are private: no AI, friend or log reads them.
- **The gift** is for the first timetable saved, once: a rare keepsake. Never for allowing notifications (Apple guideline 5.1.1).
- **After class** (`ClassBreakCard.tsx`): opening the app soon after a class ends, the Fairy offers tea, or just a look around.
- **Reminders** are local notifications the phone schedules itself (`services/classReminders.native.ts`); nothing is pushed and
  `plugins/withLocalNotificationsOnly.js` takes the push entitlement out. They need a NEW native build (1.0.3). In 1.0.2 (over the air) and
  on the web the module is missing: a note says so in place of the switch, and everything else works.
- **An older server** answers 404: the timetable card is hidden.
- **Try it:** `npm run web:local`, `http://localhost:8081/?timetable=full` (a full week), `=over` (a class just ended), `=off` (older server).

## Tea with the Fairy

`TeaTogether.tsx` (the screen), `TeaCanvas.tsx` (one Skia canvas, painted anew each frame), `teaStage.ts` (where everything stands, on any
screen), `teaWater.ts` (the shaders). A tap does the same as a drag.

- **Twelve ingredients** stand in a cabinet that floats over the lake; up to four go in the pot. With ice the water is cold: no steam, and
  the drink goes into a tall glass. All 792 mixtures are drinks (ice alone is not).
- **Recipe book** (图鉴, `TeaRecipeBook.tsx`): 36 recipes in `services/teaRecipes.ts`. A new one is announced with the drink. The server keeps
  them (`FairyTeaRecipe`, migration `202612290001_tea_recipes`, additive); the device keeps them too, so an older server or no connection
  loses nothing. A recipe is not a reward: no points, no gifts.
- **Fairy Bond:** three teas a day, 3 points each; then the tea table rests until tomorrow, and she says so.
- **On the table:** a lamp to light and a music box (own tune, 25 s; silent on a silenced phone, mixes with the owner's own music).
- **Pictures** are painted with Oil Motion; prompts and cutting scripts are in `~/dev/petalpal-motion/activities/`. The book's 36 pictures are
  drawn by `book.cjs` with the game's own water: run it again after changing a colour, a recipe or the cup.
- After dark (the Garden's hours, 7 in the evening to 6 in the morning, on the device's clock) the same table lies in moonlight: `teaNight.ts` darkens
  the scene and adds the light of the lamp, the moon on the lake and fireflies. The lamp starts lit. `?phase=night` shows it in development.
- **From the Garden:** a tap on the tea table there: she takes her chair, then this same screen opens (`tapTea` in `GardenScene.tsx`,
  `gardenPanelBus.ts`). Afterwards she keeps her chair a few minutes or goes for a stroll (`afterTeaHold`).
- **Try it:** `http://localhost:8081/?recipes=some`, then Activities.

**Release order:** production migrations (`202612280003_class_timetable`, `202612290001_tea_recipes`), backend, web, over the air (`npm run hotfix -- --for 1.0.2`), then the 1.0.3
builds for reminders. Steps and store texts: [RELEASE_1_0_3.md](../release/RELEASE_1_0_3.md).
