import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import express from "express";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite/vector";
import { avatarTier, avatarsOfTier } from "../../lib/avatars.js";
import { BETA_LETTER, COMPANION_LETTERS, FALLBACK_FOODS, HOLIDAY_FOODS, HOLIDAY_PIECES, HOLIDAY_TASKS, HOLIDAY_TASKS_NEEDED, STAFF_GIFTS, STAFF_NOTE_CHARS, UPDATE_LETTERS, WELCOME_SERIES, dueComeBackLetter, dueCompanionLetter, dueUpdateLetter, dueWelcomeLetter, mailAvatar, mailKeepsake, mailLetterById, sendStaffLetter, staffLetterStates } from "../../lib/mail-letters.js";
import { FAIRY_KEEPSAKES, KEEPSAKES_BY_ID, keepsakesOf } from "../../lib/fairy-keepsakes.js";
import { HOLIDAY_IDS, HOLIDAY_WINDOW_DAYS, holidaysOpen } from "../../lib/holidays.js";
import { installMailbox } from "../../lib/mailbox.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
// 20:00 UTC is 13:00 in Vancouver on these dates; 07:30 UTC on the 17th is still the 16th there.
const at = (localDate, time = "20:00") => new Date(`${localDate}T${time}:00.000Z`);

// In-memory tables behind the calls lib/mail-letters.js and lib/mailbox.js make.
function fakeDb(users, { claims = [], feedback = {}, flowers = {}, events = {} } = {}) {
  const mail = [], avatars = [], foods = [], states = [], keepsakes = [], lambs = [];
  // What the owner did, one row per act: { userId, task, localDate } (the four HOLIDAY_TASKS).
  const did = [];
  const first = (task, ok = () => true) => async ({ where }) => did.find(row => row.task === task && row.userId === (where.userId ?? where.ownerId)
    && row.localDate >= where.localDate.gte && row.localDate <= where.localDate.lte && ok(where, row)) ?? null;
  const tx = {
    $queryRaw: async () => [{ locked: "" }],
    user: {
      findUnique: async ({ where }) => users[where.id] ?? null,
      update: async ({ where, data }) => Object.assign(users[where.id], data)
    },
    redeemCodeClaim: {
      findFirst: async ({ where }) => claims.find(row => row.userId === where.userId && row.batch === where.batch) ?? null,
      updateMany: async ({ where, data }) => {
        const rows = claims.filter(row => row.userId === where.userId && row.batch === where.batch && row.rewardStatus === where.rewardStatus);
        rows.forEach(row => Object.assign(row, data)); return { count: rows.length };
      }
    },
    flower: { count: async ({ where }) => flowers[where.userId] ?? 0 },
    event: { count: async ({ where }) => events[where.ownerId] ?? 0, findFirst: first("event") },
    fairyCheckIn: { findFirst: first("check-in") },
    journal: { findFirst: async ({ where }) => did.find(row => row.task === "journal" && row.userId === where.userId && row.at >= where.createdAt.gte && row.at < where.createdAt.lt) ?? null },
    appFeedback: { findUnique: async ({ where }) => feedback[where.id] ?? null },
    mailDelivery: {
      findMany: async ({ where }) => mail.filter(row => (where.letterId?.in ? where.letterId.in.includes(row.letterId) : row.userId === where.userId)
        && (where.claimedAt?.not !== null || row.claimedAt)).sort((a, b) => a.deliveredAt - b.deliveredAt),
      findUnique: async ({ where }) => mail.find(row => row.userId === where.userId_letterId.userId && row.letterId === where.userId_letterId.letterId) ?? null,
      createMany: async ({ data }) => {
        let count = 0;
        for (const row of data) if (!mail.some(item => item.userId === row.userId && item.letterId === row.letterId)) { mail.push({ claimedAt: null, granted: null, content: null, ...row }); count++; }
        return { count };
      },
      updateMany: async ({ where, data }) => {
        const row = mail.find(item => item.userId === where.userId && item.letterId === where.letterId && item.claimedAt === where.claimedAt);
        if (!row) return { count: 0 };
        Object.assign(row, data); return { count: 1 };
      }
    },
    yearLamb: {
      findMany: async ({ where }) => lambs.filter(row => row.userId === where.userId),
      createMany: async ({ data }) => { lambs.push(...data); }
    },
    avatarOwnership: {
      findMany: async ({ where }) => avatars.filter(row => row.userId === where.userId),
      createMany: async ({ data }) => { for (const row of data) if (!avatars.some(item => item.userId === row.userId && item.avatarId === row.avatarId)) avatars.push(row); }
    },
    fairyKeepsakeGrant: {
      findMany: async ({ where }) => keepsakes.filter(row => row.userId === where.userId),
      createMany: async ({ data }) => { for (const row of data) if (!keepsakes.some(item => item.userId === row.userId && item.localDate === row.localDate && item.reason === row.reason)) keepsakes.push(row); }
    },
    gardenPetFood: {
      findFirst: first("feed", where => where.reason === "FEED"),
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
  return { db: { ...tx, $transaction: async operation => operation(tx) }, mail, avatars, foods, keepsakes, claims, did };
}

async function client(t, users, extra) {
  const store = fakeDb(users, extra), app = express();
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
  for (const id of [...COMPANION_LETTERS.map(letter => letter.id), "mail-back", BETA_LETTER.id, ...UPDATE_LETTERS.map(letter => letter.id), "mail-staff-sorry", "mail-staff-thanks"])
    assert.equal(source.split(`'${id}'`).length - 1 >= 2, true, `${id} has en and zh-Hans text`);
  const art = await readFile(path.join(root, "mobile/src/components/mailbox/holidayArt.ts"), "utf8");
  for (const id of HOLIDAY_IDS) assert.match(art, new RegExp(`assets/mailbox/stamps/${id}\\.webp`), `${id} has a stamp`);
  for (const [holiday, pieces] of Object.entries(HOLIDAY_PIECES)) {
    assert.deepEqual(pieces.map(piece => piece.petId), ["puppy", "maltese"], `${holiday} has a piece for each dog`);
    // The dogs match (Christmas keeps the ids its first letters went out with: a star and a bell).
    if (holiday !== "christmas") assert.equal(pieces[0].id, pieces[1].id, `${holiday}: the dogs match`);
    for (const piece of pieces)
      assert.match(art, new RegExp(`petId: '${piece.petId}', id: '${piece.id}'[^\n]*assets/mailbox/holiday-outfits/[a-z-]+\\.webp`), `${piece.id} has art`);
  }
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

test("earned pieces: the stamp and treats come at once, the pieces after any three small things in the holiday's week", async t => {
  assert.equal(HOLIDAY_TASKS.length, 4); assert.equal(HOLIDAY_TASKS_NEEDED, 3);
  assert.equal(mailLetterById("mail-holiday-christmas-2026").earned, undefined, "the letters already sent promised them");
  assert.equal(mailLetterById("mail-holiday-christmas-2027").earned, true, "from 2027 like the others");
  for (const id of ["valentines", "spring-festival", "mid-autumn"]) assert.equal(mailLetterById(`mail-holiday-${id}-2027`).earned, true, id);
  assert.equal(mailLetterById("mail-holiday-new-year-2027").earned, undefined, "no pieces, no tasks");
  const api = await client(t, { alice: { timezone: "America/Vancouver" }, bob: { timezone: "America/Vancouver" } }), id = "mail-holiday-spring-festival-2027";
  const letterOf = async user => (await api.mail(user)).letters.find(letter => letter.id === id);
  // The day before the holiday does not count, nor does another person's day.
  api.did.push({ userId: "alice", task: "event", localDate: "2027-02-05" }, { userId: "bob", task: "event", localDate: "2027-02-06" });
  api.setNow(at("2027-02-06"));
  assert.deepEqual((await letterOf("alice")).tasks, { done: [], needed: 3, until: "2027-02-12", open: true });
  const first = await (await api.claim("alice", id)).json();
  assert.equal(first.created, true); assert.equal(first.letter.granted.stamp, "spring-festival");
  assert.equal(first.letter.granted.foods.length, HOLIDAY_FOODS); assert.deepEqual(first.letter.granted.pieces, []);
  assert.deepEqual(first.letter.tasks.done, []);
  await api.read("alice", id);
  assert.equal((await api.remove("alice", id)).status, 409, "kept while its pieces can still be earned");
  // A page written on the evening before (already the 6th in UTC) does not count; two done are not enough and give nothing twice.
  api.did.push({ userId: "alice", task: "check-in", localDate: "2027-02-07" }, { userId: "alice", task: "feed", localDate: "2027-02-09" }, { userId: "alice", task: "journal", at: new Date("2027-02-06T07:59:00Z") });
  const early = await (await api.claim("alice", id)).json();
  assert.equal(early.created, false); assert.deepEqual(early.letter.tasks.done, ["check-in", "feed"]); assert.deepEqual(early.letter.granted.pieces, []);
  assert.equal(api.foods.filter(row => row.userId === "alice").length, HOLIDAY_FOODS);
  // The last day still counts, and what was earned can be fetched after the week.
  api.did.push({ userId: "alice", task: "event", localDate: "2027-02-12" });
  api.setNow(at("2027-03-01"));
  assert.deepEqual((await letterOf("alice")).tasks, { done: ["check-in", "feed", "event"], needed: 3, until: "2027-02-12", open: false });
  assert.equal((await api.remove("alice", id)).status, 409, "kept until the earned pieces are fetched");
  const given = await (await api.claim("alice", id)).json();
  assert.equal(given.created, true); assert.equal(given.letter.tasks, undefined);
  assert.deepEqual(given.letter.granted.pieces, HOLIDAY_PIECES["spring-festival"].map(({ petId, id: pieceId }) => ({ petId, id: pieceId })));
  assert.equal(given.letter.granted.stamp, "spring-festival"); assert.equal(given.letter.granted.foods.length, HOLIDAY_FOODS);
  assert.equal((await (await api.claim("alice", id)).json()).created, false);
  assert.equal(api.foods.filter(row => row.userId === "alice").length, HOLIDAY_FOODS, "treats once");
  assert.equal((await api.remove("alice", id)).status, 200);
});

test("Christmas from 2027: its pieces are earned with three small things too", async t => {
  const api = await client(t, { alice: { timezone: "UTC" } }), id = "mail-holiday-christmas-2027";
  api.setNow(at("2027-12-25"));
  assert.deepEqual((await api.mail("alice")).letters.find(letter => letter.id === id).tasks, { done: [], needed: 3, until: "2027-12-31", open: true });
  const opened = (await (await api.claim("alice", id)).json()).letter;
  assert.equal(opened.granted.stamp, "christmas"); assert.deepEqual(opened.granted.pieces, []);
  for (const task of ["check-in", "feed", "event"]) api.did.push({ userId: "alice", task, localDate: "2027-12-28" });
  assert.deepEqual((await (await api.claim("alice", id)).json()).letter.granted.pieces, HOLIDAY_PIECES.christmas.map(({ petId, id: pieceId }) => ({ petId, id: pieceId })));
});

test("earned pieces: all in one claim when the tasks are done first; a missed week can be put away and next year asks again", async t => {
  const api = await client(t, { alice: { timezone: "UTC" }, bob: { timezone: "UTC" } }), id = "mail-holiday-valentines-2027";
  api.setNow(at("2027-02-14"));
  await api.mail("alice"); await api.mail("bob");
  for (const task of ["check-in", "journal", "feed"]) api.did.push({ userId: "alice", task, localDate: "2027-02-14", at: at("2027-02-14") });
  const all = (await (await api.claim("alice", id)).json()).letter;
  assert.equal(all.granted.pieces.length, 2); assert.equal(all.tasks, undefined);
  await api.claim("bob", id); await api.read("bob", id);
  api.setNow(at("2027-02-21"));
  const missed = (await api.mail("bob")).letters.find(letter => letter.id === id);
  assert.deepEqual([missed.tasks.open, missed.tasks.done.length, missed.granted.pieces.length], [false, 0, 0]);
  assert.equal((await api.remove("bob", id)).status, 200, "nothing left to earn: it can be put away");
  // Next year: Alice has the pieces, so hers gives treats instead and asks for nothing; Bob can earn them again.
  api.setNow(at("2028-02-14"));
  const next = async user => (await api.mail(user)).letters.find(letter => letter.id === "mail-holiday-valentines-2028");
  assert.equal((await next("alice")).tasks, undefined); assert.equal((await next("bob")).tasks.open, true);
  assert.equal((await (await api.claim("alice", "mail-holiday-valentines-2028")).json()).letter.granted.foods.length, HOLIDAY_FOODS + FALLBACK_FOODS);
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
    await db.exec(`UPDATE "MailDelivery" SET content = '{"template":"thanks","note":"Thank you"}' WHERE "userId" = 'owner';
      UPDATE "User" SET "mailCheckedOn" = '2026-12-16' WHERE id = 'owner'`);
    assert.deepEqual((await db.query(`SELECT content->>'note' AS note FROM "MailDelivery" WHERE "letterId" = 'mail-welcome-1' AND "userId" = 'owner'`)).rows, [{ note: "Thank you" }]);
    await db.exec(`DELETE FROM "User" WHERE id = 'owner'`);
    assert.deepEqual((await db.query(`SELECT "userId" FROM "MailDelivery"`)).rows, [{ userId: "other" }]);
  } finally { await db.close(); }
});

test("companion letters: the latest milestone reached, within 30 days of it, never an earlier one after a later", () => {
  assert.deepEqual(COMPANION_LETTERS.map(letter => letter.days), [30, 100, 365]);
  const created = "2026-11-01";
  assert.equal(dueCompanionLetter([], created, "2026-11-30"), null, "day 29");
  assert.equal(dueCompanionLetter([], created, "2026-12-01")?.id, "mail-companion-30");
  assert.equal(dueCompanionLetter([], created, "2026-12-30")?.id, "mail-companion-30", "day 59: still in the window");
  assert.equal(dueCompanionLetter([], created, "2026-12-31"), null, "day 60: the window closed");
  assert.equal(dueCompanionLetter([{ letterId: "mail-companion-30" }], created, "2026-12-02"), null, "sent already");
  assert.equal(dueCompanionLetter([{ letterId: "mail-companion-30" }], created, "2027-02-09")?.id, "mail-companion-100");
  assert.equal(dueCompanionLetter([{ letterId: "mail-companion-100" }], created, "2027-02-10"), null, "a later one stops an earlier one");
});

test("come-back letter: after 7 or more days away, at most once in 30 days, never on the first check", () => {
  assert.equal(dueComeBackLetter([], null, "2026-12-16"), null);
  assert.equal(dueComeBackLetter([], "2026-12-10", "2026-12-16"), null, "6 days");
  assert.equal(dueComeBackLetter([], "2026-12-09", "2026-12-16"), "mail-back-2026-12-16", "7 days");
  assert.equal(dueComeBackLetter([{ letterId: "mail-back-2026-12-01" }], "2026-12-09", "2026-12-16"), null, "the last one was 15 days ago");
  assert.equal(dueComeBackLetter([{ letterId: "mail-back-2026-11-16" }], "2026-12-09", "2026-12-16"), "mail-back-2026-12-16", "30 days later");
});

test("routes: a companion letter keeps the owner's numbers; day 30 follows the account's local day", async t => {
  // Created 2026-11-16 22:00 in Vancouver (06:00 UTC on the 17th): local day 30 is 2026-12-16.
  const api = await client(t, { alice: { timezone: "America/Vancouver", createdAt: new Date("2026-11-17T06:00:00.000Z") } },
    { flowers: { alice: 12 }, events: { alice: 9 } });
  api.setNow(new Date("2026-12-17T07:30:00.000Z")); // still the 16th in Vancouver, already the 17th in UTC
  const companion = (await api.mail("alice")).letters.find(letter => letter.id === "mail-companion-30");
  assert.deepEqual(companion, { id: "mail-companion-30", localDate: "2026-12-16", gift: { foods: 10 }, claimed: false, granted: null,
    details: { days: 30, flowers: 12, events: 9 } });
  const claimed = await (await api.claim("alice", "mail-companion-30")).json();
  assert.equal(claimed.letter.granted.foods.length, 10);
});

test("routes: the come-back letter comes after a week away and gives treats", async t => {
  const users = { alice: { timezone: "America/Vancouver" } };
  const api = await client(t, users);
  await api.mail("alice");
  assert.equal(users.alice.mailCheckedOn, "2026-12-16", "each check stores the local day");
  api.setNow(at("2026-12-22"));
  assert.equal((await api.mail("alice")).letters.some(letter => letter.id.startsWith("mail-back-")), false, "6 days");
  api.setNow(at("2026-12-29"));
  const back = (await api.mail("alice")).letters.find(letter => letter.id.startsWith("mail-back-"));
  assert.deepEqual(back, { id: "mail-back-2026-12-29", localDate: "2026-12-29", gift: { foods: 5 }, claimed: false, granted: null });
  assert.equal((await api.claim("alice", "mail-back-2026-12-29")).status, 200);
});

test("routes: a beta code brings one thank-you letter; claiming it marks the redemption granted", async t => {
  const claims = [{ userId: "alice", batch: "beta-gift-2026-10", rewardStatus: "pending", grantedAt: null }];
  const api = await client(t, { alice: { timezone: "Asia/Shanghai" }, bob: { timezone: "Asia/Shanghai" } }, { claims });
  assert.equal((await api.mail("bob")).letters.some(letter => letter.id === BETA_LETTER.id), false, "no code, no letter");
  const beta = (await api.mail("alice")).letters.find(letter => letter.id === BETA_LETTER.id);
  assert.deepEqual(beta.gift, { avatarTier: 3, foods: 10 });
  const claimed = await (await api.claim("alice", BETA_LETTER.id)).json();
  assert.equal(avatarTier(claimed.letter.granted.avatar), 3, "a Starlight avatar");
  assert.equal(claimed.letter.granted.foods.length, 10);
  assert.equal(claims[0].rewardStatus, "granted");
  assert.ok(claims[0].grantedAt instanceof Date);
  assert.equal((await api.mail("alice")).letters.filter(letter => letter.id === BETA_LETTER.id).length, 1, "sent once");
});

test("update letter: once, to accounts from before the version, never on their first day or after the last day", async t => {
  const letter = UPDATE_LETTERS.at(-1), id = letter.id, users = {
    // Joined 2026-12-28 22:00 in Vancouver (06:00 UTC on the 29th).
    alice: { timezone: "America/Vancouver", createdAt: new Date("2026-12-29T06:00:00.000Z") },
    late: { timezone: "UTC", createdAt: new Date(letter.accountsBefore) } };
  const api = await client(t, users);
  const has = async user => (await api.mail(user)).letters.find(item => item.id === id);
  api.setNow(at("2026-12-29", "07:30")); // still the 28th in Vancouver
  assert.equal(await has("alice"), undefined, "the first day is the welcome letter's");
  api.setNow(at("2026-12-29"));
  assert.deepEqual(await has("alice"), { id, localDate: "2026-12-29", gift: { avatarTier: 2, keepsake: "RARE", foods: 5 }, claimed: false, granted: null });
  // Seven of the eight rare keepsakes collected: the gift is the one still missing.
  const rare = keepsakesOf("RARE"), missing = rare[3];
  api.keepsakes.push(...rare.filter(item => item !== missing).map((item, index) => ({ userId: "alice", keepsakeId: item.id, reason: "DAILY", localDate: `2026-12-0${index + 1}` })));
  const claimed = await (await api.claim("alice", id)).json();
  assert.equal(claimed.letter.granted.foods.length, 5);
  assert.equal(avatarTier(claimed.letter.granted.avatar), 2);
  assert.equal(claimed.letter.granted.keepsake, missing.id);
  assert.deepEqual(claimed.letter.keepsake, { id: missing.id, name: missing.name, note: missing.note });
  assert.deepEqual(api.keepsakes.filter(row => row.userId === "alice").length, 8);
  assert.ok(api.keepsakes.every(row => row.reason.length <= 16), "the reason fits its column");
  assert.equal((await (await api.claim("alice", id)).json()).created, false);
  assert.equal((await api.mail("alice")).letters.filter(item => item.id === id).length, 1);
  assert.equal(api.foods.filter(row => row.userId === "alice" && row.reason === "MAIL").length, 5, "treats once");
  assert.equal(api.keepsakes.length, 8, "one keepsake, once");
  api.setNow(at("2027-01-05"));
  assert.equal(await has("late"), undefined, "an account made after the version already has it");
  assert.equal((await api.claim("late", id)).status, 404);
  const old = new Date("2026-11-01T12:00:00.000Z");
  assert.equal(dueUpdateLetter([], old, "2026-11-01", letter.lastDay)?.id, id);
  assert.equal(dueUpdateLetter([], old, "2026-11-01", "2027-04-01"), null, "not news any more");
});

test("update letters mix their gifts, and a keepsake gift falls back to treats once all of its rarity are collected", async t => {
  for (const letter of UPDATE_LETTERS) assert.ok(Object.keys(letter.gift).length >= 2 && Object.keys(letter.gift).some(kind => kind !== "foods"), `${letter.id} is more than treats`);
  const all = new Set(FAIRY_KEEPSAKES.map(item => item.id));
  assert.equal(mailKeepsake("u", "mail-update-1-0-2", "RARE", all), null);
  assert.equal(KEEPSAKES_BY_ID.get(mailKeepsake("u", "mail-update-1-0-2", "RARE", new Set())).rarity, "RARE");
  const id = UPDATE_LETTERS.at(-1).id, api = await client(t, { alice: { timezone: "UTC", createdAt: new Date("2026-11-01T12:00:00.000Z") } });
  api.keepsakes.push(...keepsakesOf("RARE").map((item, index) => ({ userId: "alice", keepsakeId: item.id, reason: "DAILY", localDate: `2026-12-0${index + 1}` })));
  await api.mail("alice");
  const { letter } = await (await api.claim("alice", id)).json();
  assert.equal(letter.granted.keepsake, null); assert.equal(letter.keepsake, undefined);
  assert.equal(letter.granted.foods.length, 5 + FALLBACK_FOODS);
});

test("staff letters: one per feedback item, to its sender only, with a preset gift and a plain-text note", async t => {
  const feedback = { fb000000000001: { userId: "alice" } };
  const store = fakeDb({ alice: { timezone: "Asia/Shanghai" }, bob: { timezone: "Asia/Shanghai" } }, { feedback });
  const send = body => sendStaffLetter(store.db, { feedbackId: "fb000000000001", body, now: at("2026-12-16") });
  await assert.rejects(send({ template: "sorry", gift: "ai-uses-3" }), { code: "INVALID" });
  await assert.rejects(send({ template: "apology", gift: "treats-10" }), { code: "INVALID" });
  await assert.rejects(send({ template: "sorry", gift: "treats-10", extra: 1 }), { code: "INVALID" });
  await assert.rejects(send({ template: "sorry", gift: "treats-10", note: "x".repeat(STAFF_NOTE_CHARS + 1) }), { code: "INVALID" });
  await assert.rejects(send({ template: "sorry", gift: "treats-10", note: "bad\u0007bell" }), { code: "INVALID" });
  await assert.rejects(sendStaffLetter(store.db, { feedbackId: "fb000000000009", body: { template: "sorry", gift: "treats-10" } }), { code: "NOT_FOUND" });
  assert.deepEqual(await send({ template: "sorry", gift: "treats-10", note: "  We fixed the calendar.\r\nThank you!  " }), { letterId: "mail-staff-fb000000000001", sent: true });
  await assert.rejects(send({ template: "thanks", gift: "treats-5" }), { code: "ALREADY_SENT" });
  assert.deepEqual(store.mail.map(row => [row.userId, row.content]), [["alice", { template: "sorry", gift: STAFF_GIFTS["treats-10"], note: "We fixed the calendar.\nThank you!" }]]);
  assert.deepEqual(await staffLetterStates(store.db, ["fb000000000001", "fb000000000002"]), { fb000000000001: { template: "sorry", claimed: false } });

  const api = await client(t, { alice: { timezone: "Asia/Shanghai" }, bob: { timezone: "Asia/Shanghai" } }, { feedback });
  await sendStaffLetter(api.db, { feedbackId: "fb000000000001", body: { template: "thanks", gift: "bloom-avatar", note: "Your idea is in!" } });
  const letter = (await api.mail("alice")).letters.find(item => item.id === "mail-staff-fb000000000001");
  assert.deepEqual(letter.details, { template: "thanks", note: "Your idea is in!" });
  assert.deepEqual(letter.gift, { avatarTier: 2, foods: 5 });
  assert.equal((await api.claim("bob", "mail-staff-fb000000000001")).status, 404, "only its owner");
  const claimed = await (await api.claim("alice", "mail-staff-fb000000000001")).json();
  assert.equal(avatarTier(claimed.letter.granted.avatar), 2);
  assert.equal(claimed.letter.granted.foods.length, 5);
});
