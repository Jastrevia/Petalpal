# Handoff: Activities and the class timetable

Written 2026-12-28. Read [AGENTS.md](../../AGENTS.md) and [WARNING.md](../../WARNING.md) first; they take precedence.

**Activities** is a dock button under Collection (`GardenDock.tsx`, `components/activities/ActivitiesPanel.tsx`) with two cards: the
class timetable and tea with the Fairy. It glows gold each day until opened that day, like the other dock icons.

- **The week** (`TimetableSheet.tsx`, `WeekGrid.tsx`): Monday to Friday, 8:00 to 21:00, wider when a class needs it. Tap an empty
  half hour to put a class there (50 minutes, 80 on Tuesday and Thursday), tap a class to change it. A class may fall on several days;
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

**Release order:** production migration, backend, web, over the air, then the 1.0.3 builds for reminders.

Not in this change: tea as a drag-the-ingredients game. Its code and scene are kept in `~/dev/petalpal-motion/activities/` until its art is painted.
