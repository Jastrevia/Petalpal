// The Year of the Goat lambs (小羊, 2027): six lambs in the colours real sheep have, collected in the
// Collection. Everyone is given two: one from New Year's Day, one more from the Spring Festival, each
// with that holiday's letter (lib/mail-letters.js) or, for someone who missed the letter, from the lambs'
// own page. Each of LAMB_GOALS, small things done in any order, brings one more: six in all.
//
// - Which lamb comes is a surprise: fixed by owner and source, always one not yet owned, so a retry or a
//   race never changes it and nothing is ever doubled.
// - The small things count from the account-local New Year's Day (LAMBS_OPEN_ON) and never reset or end:
//   no streak, no deadline (owner, 2026-12-28).
// - A lamb that came is also an avatar its owner may wear.
// - All six open the New Year avatar frame (User.avatarFrame), worn around any avatar.
import { stableFraction } from "./fairy-runtime.js";
import { holidayDate } from "./holidays.js";
import { localDateForInstant, localMidnightToUtc, normalizeIanaTimezone } from "./ai-periods.js";

export const LAMBS = Object.freeze(["white", "black", "blackface", "grey", "brown", "spotted"]);
export const LAMBS_YEAR = 2027;
// Each lamb is also a portrait its owner may wear as avatar (PUT /users/avatar). It is not part of the
// avatar library (lib/avatars.js): no tier, never a level reward and not in the collection's count.
export const lambAvatar = lambId => `lamb-${lambId}`;
const LAMB_AVATARS = new Set(LAMBS.map(lambAvatar));
export const isLambAvatar = value => typeof value === "string" && LAMB_AVATARS.has(value);
export const LAMBS_OPEN_ON = holidayDate("new-year", LAMBS_YEAR);
// The lambs simply given, by the holiday they come with.
export const LAMB_GIFTS = Object.freeze(["new-year", "spring-festival"].map(id => Object.freeze({ id, from: holidayDate(id, LAMBS_YEAR) })));
export const LAMB_GOALS = Object.freeze([
  Object.freeze({ id: "check-in", needed: 3 }), Object.freeze({ id: "event", needed: 3 }),
  Object.freeze({ id: "journal", needed: 2 }), Object.freeze({ id: "tea", needed: 1 })
]);
export const GOAT_FRAME = "goat-2027";

export class LambError extends Error {
  constructor(code, status, message) { super(message); this.code = code; this.status = status; }
}

const lock = (tx, userId) => tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`year-lambs:${userId}`}))::text AS "locked"`;
const ownedRows = (db, userId) => db.yearLamb.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, select: { lambId: true, source: true, localDate: true } });
async function ownerOf(db, userId, now) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { timezone: true, avatarFrame: true } });
  if (!user) throw new LambError("NOT_FOUND", 404, "Account not found");
  const zone = normalizeIanaTimezone(user.timezone) || "UTC";
  return { zone, today: localDateForInstant(now, zone), frame: user.avatarFrame };
}

// How often each small thing was done since the lambs came.
async function goalCounts(db, userId, zone) {
  const localDate = { gte: LAMBS_OPEN_ON };
  const [checkIns, events, journals, teas] = await Promise.all([
    db.fairyCheckIn.count({ where: { userId, localDate } }),
    db.event.count({ where: { ownerId: userId, localDate } }),
    // A journal page keeps no local date of its own.
    db.journal.count({ where: { userId, createdAt: { gte: localMidnightToUtc(LAMBS_OPEN_ON, zone) } } }),
    db.fairyTeaSession.count({ where: { userId, status: "FINISHED", localDate } })
  ]);
  return { "check-in": checkIns, event: events, journal: journals, tea: teas };
}

// The lamb a source brings: a surprise among those not owned yet; null once all six are home.
export function nextLamb(userId, source, owned) {
  const pool = LAMBS.filter(id => !owned.has(id));
  return pool[Math.floor(stableFraction(`${userId}:${LAMBS_YEAR}:${source}:lamb`) * pool.length) % pool.length] ?? null;
}

async function stateOf(db, userId, owner) {
  if (owner.today < LAMBS_OPEN_ON) return { open: false };
  const [rows, counts] = await Promise.all([ownedRows(db, userId), goalCounts(db, userId, owner.zone)]);
  const came = new Set(rows.map(row => row.source));
  return {
    open: true, total: LAMBS.length, lambs: rows.map(row => ({ id: row.lambId, source: row.source, localDate: row.localDate })),
    gifts: LAMB_GIFTS.map(({ id, from }) => ({ id, from, open: owner.today >= from, claimed: came.has(id) })),
    goals: LAMB_GOALS.map(({ id, needed }) => ({ id, needed, done: Math.min(counts[id], needed), claimed: came.has(id) })),
    frame: { id: GOAT_FRAME, earned: rows.length >= LAMBS.length, worn: owner.frame === GOAT_FRAME }
  };
}

export async function yearLambs(db, { userId, now = new Date() }) {
  return stateOf(db, userId, await ownerOf(db, userId, now));
}

// Gives the lamb of one source inside the caller's transaction; a repeat returns the one it gave.
export async function giveLamb(tx, { userId, source, today, now }) {
  await lock(tx, userId);
  const rows = await ownedRows(tx, userId);
  const before = rows.find(row => row.source === source);
  if (before) return { created: false, lamb: before.lambId };
  const lamb = nextLamb(userId, source, new Set(rows.map(row => row.lambId)));
  if (lamb) {
    await tx.yearLamb.createMany({ data: [{ userId, lambId: lamb, source, localDate: today, createdAt: now }], skipDuplicates: true });
    await tx.avatarOwnership.createMany({ data: [{ userId, avatarId: lambAvatar(lamb), source: "LAMB", createdAt: now }], skipDuplicates: true });
  }
  return { created: Boolean(lamb), lamb };
}

export async function claimLamb(prisma, { userId, source, now = new Date() }) {
  const gift = LAMB_GIFTS.find(item => item.id === source), goal = LAMB_GOALS.find(item => item.id === source);
  if (!gift && !goal) throw new LambError("INVALID", 400, "Unsupported request");
  return prisma.$transaction(async tx => {
    const owner = await ownerOf(tx, userId, now);
    if (owner.today < (gift?.from ?? LAMBS_OPEN_ON)) throw new LambError("NOT_OPEN", 409, "The lambs are not here yet");
    if (goal && !(await tx.yearLamb.findFirst({ where: { userId, source }, select: { lambId: true } }))
      && (await goalCounts(tx, userId, owner.zone))[source] < goal.needed) throw new LambError("NOT_YET", 409, "Not finished yet");
    const given = await giveLamb(tx, { userId, source, today: owner.today, now });
    return { ...given, ...await stateOf(tx, userId, owner) };
  });
}

export async function wearGoatFrame(prisma, { userId, worn, now = new Date() }) {
  if (typeof worn !== "boolean") throw new LambError("INVALID", 400, "worn must be true or false");
  return prisma.$transaction(async tx => {
    const owner = await ownerOf(tx, userId, now);
    if (worn && await tx.yearLamb.count({ where: { userId } }) < LAMBS.length) throw new LambError("NOT_EARNED", 409, "Collect all six lambs first");
    const frame = worn ? GOAT_FRAME : null;
    await tx.user.update({ where: { id: userId }, data: { avatarFrame: frame }, select: { id: true } });
    return stateOf(tx, userId, { ...owner, frame });
  });
}

// Routes: the owner's own lambs only. `app` is already behind sign-in.
export function installYearLambs(app, { db }) {
  const answer = (what, work) => async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await work(req)); }
    catch (error) {
      if (error instanceof LambError) return res.status(error.status).json({ error: error.message, code: error.code });
      console.error(what, error?.code || "error"); res.status(500).json({ error: "The lambs are unavailable right now" });
    }
  };
  const only = (req, ...keys) => {
    if (Object.keys(req.body ?? {}).some(key => !keys.includes(key)) || Object.keys(req.query ?? {}).length) throw new LambError("INVALID", 400, "Unsupported request");
  };
  app.get("/api/collection/lambs", answer("GET lambs error", req => { only(req); return yearLambs(db, { userId: req.auth.userId }); }));
  app.post("/api/collection/lambs/:source/claim", answer("POST lamb claim error", req => { only(req); return claimLamb(db, { userId: req.auth.userId, source: req.params.source }); }));
  app.put("/api/collection/lambs/frame", answer("PUT goat frame error", req => { only(req, "worn"); return wearGoatFrame(db, { userId: req.auth.userId, worn: req.body?.worn }); }));
}
