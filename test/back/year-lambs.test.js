import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import express from "express";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite/vector";
import { isLibraryAvatar } from "../../lib/avatars.js";
import { claimMailGift, mailLetterById } from "../../lib/mail-letters.js";
import { GOAT_FRAME, LAMBS, LAMB_GIFTS, LAMB_GOALS, claimLamb, installYearLambs, isLambAvatar, lambAvatar, nextLamb, wearGoatFrame, yearLambs } from "../../lib/year-lambs.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const at = (localDate, time = "20:00") => new Date(`${localDate}T${time}:00.000Z`);

// In-memory tables behind lib/year-lambs.js. `did`: { userId, table, localDate } or, for a journal, { at }.
function fakeDb(users) {
  const lambs = [], did = [], mail = [], foods = [], avatars = [];
  const count = table => async ({ where }) => did.filter(row => row.table === table && row.userId === (where.userId ?? where.ownerId)
    && (where.localDate ? row.localDate >= where.localDate.gte : row.at >= where.createdAt.gte) && (!where.status || row.status === where.status)).length;
  const tx = {
    $queryRaw: async () => [{ locked: "" }],
    user: { findUnique: async ({ where }) => users[where.id] ?? null, update: async ({ where, data }) => Object.assign(users[where.id], data) },
    yearLamb: {
      findMany: async ({ where }) => lambs.filter(row => row.userId === where.userId),
      findFirst: async ({ where }) => lambs.find(row => row.userId === where.userId && row.source === where.source) ?? null,
      count: async ({ where }) => lambs.filter(row => row.userId === where.userId).length,
      createMany: async ({ data }) => { for (const row of data) if (!lambs.some(item => item.userId === row.userId && (item.lambId === row.lambId || item.source === row.source))) lambs.push(row); }
    },
    avatarOwnership: { findMany: async () => [], createMany: async ({ data }) => { avatars.push(...data); } },
    fairyCheckIn: { count: count("check-in"), findFirst: async () => null }, event: { count: count("event"), findFirst: async () => null },
    journal: { count: count("journal"), findFirst: async () => null }, fairyTeaSession: { count: count("tea") },
    gardenPetFood: { findFirst: async () => null, findMany: async () => [], createMany: async ({ data }) => { foods.push(...data); } },
    mailDelivery: {
      findUnique: async ({ where }) => mail.find(row => row.userId === where.userId_letterId.userId && row.letterId === where.userId_letterId.letterId) ?? null,
      findMany: async ({ where }) => mail.filter(row => row.userId === where.userId && row.claimedAt),
      updateMany: async ({ where, data }) => { const row = mail.find(item => item.userId === where.userId && item.letterId === where.letterId && !item.claimedAt); if (!row) return { count: 0 }; Object.assign(row, data); return { count: 1 }; }
    }
  };
  return { db: { ...tx, $transaction: async work => work(tx) }, lambs, did, mail, foods, avatars };
}
const doAll = (store, userId, day) => {
  for (const goal of LAMB_GOALS) for (let n = 0; n < goal.needed; n++) store.did.push({ userId, table: goal.id, localDate: day, at: at(day), status: "FINISHED" });
};

test("six lambs: two given and one for each of four small things", () => {
  assert.equal(new Set(LAMBS).size, 6);
  assert.equal(LAMB_GIFTS.length + LAMB_GOALS.length, LAMBS.length);
  assert.deepEqual(LAMB_GIFTS, [{ id: "new-year", from: "2027-01-01" }, { id: "spring-festival", from: "2027-02-06" }]);
});

test("which lamb comes is random between people, fixed for one person, and never one already owned", () => {
  const seen = new Map();
  for (let n = 0; n < 1200; n++) { const lamb = nextLamb(`user_${n}`, "new-year", new Set()); seen.set(lamb, (seen.get(lamb) ?? 0) + 1); }
  assert.deepEqual([...seen.keys()].sort(), [...LAMBS].sort());
  for (const [lamb, times] of seen) assert.ok(times > 120, `${lamb} came ${times} times in 1200`);
  assert.equal(nextLamb("user_1", "new-year", new Set()), nextLamb("user_1", "new-year", new Set()));
  assert.equal(nextLamb("user_1", "event", new Set(LAMBS.slice(1))), LAMBS[0]);
  assert.equal(nextLamb("user_1", "event", new Set(LAMBS)), null);
});

test("the lambs open on the account's own New Year's Day, the second gift on its Spring Festival", async () => {
  const store = fakeDb({ alice: { timezone: "America/Vancouver", avatarFrame: null }, bao: { timezone: "Asia/Shanghai", avatarFrame: null } });
  const early = at("2027-01-01", "07:30"); // still New Year's Eve in Vancouver
  assert.deepEqual(await yearLambs(store.db, { userId: "alice", now: early }), { open: false });
  await assert.rejects(claimLamb(store.db, { userId: "alice", source: "new-year", now: early }), { code: "NOT_OPEN" });
  assert.equal((await yearLambs(store.db, { userId: "bao", now: early })).open, true);
  const first = await claimLamb(store.db, { userId: "alice", source: "new-year", now: at("2027-01-01") });
  assert.equal(first.created, true); assert.equal(first.lambs.length, 1);
  assert.deepEqual(first.gifts.map(gift => [gift.id, gift.open, gift.claimed]), [["new-year", true, true], ["spring-festival", false, false]]);
  assert.deepEqual(store.avatars.map(row => [row.userId, row.avatarId, row.source]), [["alice", lambAvatar(first.lamb), "LAMB"]], "the lamb is an avatar too, given once");
  const again = await claimLamb(store.db, { userId: "alice", source: "new-year", now: at("2027-01-02") });
  assert.equal(again.created, false); assert.equal(again.lamb, first.lamb); assert.equal(store.lambs.length, 1);
  await assert.rejects(claimLamb(store.db, { userId: "alice", source: "spring-festival", now: at("2027-02-06", "07:30") }), { code: "NOT_OPEN" });
  const second = await claimLamb(store.db, { userId: "alice", source: "spring-festival", now: at("2027-02-06") });
  assert.equal(second.created, true); assert.notEqual(second.lamb, first.lamb);
});

test("each small thing brings a lamb once it is done; days before New Year's Day do not count and nothing resets", async () => {
  const store = fakeDb({ alice: { timezone: "America/Vancouver", avatarFrame: null } });
  for (let n = 0; n < 5; n++) store.did.push({ userId: "alice", table: "check-in", localDate: "2026-12-31" }, { userId: "bob", table: "check-in", localDate: "2027-01-02" });
  // Written at 23:59 on New Year's Eve in Vancouver, already January 1 in UTC.
  store.did.push({ userId: "alice", table: "journal", at: at("2027-01-01", "07:59") }, { userId: "alice", table: "journal", at: at("2027-01-01", "08:00") });
  // A cup left half made is not tea together.
  store.did.push({ userId: "alice", table: "tea", localDate: "2027-01-03", status: "STARTED" });
  const done = async now => Object.fromEntries((await yearLambs(store.db, { userId: "alice", now })).goals.map(goal => [goal.id, goal.done]));
  assert.deepEqual(await done(at("2027-01-03")), { "check-in": 0, event: 0, journal: 1, tea: 0 });
  await assert.rejects(claimLamb(store.db, { userId: "alice", source: "check-in", now: at("2027-01-03") }), { code: "NOT_YET" });
  for (const day of ["2027-01-04", "2027-02-20", "2027-05-01", "2027-05-02"]) store.did.push({ userId: "alice", table: "check-in", localDate: day });
  assert.equal((await done(at("2027-05-02")))["check-in"], 3, "months apart still count, and the count stops at what is needed");
  assert.equal((await claimLamb(store.db, { userId: "alice", source: "check-in", now: at("2027-05-02") })).created, true);
  await assert.rejects(claimLamb(store.db, { userId: "alice", source: "feed", now: at("2027-05-02") }), { code: "INVALID" });
});

test("all six bring six different lambs and open the frame, which can be worn and taken off", async () => {
  const users = { alice: { timezone: "UTC", avatarFrame: null } }, store = fakeDb(users), now = at("2027-02-06");
  doAll(store, "alice", "2027-01-05");
  const sources = [...LAMB_GOALS.map(goal => goal.id), "new-year"];
  for (const source of sources) await claimLamb(store.db, { userId: "alice", source, now });
  await assert.rejects(wearGoatFrame(store.db, { userId: "alice", worn: true, now }), { code: "NOT_EARNED" });
  const last = await claimLamb(store.db, { userId: "alice", source: "spring-festival", now });
  assert.deepEqual(last.lambs.map(lamb => lamb.id).sort(), [...LAMBS].sort());
  assert.deepEqual(last.frame, { id: GOAT_FRAME, earned: true, worn: false });
  assert.equal((await wearGoatFrame(store.db, { userId: "alice", worn: true, now })).frame.worn, true); assert.equal(users.alice.avatarFrame, GOAT_FRAME);
  assert.equal((await wearGoatFrame(store.db, { userId: "alice", worn: false, now })).frame.worn, false); assert.equal(users.alice.avatarFrame, null);
  await assert.rejects(wearGoatFrame(store.db, { userId: "alice", worn: "yes", now }), { code: "INVALID" });
});

test("the 2027 New Year's and Spring Festival letters bring a lamb; the letter and the page never give it twice", async () => {
  assert.equal(mailLetterById("mail-holiday-new-year-2027").gift.lamb, true);
  assert.equal(mailLetterById("mail-holiday-spring-festival-2027").gift.lamb, true);
  for (const id of ["new-year-2028", "spring-festival-2028", "valentines-2027", "lantern-2027"]) assert.equal(mailLetterById(`mail-holiday-${id}`).gift.lamb, undefined, id);
  const store = fakeDb({ alice: { timezone: "UTC", avatarFrame: null } }), letterId = "mail-holiday-new-year-2027";
  store.mail.push({ userId: "alice", letterId, localDate: "2027-01-01", claimedAt: null, granted: null, content: null });
  const now = at("2027-01-01"), opened = await claimMailGift(store.db, { userId: "alice", letterId, now });
  assert.ok(LAMBS.includes(opened.letter.granted.lamb));
  assert.equal((await claimLamb(store.db, { userId: "alice", source: "new-year", now })).created, false);
  const spring = "mail-holiday-spring-festival-2027", later = at("2027-02-06");
  store.mail.push({ userId: "alice", letterId: spring, localDate: "2027-02-06", claimedAt: null, granted: null, content: null });
  const page = await claimLamb(store.db, { userId: "alice", source: "spring-festival", now: later });
  assert.equal((await claimMailGift(store.db, { userId: "alice", letterId: spring, now: later })).letter.granted.lamb, page.lamb);
  assert.equal(store.lambs.length, 2);
});

test("lamb avatars are their own kind: worn only when owned, never in the library, its rewards or its count", async () => {
  for (const lamb of LAMBS) { assert.equal(isLambAvatar(lambAvatar(lamb)), true); assert.equal(isLibraryAvatar(lambAvatar(lamb)), false); }
  for (const value of ["lamb-", "lamb-gold", "🐑", null]) assert.equal(isLambAvatar(value), false);
  const server = await readFile(path.join(root, "server.js"), "utf8");
  assert.match(server, /if \(\(isLibraryAvatar\(trimmed\) \|\| isLambAvatar\(trimmed\)\) && !await ownsAvatar\(/);
});

test("routes: the signed-in owner's lambs only, with strict bodies", async t => {
  const store = fakeDb({ alice: { timezone: "UTC", avatarFrame: null }, bob: { timezone: "UTC", avatarFrame: null } }), app = express();
  t.mock.timers.enable({ apis: ["Date"], now: at("2027-01-02") });
  app.use(express.json()); app.use((req, _res, next) => { req.auth = { userId: req.get("x-user") }; next(); });
  installYearLambs(app, { db: store.db });
  const server = await new Promise(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  t.after(() => server.close());
  const call = (method, user, suffix = "", body) => fetch(`http://127.0.0.1:${server.address().port}/api/collection/lambs${suffix}`,
    { method, headers: { "x-user": user, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  assert.equal((await call("POST", "alice", "/new-year/claim")).status, 200);
  assert.equal((await (await call("GET", "alice")).json()).lambs.length, 1);
  assert.equal((await (await call("GET", "bob")).json()).lambs.length, 0);
  assert.equal((await call("POST", "alice", "/new-year/claim", { userId: "bob" })).status, 400);
  assert.equal((await call("GET", "alice", "?userId=bob")).status, 400);
  assert.equal((await call("POST", "alice", "/anything/claim")).status, 400);
  assert.equal((await call("POST", "alice", "/event/claim")).status, 409);
  assert.equal((await call("PUT", "alice", "/frame", { worn: true })).status, 409);
});

test("migration: one lamb per kind and per source, deleted with the account", async () => {
  const db = await PGlite.create({ extensions: { vector } });
  try {
    const dir = path.join(root, "prisma/migrations");
    for (const name of (await readdir(dir)).filter(item => /^\d/.test(item)).sort()) await db.exec(await readFile(path.join(dir, name, "migration.sql"), "utf8"));
    await db.exec(`INSERT INTO "User" ("id", "name") VALUES ('u1', 'A')`);
    const add = (lamb, source) => db.query(`INSERT INTO "YearLamb" ("userId", "lambId", "source", "localDate") VALUES ('u1', $1, $2, '2027-01-01')`, [lamb, source]);
    await add("white", "new-year");
    await assert.rejects(add("white", "event")); await assert.rejects(add("black", "new-year"));
    await add("black", "event");
    await db.exec(`DELETE FROM "User" WHERE "id" = 'u1'`);
    assert.equal((await db.query(`SELECT * FROM "YearLamb"`)).rows.length, 0);
  } finally { await db.close(); }
});
