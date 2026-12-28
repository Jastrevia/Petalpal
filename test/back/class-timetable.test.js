import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import express from "express";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite/vector";
import { keepsakesOf } from "../../lib/fairy-keepsakes.js";
import { installClassTimetable, readTimetable, saveTimetable, timetable, timetableKeepsake, TIMETABLE_RULES } from "../../lib/class-timetable.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const RARE = keepsakesOf("RARE").map(item => item.id);
const maths = { id: "c1", name: "Maths", days: [1, 3, 5], start: "10:00", end: "10:50" };
function fakeDb() {
  const rows = new Map(), grants = [];
  const tx = {
    $queryRaw: async () => [{ locked: "" }],
    user: { findUnique: async ({ where }) => ["alice", "bob"].includes(where.id) ? { timezone: "America/Vancouver" } : null },
    classTimetable: { findUnique: async ({ where }) => rows.get(where.userId) ?? null,
      upsert: async ({ where, create, update }) => { const row = rows.has(where.userId) ? { ...rows.get(where.userId), ...update } : create; rows.set(where.userId, row); return row; } },
    fairyKeepsakeGrant: { findMany: async ({ where }) => grants.filter(item => item.userId === where.userId), createMany: async ({ data }) => { grants.push(...data); } }
  };
  return { db: { ...tx, $transaction: async work => work(tx) }, rows, grants };
}

test("a timetable is weekdays and wall-clock times, tidied; anything else is refused", () => {
  const saved = readTimetable({ classes: [{ ...maths, name: "  Linear \n algebra\u200b ", days: [5, 1, 3] }], endsOn: "2027-04-18" });
  assert.deepEqual(saved, { endsOn: "2027-04-18", classes: [{ ...maths, name: "Linear algebra" }] });
  assert.deepEqual(readTimetable({ classes: [] }), { classes: [], endsOn: null });
  const bad = change => assert.throws(() => readTimetable({ classes: [{ ...maths, ...change }] }), { code: "INVALID" }, JSON.stringify(change));
  for (const change of [{ days: [] }, { days: [0] }, { days: [8] }, { days: [1, 1] }, { days: "1" }, { start: "9:00" }, { start: "24:00" }, { end: "10:00" }, { end: "09:00" },
    { name: "x".repeat(25) }, { name: 3 }, { id: "" }, { id: "a b" }, { room: "A1" }]) bad(change);
  for (const body of [null, {}, { classes: {} }, { classes: [maths, maths] }, { classes: [], userId: "bob" }, { classes: [], endsOn: "2027-02-30" }, { classes: [], endsOn: "soon" },
    { classes: Array.from({ length: TIMETABLE_RULES.maxClasses + 1 }, (_, n) => ({ ...maths, id: `c${n}` })) }]) assert.throws(() => readTimetable(body), { code: "INVALID" });
});

test("the first timetable brings one rare keepsake, once, whatever happens to the timetable later", async () => {
  const { db, grants } = fakeDb(), now = new Date("2027-01-08T05:00:00Z"); // still 7 January in Vancouver
  assert.deepEqual(await timetable(db, { userId: "alice" }), { classes: [], endsOn: null, gift: null });
  assert.equal((await saveTimetable(db, { userId: "alice", body: { classes: [] }, now })).given, false, "an empty one brings nothing");
  const first = await saveTimetable(db, { userId: "alice", body: { classes: [maths] }, now });
  assert.equal(first.given, true); assert.ok(RARE.includes(first.gift.id)); assert.ok(first.gift.name["zh-Hans"] && first.gift.note.en);
  assert.deepEqual(grants.map(({ keepsakeId, reason, localDate }) => ({ keepsakeId, reason, localDate })), [{ keepsakeId: first.gift.id, reason: "TIMETABLE", localDate: "2027-01-07" }]);
  await saveTimetable(db, { userId: "alice", body: { classes: [] }, now });
  const again = await saveTimetable(db, { userId: "alice", body: { classes: [maths], endsOn: "2027-04-18" }, now });
  assert.equal(again.given, false); assert.equal(again.gift.id, first.gift.id); assert.equal(grants.length, 1);
  assert.deepEqual((await timetable(db, { userId: "alice" })).classes, [maths]);
  await assert.rejects(saveTimetable(db, { userId: "nobody", body: { classes: [maths] } }), { code: "NOT_FOUND" });
});

test("the keepsake is one not owned yet; with every rare one owned it is still a rare one", () => {
  for (let n = 0; n < 60; n++) assert.equal(timetableKeepsake(`u${n}`, new Set(RARE.slice(1))), RARE[0]);
  assert.ok(RARE.includes(timetableKeepsake("u1", new Set(RARE))));
  assert.equal(timetableKeepsake("u1", new Set()), timetableKeepsake("u1", new Set()));
});

test("routes: the signed-in owner's own timetable, strict bodies", async t => {
  const store = fakeDb(), app = express();
  app.use(express.json()); app.use((req, _res, next) => { req.auth = { userId: req.get("x-user") }; next(); });
  installClassTimetable(app, { db: store.db });
  const server = await new Promise(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  t.after(() => server.close());
  const call = (method, user, body, query = "") => fetch(`http://127.0.0.1:${server.address().port}/api/activities/timetable${query}`,
    { method, headers: { "x-user": user, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  assert.equal((await call("PUT", "alice", { classes: [maths] })).status, 200);
  const mine = await call("GET", "alice"); assert.equal(mine.headers.get("cache-control"), "no-store"); assert.equal((await mine.json()).classes.length, 1);
  assert.equal((await (await call("GET", "bob")).json()).classes.length, 0);
  assert.equal((await call("GET", "bob", null, "?userId=alice")).status, 400);
  assert.equal((await call("PUT", "bob", { classes: [], userId: "alice" })).status, 400);
  assert.match(await readFile(path.join(root, "server.js"), "utf8"), /installClassTimetable\(app, \{ db: prisma \}\)/);
});

test("migration: one timetable per account, gone with it", async () => {
  const db = await PGlite.create({ extensions: { vector } });
  try {
    const dir = path.join(root, "prisma/migrations");
    for (const name of (await readdir(dir)).filter(item => /^\d/.test(item)).sort()) await db.exec(await readFile(path.join(dir, name, "migration.sql"), "utf8"));
    await db.exec(`INSERT INTO "User" ("id", "name") VALUES ('u1', 'A')`);
    const add = () => db.query(`INSERT INTO "ClassTimetable" ("userId", "classes", "updatedAt") VALUES ('u1', $1, now())`, [JSON.stringify([maths])]);
    await add(); await assert.rejects(add());
    await db.exec(`DELETE FROM "User" WHERE "id" = 'u1'`);
    assert.equal((await db.query(`SELECT * FROM "ClassTimetable"`)).rows.length, 0);
  } finally { await db.close(); }
});
