import assert from "node:assert/strict";
import test from "node:test";
import prisma from "../../lib/prisma.js";
import { setFirebaseTokenVerifierForTests } from "../../lib/auth.js";
import { PrivateEventRepository } from "../../lib/ai-events.js";
import { createEventAndEnqueueMemoryJob } from "../../lib/ai-jobs.js";
import { localDateForInstant } from "../../lib/ai-periods.js";
import { app } from "../../server.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function fixture() {
  let events = [], sequence = 0;
  const audits = [];
  const matches = (row, where) => Object.entries(where).every(([key, value]) => row[key] === value);
  const none = { findMany: async () => [], deleteMany: async () => ({ count: 0 }) };
  const tx = {
    $queryRaw: async () => [{ locked: "" }],
    $queryRawUnsafe: async () => [],
    user: { findUnique: async () => ({ timezone: "America/Vancouver" }) },
    event: {
      findUnique: async ({ where }) => events.find(row => matches(row, where.ownerId_idempotencyKey)) || null,
      findFirst: async ({ where }) => events.find(row => matches(row, where)) || null,
      count: async ({ where }) => events.filter(row => matches(row, where)).length,
      create: async ({ data }) => { const row = { id: `event-${++sequence}`, ...data }; events.push(row); return row; },
      deleteMany: async ({ where }) => { events = events.filter(row => !matches(row, where)); }
    },
    auditEvent: {
      count: async ({ where }) => audits.filter(row => matches(row, where)).length,
      create: async ({ data }) => { audits.push(data); return data; }
    },
    aiEvidence: none, weeklyReport: none, monthlyReport: none, yearlyReport: none
  };
  const db = { ...tx, $transaction: fn => fn(tx) };
  let key = 0;
  const write = (ownerId = "alice", occurredAt = new Date(), dailyEventLimit = 2) => createEventAndEnqueueMemoryJob({ prisma: db,
    identity: { userId: ownerId }, content: "Synthetic private moment", primaryGardenMood: "SUNNY_BLOOM", enrichmentPending: true,
    occurredAt, idempotencyKey: `synthetic-rewrite-${++key}`, dailyEventLimit }).then(result => result.event);
  const remove = (event, ownerId = event.ownerId) => new PrivateEventRepository(db)
    .deleteEventAndAffectedReports({ identity: { userId: ownerId }, eventId: event.id });
  return { tx, audits, write, remove, count: () => events.length };
}
const refused = message => error => error.code === "DAILY_EVENT_LIMIT" && message.test(error.message);

test("writing and deleting stops after two rewrites a day, per owner and per day", async () => {
  const f = fixture();
  for (let i = 0; i < 4; i++) await f.remove(await f.write());
  await assert.rejects(f.write(), refused(/rewrites/));
  assert.equal(f.count(), 0);
  await f.write("bob");
  await f.write("alice", new Date(Date.now() + 2 * DAY_MS)); // The next days start fresh.
  await f.remove(await f.write("carol", new Date(), 3));
  for (let i = 0; i < 3; i++) await f.write("carol", new Date(), 3);
  await assert.rejects(f.write("carol", new Date(), 3), refused(/today's 3 Events/));
});

test("a rewrite replaces a deleted Event but never adds one beyond the day's limit", async () => {
  const f = fixture();
  await f.write(); const second = await f.write();
  await assert.rejects(f.write(), refused(/today's 2 Events/));
  await f.remove(second); await f.write();
  await assert.rejects(f.write(), refused(/today's 2 Events/));
});

test("a deletion keeps the day only, and only the owner's recent Events are noted", async () => {
  const f = fixture(), event = await f.write();
  assert.equal(await f.remove(event, "bob"), null);
  assert.equal(f.audits.length, 0);
  await f.remove(event);
  assert.deepEqual(f.audits, [{ eventType: "EVENT_DELETED", outcome: "COMPLETED", correlationId: null, actorUserId: "alice",
    targetClass: "event_day", targetSafeId: event.localDate, actionCode: null, reasonCode: null }]);
  await f.remove(await f.write("alice", new Date(Date.now() - 3 * DAY_MS)));
  assert.equal(f.audits.length, 1);
});

test("GET /api/flowers/today counts deleted Events, so the app closes the form at the same point", async t => {
  const f = fixture();
  const replace = (object, name, implementation) => {
    const original = object[name]; object[name] = implementation; t.after(() => { object[name] = original; });
  };
  const previous = process.env.DAILY_GROW_LIMIT_ENABLED; delete process.env.DAILY_GROW_LIMIT_ENABLED;
  t.after(() => { if (previous !== undefined) process.env.DAILY_GROW_LIMIT_ENABLED = previous; });
  replace(prisma.user, "findUnique", async () => ({ id: "alice", timezone: "America/Vancouver" }));
  replace(prisma.dailyFlowerQuota, "findUnique", async () => null);
  replace(prisma.event, "count", f.tx.event.count);
  replace(prisma.auditEvent, "count", f.tx.auditEvent.count);
  setFirebaseTokenVerifierForTests(async token => ({ uid: `firebase-${token}`, email_verified: true, email: "synthetic@example.com" }));
  t.after(() => setFirebaseTokenVerifierForTests());
  const listener = app.listen(0, "127.0.0.1"); await new Promise(resolve => listener.once("listening", resolve));
  t.after(() => new Promise(resolve => listener.close(resolve)));
  const today = async () => (await (await fetch(`http://127.0.0.1:${listener.address().port}/api/flowers/today`,
    { headers: { Authorization: "Bearer alice" } })).json());
  for (let i = 0; i < 3; i++) await f.remove(await f.write());
  const localDate = localDateForInstant(new Date(), "America/Vancouver");
  assert.deepEqual(await today(), { localDate, limit: 2, planted: 0, remaining: 2, events: { limit: 2, written: 0, remaining: 1 } });
  await f.remove(await f.write());
  assert.deepEqual((await today()).events, { limit: 2, written: 0, remaining: 0 });
});
