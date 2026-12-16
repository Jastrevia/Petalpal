import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import express from "express";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite/vector";
import { avatarTier, avatarsOfTier } from "../../lib/avatars.js";
import { FALLBACK_FOODS, HOLIDAY_FOODS, HOLIDAY_PIECES, WELCOME_SERIES, dueWelcomeLetter, mailAvatar, mailLetterById } from "../../lib/mail-letters.js";
import { HOLIDAY_IDS, HOLIDAY_WINDOW_DAYS, holidaysOpen } from "../../lib/holidays.js";
import { installMailbox } from "../../lib/mailbox.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
// 20:00 UTC is 13:00 in Vancouver on these dates; 07:30 UTC on the 17th is still the 16th there.
const at = (localDate, time = "20:00") => new Date(`${localDate}T${time}:00.000Z`);

// In-memory tables behind the calls lib/mail-letters.js and lib/mailbox.js make.
function fakeDb(users) {
  const mail = [], avatars = [], foods = [], states = [];
  const tx = {
    $queryRaw: async () => [{ locked: "" }],
    user: { findUnique: async ({ where }) => users[where.id] ?? null },
    mailDelivery: {
      findMany: async ({ where }) => mail.filter(row => row.userId === where.userId && (where.claimedAt?.not !== null || row.claimedAt)).sort((a, b) => a.deliveredAt - b.deliveredAt),
      findUnique: async ({ where }) => mail.find(row => row.userId === where.userId_letterId.userId && row.letterId === where.userId_letterId.letterId) ?? null,
      createMany: async ({ data }) => { for (const row of data) if (!mail.some(item => item.userId === row.userId && item.letterId === row.letterId)) mail.push({ claimedAt: null, granted: null, ...row }); },
      updateMany: async ({ where, data }) => {
        const row = mail.find(item => item.userId === where.userId && item.letterId === where.letterId && item.claimedAt === where.claimedAt);
        if (!row) return { count: 0 };
        Object.assign(row, data); return { count: 1 };
      }
    },
    avatarOwnership: {
      findMany: async ({ where }) => avatars.filter(row => row.userId === where.userId),
      createMany: async ({ data }) => { for (const row of data) if (!avatars.some(item => item.userId === row.userId && item.avatarId === row.avatarId)) avatars.push(row); }
    },
    gardenPetFood: {
      findMany: async ({ where }) => foods.filter(row => row.userId === where.userId && where.awardKey.in.includes(row.awardKey)),
      createMany: async ({ data }) => { foods.push(...data); }
    },
    mailboxLetterState: {
      findMany: async ({ where }) => states.filter(row => row.userId === where.userId),
      findUnique: async ({ where }) => states.find(row => row.userId === where.userId_letterId.userId && row.letterId === where.userId_letterId.letterId) ?? null,
      upsert: async ({ where, create }) => {
        let row = states.find(item => item.userId === where.userId_letterId.userId && item.letterId === where.userId_letterId.letterId);
        if (!row) { row = { ...create, deletedAt: null }; states.push(row); }
        return row;
      },
      updateMany: async ({ where, data }) => {
        const row = states.find(item => item.userId === where.userId && item.letterId === where.letterId && !item.deletedAt);
        if (!row) return { count: 0 };
        Object.assign(row, data); return { count: 1 };
      }
    }
  };
  return { db: { ...tx, $transaction: async operation => operation(tx) }, mail, avatars, foods };
}

async function client(t, users) {
  const store = fakeDb(users), app = express();
  let now = at("2026-12-16");
  t.mock.timers.enable({ apis: ["Date"], now });
  app.use(express.json());
  app.use((req, _res, next) => { req.auth = { userId: req.get("x-user") }; next(); });
  installMailbox(app, { db: store.db });
  const server = await new Promise(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}/mailbox`;
  const call = (method, user, suffix) => fetch(`${base}${suffix}`, { method, headers: { "x-user": user } });
  return { ...store,
    setNow(value) { now = value; t.mock.timers.setTime(now.getTime()); },
    mail: async user => (await call("GET", user, "/mail")).json(),
    claim: (user, id) => call("POST", user, `/mail/${id}/claim`),
    read: (user, id) => call("PUT", user, `/letters/${id}/read`),
    remove: (user, id) => call("DELETE", user, `/letters/${id}`) };
}

test("welcome series: five letters, at most one per local day, none before its day, none lost after a gap", () => {
  assert.deepEqual(WELCOME_SERIES.map(letter => letter.day), [0, 1, 2, 4, 6]);
  const rows = [];
  const deliver = today => { const due = dueWelcomeLetter(rows, today); if (due) rows.push({ letterId: due.id, localDate: today }); return due?.id ?? null; };
  assert.equal(deliver("2026-12-16"), "mail-welcome-1");
  assert.equal(deliver("2026-12-16"), null, "one a day");
  assert.equal(deliver("2026-12-17"), "mail-welcome-2");
  assert.equal(deliver("2026-12-18"), "mail-welcome-3");
  assert.equal(deliver("2026-12-19"), null, "letter 4 waits for day 4");
  assert.equal(deliver("2026-12-20"), "mail-welcome-4");
  // Away for two weeks: the last letter comes on return, nothing is skipped.
  assert.equal(deliver("2027-01-03"), "mail-welcome-5");
  assert.equal(deliver("2027-01-04"), null, "the series is done");
});

test("an avatar gift is never one the owner has; it steps down a tier, and is null once all are owned", () => {
  const tier2 = avatarsOfTier(2);
  const first = mailAvatar("user_1", "mail-welcome-5", 2, new Set());
  assert.equal(avatarTier(first), 2);
  assert.equal(mailAvatar("user_1", "mail-welcome-5", 2, new Set()), first, "fixed by owner and letter");
  assert.equal(avatarTier(mailAvatar("user_1", "mail-welcome-5", 2, new Set(tier2))), 1);
  assert.equal(mailAvatar("user_1", "mail-welcome-5", 2, new Set([...tier2, ...avatarsOfTier(1)])), null);
});

test("routes: the first visit brings the welcome letter; its gift is claimed once and only by its owner", async t => {
  const api = await client(t, { alice: { timezone: "America/Vancouver" }, bob: { timezone: "Asia/Shanghai" } });
  const [letter] = (await api.mail("alice")).letters;
  assert.deepEqual(letter, { id: "mail-welcome-1", localDate: "2026-12-16", gift: { foods: 10 }, claimed: false, granted: null });
  assert.equal((await api.mail("alice")).letters.length, 1, "visiting again the same day brings nothing new");
  // Bob has his own mailbox: he cannot claim, read or delete Alice's letter.
  assert.equal((await api.claim("bob", "mail-welcome-1")).status, 404);
  assert.equal((await api.read("bob", "mail-welcome-1")).status, 404);
  assert.equal((await api.remove("bob", "mail-welcome-1")).status, 404);
  // Unknown or undelivered letters are refused.
  assert.equal((await api.claim("alice", "mail-unknown")).status, 400);
  assert.equal((await api.claim("alice", "mail-welcome-2")).status, 404);
  // A letter with an unclaimed gift is read but not put away.
  assert.equal((await api.read("alice", "mail-welcome-1")).status, 200);
  const early = await api.remove("alice", "mail-welcome-1");
  assert.equal(early.status, 409); assert.equal((await early.json()).code, "GIFT_UNCLAIMED");
  const claimed = await (await api.claim("alice", "mail-welcome-1")).json();
  assert.equal(claimed.created, true);
  assert.equal(claimed.letter.granted.foods.length, 10);
  assert.equal(api.foods.filter(row => row.userId === "alice" && row.reason === "MAIL").length, 10);
  const again = await (await api.claim("alice", "mail-welcome-1")).json();
  assert.equal(again.created, false);
  assert.equal(api.foods.filter(row => row.userId === "alice").length, 10, "a repeat gives nothing");
  assert.equal((await api.remove("alice", "mail-welcome-1")).status, 200);
});

test("routes: the next letter follows the account's local day, and the last one gives a Bloom avatar", async t => {
  const api = await client(t, { alice: { timezone: "America/Vancouver" } });
  await api.mail("alice");
  api.setNow(at("2026-12-17", "07:30")); // still 2026-12-16 in Vancouver
  assert.equal((await api.mail("alice")).letters.length, 1);
  for (const [date, count] of [["2026-12-17", 2], ["2026-12-18", 3], ["2026-12-20", 4], ["2026-12-22", 5]]) {
    api.setNow(at(date));
    assert.equal((await api.mail("alice")).letters.length, count, date);
  }
  const avatar = await (await api.claim("alice", "mail-welcome-5")).json();
  assert.equal(avatarTier(avatar.letter.granted.avatar), 2);
  assert.deepEqual(api.avatars.map(row => [row.avatarId, row.source]), [[avatar.letter.granted.avatar, "MAIL"]]);
  assert.equal(api.foods.length, 0, "an avatar letter gives no treats while an avatar is left");
});

test("routes: with every avatar owned, an avatar letter gives treats instead", async t => {
  const api = await client(t, { alice: { timezone: "UTC" } });
  for (const id of [...avatarsOfTier(1), ...avatarsOfTier(2)]) api.avatars.push({ userId: "alice", avatarId: id, source: "LEVEL" });
  for (const [date] of [["2026-12-16"], ["2026-12-17"], ["2026-12-18"]]) { api.setNow(at(date)); await api.mail("alice"); }
  const result = await (await api.claim("alice", "mail-welcome-3")).json();
  assert.equal(result.letter.granted.avatar, null);
  assert.equal(result.letter.granted.foods.length, FALLBACK_FOODS);
});

test("every personal letter has text in both languages in the app", async () => {
  const source = await readFile(path.join(root, "mobile/src/components/mailbox/mailLetters.ts"), "utf8");
  for (const { id } of WELCOME_SERIES) assert.equal(source.split(`'${id}'`).length - 1 >= 2, true, `${id} has en and zh-Hans text`);
  for (const id of HOLIDAY_IDS) assert.equal(source.split(`'mail-holiday-${id}'`).length - 1 >= 2, true, `${id} has en and zh-Hans text`);
  const art = await readFile(path.join(root, "mobile/src/components/mailbox/holidayArt.ts"), "utf8");
  for (const id of HOLIDAY_IDS) assert.match(art, new RegExp(`assets/mailbox/stamps/${id}\\.webp`), `${id} has a stamp`);
  for (const pieces of Object.values(HOLIDAY_PIECES)) for (const piece of pieces)
    assert.match(art, new RegExp(`assets/mailbox/holiday-outfits/${piece.petId}-${piece.id}\\.webp`), `${piece.id} has art`);
});

test("holiday calendar: each holiday's letter window is its local day and the six days after", () => {
  assert.equal(HOLIDAY_WINDOW_DAYS, 7);
  const ids = today => holidaysOpen(today).map(open => `${open.holiday}-${open.year}`);
  assert.deepEqual(ids("2026-12-24"), []);
  assert.deepEqual(ids("2026-12-25"), ["christmas-2026"]);
  assert.deepEqual(ids("2026-12-31"), ["christmas-2026"]);
  assert.deepEqual(ids("2027-01-01"), ["new-year-2027"], "Christmas's window has closed, New Year's opens");
  assert.deepEqual(ids("2027-02-06"), ["spring-festival-2027"]);
  assert.deepEqual(ids("2027-02-13"), [], "the Spring Festival window ends after seven days");
  assert.deepEqual(ids("2027-02-20"), ["valentines-2027", "lantern-2027"], "two windows can overlap");
  assert.deepEqual(ids("2027-09-15"), ["mid-autumn-2027"]);
  assert.equal(mailLetterById("mail-holiday-qixi-2040"), null, "a year past the lunar table is no letter");
  assert.equal(mailLetterById("mail-holiday-easter-2027"), null);
  assert.deepEqual(mailLetterById("mail-holiday-qixi-2027").gift, { stamp: "qixi", foods: HOLIDAY_FOODS });
});

test("routes: a holiday letter arrives on the holiday's local day with its stamp, treats and the dogs' pieces, once", async t => {
  const api = await client(t, { alice: { timezone: "America/Vancouver" } });
  api.setNow(at("2026-12-25", "07:30")); // still Christmas Eve in Vancouver
  assert.deepEqual((await api.mail("alice")).letters.map(letter => letter.id), ["mail-welcome-1"]);
  api.setNow(at("2026-12-25"));
  const letters = (await api.mail("alice")).letters;
  assert.deepEqual(letters.map(letter => letter.id), ["mail-welcome-1", "mail-welcome-2", "mail-holiday-christmas-2026"], "the welcome series goes on beside it");
  const christmas = letters.at(-1);
  assert.equal(christmas.holiday, "christmas"); assert.equal(christmas.year, 2026); assert.equal(christmas.localDate, "2026-12-25");
  assert.deepEqual(christmas.gift.pieces, [{ petId: "puppy", id: "holly-wreath" }, { petId: "maltese", id: "christmas-bell" }]);
  assert.equal((await api.read("alice", "mail-holiday-christmas-2026")).status, 200);
  assert.equal((await api.remove("alice", "mail-holiday-christmas-2026")).status, 409, "kept until its gift is opened");
  const claimed = (await (await api.claim("alice", "mail-holiday-christmas-2026")).json()).letter.granted;
  assert.equal(claimed.stamp, "christmas");
  assert.deepEqual(claimed.pieces, christmas.gift.pieces);
  assert.equal(claimed.foods.length, HOLIDAY_FOODS);
  assert.equal((await (await api.claim("alice", "mail-holiday-christmas-2026")).json()).created, false);
  // Not delivered to anyone else, and not delivered after its week.
  assert.equal((await api.claim("bob", "mail-holiday-christmas-2026")).status, 404);
  api.setNow(at("2027-01-01"));
  assert.equal((await api.mail("alice")).letters.filter(letter => letter.holiday).map(letter => letter.id).join(), "mail-holiday-christmas-2026,mail-holiday-new-year-2027");
});

test("routes: a holiday letter missed on the day still comes that week; a piece already given becomes treats", async t => {
  const api = await client(t, { alice: { timezone: "UTC" } });
  api.setNow(at("2026-12-31"));
  await api.mail("alice");
  await api.claim("alice", "mail-holiday-christmas-2026");
  api.setNow(at("2027-12-27")); // next Christmas, two days late
  assert.equal((await api.mail("alice")).letters.some(letter => letter.id === "mail-holiday-christmas-2027"), true);
  const granted = (await (await api.claim("alice", "mail-holiday-christmas-2027")).json()).letter.granted;
  assert.equal(granted.stamp, "christmas");
  assert.deepEqual(granted.pieces, []);
  assert.equal(granted.foods.length, HOLIDAY_FOODS + FALLBACK_FOODS);
});

test("migration: one delivery per owner per letter, removed with the account", async () => {
  const db = new PGlite({ extensions: { vector } });
  try {
    const names = (await readdir(path.join(root, "prisma/migrations"), { withFileTypes: true }))
      .filter(item => item.isDirectory()).map(item => item.name).sort();
    for (const name of names) await db.exec(await readFile(path.join(root, "prisma/migrations", name, "migration.sql"), "utf8"));
    await db.exec(`INSERT INTO "User" (id, name) VALUES ('owner', 'Owner'), ('other', 'Other');
      INSERT INTO "MailDelivery" ("userId", "letterId", "localDate") VALUES ('owner', 'mail-welcome-1', '2026-12-16'), ('other', 'mail-welcome-1', '2026-12-16');`);
    await assert.rejects(db.exec(`INSERT INTO "MailDelivery" ("userId", "letterId", "localDate") VALUES ('owner', 'mail-welcome-1', '2026-12-17')`), /unique|duplicate/i);
    const claimed = await db.query(`UPDATE "MailDelivery" SET "claimedAt" = now(), granted = '{"foods":[]}' WHERE "userId" = 'owner' AND "claimedAt" IS NULL`);
    assert.equal(claimed.affectedRows, 1);
    await db.exec(`DELETE FROM "User" WHERE id = 'owner'`);
    assert.deepEqual((await db.query(`SELECT "userId" FROM "MailDelivery"`)).rows, [{ userId: "other" }]);
  } finally { await db.close(); }
});
