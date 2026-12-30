// The arithmetic of the class timetable (课程表), without React or the network. A class is on weekdays
// (1 Monday … 7 Sunday) at wall-clock times; they are read on the phone's own clock, since that is the clock
// the student goes to class by (time.md §5). Nothing here uses the account's timezone.
export interface TimetableClass { id: string; name: string; days: number[]; start: string; end: string }
export interface Timetable { classes: TimetableClass[]; endsOn: string | null }

/** Classes closer together than this are one stretch: she only speaks up after the last of them. */
export const BREAK_MINUTES = 20;
/** The reminder comes a little after the bell, once the books are packed. */
export const REMIND_AFTER_MINUTES = 2;
/** How far ahead reminders are laid out; opening the app lays them out again. iOS keeps at most 64 of an app's. */
export const REMIND_DAYS = 14, REMIND_MOST = 40;
/** For this long after a class the Garden still says "class is over". */
export const JUST_FINISHED_MINUTES = 45;

const MINUTE = 60_000;
export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const timeOf = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
export const weekdayOf = (date: Date) => date.getDay() || 7;
export const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const dayAfter = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const clockOn = (day: Date, minutes: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minutes / 60), minutes % 60);

/** The classes of one weekday, in the order they start. */
export const classesOn = (classes: readonly TimetableClass[], weekday: number) =>
  classes.filter(item => item.days.includes(weekday)).sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));

/** The week is laid out in half hours, where nearly every university class begins. */
export const SLOT_MINUTES = 30;
/** Monday to Friday, and the weekend as far as there are classes on it. */
export function daysShown(classes: readonly TimetableClass[]): number[] {
  const last = Math.max(5, ...classes.flatMap(item => item.days));
  return Array.from({ length: last }, (_, index) => index + 1);
}
/** From 8 in the morning to 9 in the evening, and further for a class outside of that. */
export function hoursShown(classes: readonly TimetableClass[]): [number, number] {
  return [Math.min(8, ...classes.map(item => Math.floor(minutesOf(item.start) / 60))), Math.max(21, ...classes.map(item => Math.ceil(minutesOf(item.end) / 60)))];
}
/** The classes of a day side by side where they overlap: each one's lane, and how many lanes its cluster has. */
export function lanesOn(classes: readonly TimetableClass[], weekday: number): { item: TimetableClass; lane: number; lanes: number }[] {
  const placed: { item: TimetableClass; lane: number; lanes: number }[] = [];
  let cluster: typeof placed = [], ends: string[] = [];
  const close = () => { for (const entry of cluster) entry.lanes = ends.length; placed.push(...cluster); cluster = []; ends = []; };
  for (const item of classesOn(classes, weekday)) {
    if (cluster.length && ends.every(end => end <= item.start)) close();
    const free = ends.findIndex(end => end <= item.start), lane = free < 0 ? ends.length : free;
    ends[lane] = item.end;
    cluster.push({ item, lane, lanes: 1 });
  }
  close();
  return placed;
}
/** How long a class is set by hand (a drag, in steps), and the last minute a class can end. */
export const LENGTH_STEP = 10, SHORTEST = 30, LONGEST = 240, LATEST_END = 23 * 60 + 55;
export const lengthOf = (item: TimetableClass) => minutesOf(item.end) - minutesOf(item.start);
/** The class, lasting `minutes`: in whole steps, never too short to see, and over before midnight. */
export function lasting(item: TimetableClass, minutes: number): TimetableClass {
  const length = Math.max(SHORTEST, Math.round(minutes / LENGTH_STEP) * LENGTH_STEP);
  return { ...item, end: timeOf(Math.min(LATEST_END, minutesOf(item.start) + length)) };
}
/** How long most of the week's classes last (of two as common, the one put in last); an hour to begin with. */
export function usualLength(classes: readonly TimetableClass[]): number {
  const times = new Map<number, number>();
  for (const item of classes) times.set(lengthOf(item), (times.get(lengthOf(item)) ?? 0) + item.days.length);
  return classes.reduce((best, item) => ((times.get(lengthOf(item)) ?? 0) >= (times.get(best) ?? 0) ? lengthOf(item) : best), 60);
}
/** A new class where the week was tapped. */
export function classAt(id: string, day: number, start: string, length = 60): TimetableClass {
  return { id, name: '', days: [day], start, end: timeOf(Math.min(LATEST_END, minutesOf(start) + length)) };
}

/** The minutes of a weekday at which a stretch of classes ends and a real break begins. */
export function breaksOn(classes: readonly TimetableClass[], weekday: number): number[] {
  const breaks: number[] = [];
  let end = -1;
  for (const item of classesOn(classes, weekday)) {
    if (end >= 0 && minutesOf(item.start) - end >= BREAK_MINUTES) breaks.push(end);
    end = Math.max(end, minutesOf(item.end));
  }
  return end >= 0 ? [...breaks, end] : breaks;
}

/** When the next reminders come: after each stretch of classes, to the last day of term, never in the past. */
export function reminderTimes({ classes, endsOn }: Timetable, now: Date): Date[] {
  const times: Date[] = [];
  for (let ahead = 0; ahead < REMIND_DAYS; ahead++) {
    const day = dayAfter(now, ahead);
    if (endsOn && dateKey(day) > endsOn) break;
    for (const minutes of breaksOn(classes, weekdayOf(day))) {
      const at = new Date(clockOn(day, minutes).getTime() + REMIND_AFTER_MINUTES * MINUTE);
      if (at > now) times.push(at);
      if (times.length >= REMIND_MOST) return times;
    }
  }
  return times;
}

/** The end of the classes that finished just now (null: none, or another one is about to start or running). */
export function justFinished({ classes, endsOn }: Timetable, now: Date): Date | null {
  if (endsOn && dateKey(now) > endsOn) return null;
  const minutes = now.getHours() * 60 + now.getMinutes(), today = weekdayOf(now);
  if (classesOn(classes, today).some(item => minutesOf(item.start) <= minutes && minutes < minutesOf(item.end))) return null;
  const last = breaksOn(classes, today).filter(end => end <= minutes).pop();
  return last === undefined || minutes - last > JUST_FINISHED_MINUTES ? null : clockOn(now, last);
}

/** The next class to begin within a week, for the tile (null: none, or term is over). */
export function nextClass({ classes, endsOn }: Timetable, now: Date): { item: TimetableClass; ahead: number } | null {
  const minutes = now.getHours() * 60 + now.getMinutes();
  for (let ahead = 0; ahead <= 7; ahead++) {
    const day = dayAfter(now, ahead);
    if (endsOn && dateKey(day) > endsOn) return null;
    const item = classesOn(classes, weekdayOf(day)).find(entry => ahead > 0 || minutesOf(entry.start) > minutes);
    if (item) return { item, ahead };
  }
  return null;
}

/** The Sunday that ends the term's `weeks`-th week, this week being the first. */
export const endOfWeeks = (now: Date, weeks: number) => dateKey(dayAfter(now, 7 - weekdayOf(now) + (weeks - 1) * 7));
/** How many weeks are left until `endsOn`, this one included (0: term is over). */
export function weeksLeft(now: Date, endsOn: string): number {
  const [year, month, day] = endsOn.split('-').map(Number), monday = dayAfter(now, 1 - weekdayOf(now));
  if (endsOn < dateKey(now)) return 0;
  // Counted in calendar days, so a clock change in between does not matter.
  return Math.floor(Math.round((Date.UTC(year, month - 1, day) - Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate())) / 86_400_000) / 7) + 1;
}
