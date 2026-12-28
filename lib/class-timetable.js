// Class timetable (课程表), in Activities under Collection (owner, 2026-12-28): a student writes down when
// classes end, and the app says "class is over, come and rest" then. The reminder itself is made on the
// phone (mobile/src/services/classReminders.native.ts); the server only keeps the timetable, so it is there on
// every device, and gives the one gift for filling it in.
//
// - Times are wall-clock times of the week, with no timezone: a class is at 10:00 where the student is.
// - The gift is for the timetable, once, and never for allowing notifications (Apple guideline 5.1.1): one of
//   PPL's rare keepsakes, one not owned yet while there is one.
// - Class names are optional and private: only their owner's routes read them; no AI, friend or log ever does.
import { stableFraction } from "./fairy-runtime.js";
import { KEEPSAKES_BY_ID, keepsakesOf } from "./fairy-keepsakes.js";
import { localDateForInstant, normalizeIanaTimezone } from "./ai-periods.js";

export const TIMETABLE_RULES = Object.freeze({ maxClasses: 30, maxName: 24 });
const KEEPSAKE_REASON = "TIMETABLE";
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/, DATE = /^\d{4}-\d{2}-\d{2}$/, ID = /^[A-Za-z0-9_-]{1,24}$/;

export class TimetableError extends Error {
  constructor(code, status, message) { super(message); this.code = code; this.status = status; }
}
const invalid = message => new TimetableError("INVALID", 400, message);
const realDate = value => DATE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

// What the app may save: at most 30 classes, each on one or more weekdays (1 Monday … 7 Sunday).
export function readTimetable(body) {
  if (!body || typeof body !== "object" || Object.keys(body).some(key => !["classes", "endsOn"].includes(key))) throw invalid("Unsupported request");
  const { classes, endsOn = null } = body;
  if (!Array.isArray(classes) || classes.length > TIMETABLE_RULES.maxClasses) throw invalid(`Keep it to ${TIMETABLE_RULES.maxClasses} classes`);
  if (endsOn !== null && (typeof endsOn !== "string" || !realDate(endsOn))) throw invalid("endsOn must be a date");
  const ids = new Set();
  return { endsOn, classes: classes.map(item => {
    if (!item || typeof item !== "object" || Object.keys(item).some(key => !["id", "name", "days", "start", "end"].includes(key))) throw invalid("Unsupported class");
    const { id, name = "", days, start, end } = item;
    if (typeof id !== "string" || !ID.test(id) || ids.has(id)) throw invalid("Each class needs its own id");
    ids.add(id);
    if (typeof name !== "string") throw invalid("A class name must be text");
    const clean = name.replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim();
    if ([...clean].length > TIMETABLE_RULES.maxName) throw invalid("That class name is too long");
    if (!Array.isArray(days) || !days.length || days.length > 7 || new Set(days).size !== days.length || days.some(day => !Number.isInteger(day) || day < 1 || day > 7)) throw invalid("Choose the weekdays of the class");
    if (typeof start !== "string" || typeof end !== "string" || !TIME.test(start) || !TIME.test(end) || end <= start) throw invalid("A class must end after it starts");
    return { id, name: clean, days: [...days].sort((a, b) => a - b), start, end };
  }) };
}

const giftOf = row => {
  const kept = KEEPSAKES_BY_ID.get(row?.giftKeepsake);
  return kept ? { id: kept.id, name: kept.name, note: kept.note } : null;
};
const present = row => ({ classes: row?.classes ?? [], endsOn: row?.endsOn ?? null, gift: giftOf(row) });

export async function timetable(db, { userId }) {
  return present(await db.classTimetable.findUnique({ where: { userId } }));
}

// The keepsake for the first timetable: fixed by owner, one not collected yet, else any rare one.
export function timetableKeepsake(userId, owned) {
  const rare = keepsakesOf("RARE"), fresh = rare.filter(item => !owned.has(item.id)), pool = fresh.length ? fresh : rare;
  return pool[Math.floor(stableFraction(`${userId}:timetable:keepsake`) * pool.length) % pool.length].id;
}

export async function saveTimetable(prisma, { userId, body, now = new Date() }) {
  const next = readTimetable(body);
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`class-timetable:${userId}`}))::text AS "locked"`;
    const user = await tx.user.findUnique({ where: { id: userId }, select: { timezone: true } });
    if (!user) throw new TimetableError("NOT_FOUND", 404, "Account not found");
    const before = await tx.classTimetable.findUnique({ where: { userId } });
    const giving = next.classes.length > 0 && !before?.giftKeepsake;
    let giftKeepsake = before?.giftKeepsake ?? null;
    if (giving) {
      const owned = new Set((await tx.fairyKeepsakeGrant.findMany({ where: { userId }, select: { keepsakeId: true } })).map(item => item.keepsakeId));
      giftKeepsake = timetableKeepsake(userId, owned);
      await tx.fairyKeepsakeGrant.createMany({ data: [{ userId, keepsakeId: giftKeepsake, reason: KEEPSAKE_REASON,
        localDate: localDateForInstant(now, normalizeIanaTimezone(user.timezone) || "UTC"), createdAt: now }], skipDuplicates: true });
    }
    const row = await tx.classTimetable.upsert({ where: { userId }, create: { userId, ...next, giftKeepsake }, update: { ...next, giftKeepsake } });
    return { ...present(row), given: giving };
  });
}

// Routes: the owner's own timetable only. `app` is already behind sign-in.
export function installClassTimetable(app, { db }) {
  const answer = (what, work) => async (req, res) => {
    try {
      if (Object.keys(req.query ?? {}).length) throw invalid("Unsupported request");
      res.set("Cache-Control", "no-store").json(await work(req));
    } catch (error) {
      if (error instanceof TimetableError) return res.status(error.status).json({ error: error.message, code: error.code });
      console.error(what, error?.code || "error"); res.status(500).json({ error: "The timetable is unavailable right now" });
    }
  };
  app.get("/api/activities/timetable", answer("GET timetable error", req => timetable(db, { userId: req.auth.userId })));
  app.put("/api/activities/timetable", answer("PUT timetable error", req => saveTimetable(db, { userId: req.auth.userId, body: req.body })));
}
