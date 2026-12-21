import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { providerAuthFailures } from "../../lib/ai-provider-health.js";

const NOW = new Date("2026-12-13T12:00:00Z");

// Fresh in-memory PostgreSQL with only the columns the check reads; no local or production database.
async function fixture(t) {
  const pg = new PGlite(); t.after(() => pg.close());
  await pg.exec(`SET TIME ZONE 'UTC';
    CREATE TABLE "AuditEvent" ("id" text PRIMARY KEY, "createdAt" timestamp(3) NOT NULL, "eventType" varchar(64), "actorUserId" text,
      "targetClass" varchar(64), "actionCode" varchar(64), "reasonCode" varchar(64));
    CREATE TABLE "AIJob" ("id" text PRIMARY KEY, "ownerId" text, "jobType" text, "status" text, "lastError" text, "updatedAt" timestamp(3) NOT NULL);`);
  // Prisma reads timestamp(3) (oid 1114) as UTC; PGlite would read it in the machine's time zone.
  const parsers = { 1114: value => new Date(`${value.replace(" ", "T")}Z`) };
  return { pg, prisma: { $queryRawUnsafe: async (sql, ...params) => (await pg.query(sql, params, { parsers })).rows } };
}

test("nothing to show when no Anthropic auth failure happened in the last 24 h", async t => {
  const { pg, prisma } = await fixture(t);
  await pg.exec(`INSERT INTO "AuditEvent" VALUES
      ('a1','2026-12-12 11:59','PETAL_READING_FAILED',NULL,'PETAL_READING','PETAL_READING','AI_GATEWAY_PROVIDER_AUTH_FAILED'),
      ('a2','2026-12-13 11:00','PETAL_READING_FAILED',NULL,'PETAL_READING','PETAL_READING','AI_GATEWAY_PROVIDER_FAILED'),
      ('a3','2026-12-13 11:00','AI_COST_RESERVED','user_1','ANTHROPIC','PETAL_READING','AI_GATEWAY_PROVIDER_AUTH_FAILED');
    INSERT INTO "AIJob" VALUES ('j1','user_1','WEEKLY_REPORT','FAILED','AI job failed: AI_GATEWAY_PROVIDER_AUTH_FAILED','2026-12-11 09:00'),
      ('j2','user_1','WEEKLY_REPORT','PENDING','AI job failed: AI_GATEWAY_TIMEOUT','2026-12-13 10:00');`);
  assert.deepEqual(await providerAuthFailures(prisma, { now: NOW }), { code: "AI_GATEWAY_PROVIDER_AUTH_FAILED", windowHours: 24,
    count: 0, readings: 0, reportJobs: 0, firstAt: null, lastAt: null });
});

test("tarot attempts and report jobs rejected with the key are counted with the first and last time, and nothing else", async t => {
  const { pg, prisma } = await fixture(t);
  await pg.exec(`INSERT INTO "AuditEvent" VALUES
      ('a1','2026-12-12 13:00','PETAL_READING_FAILED',NULL,'PETAL_READING','PETAL_READING','AI_GATEWAY_PROVIDER_AUTH_FAILED'),
      ('a2','2026-12-13 08:30','PETAL_READING_FAILED',NULL,'PETAL_READING','PETAL_READING','AI_GATEWAY_PROVIDER_AUTH_FAILED'),
      ('a3','2026-12-13 09:00','PETAL_READING_FAILED',NULL,'PETAL_READING','PETAL_READING','AI_QUOTA_EXCEEDED');
    INSERT INTO "AIJob" VALUES ('j1','user_1','WEEKLY_REPORT','PENDING','AI job failed: AI_GATEWAY_PROVIDER_AUTH_FAILED','2026-12-12 12:30'),
      ('j2','user_2','MONTHLY_REPORT','FAILED','AI job failed: AI_GATEWAY_PROVIDER_AUTH_FAILED','2026-12-13 11:45'),
      ('j3','user_3','WEEKLY_REPORT','SUCCEEDED',NULL,'2026-12-13 11:50');`);
  const health = await providerAuthFailures(prisma, { now: NOW });
  assert.deepEqual(health, { code: "AI_GATEWAY_PROVIDER_AUTH_FAILED", windowHours: 24, count: 4, readings: 2, reportJobs: 2,
    firstAt: "2026-12-12T12:30:00.000Z", lastAt: "2026-12-13T11:45:00.000Z" });
  // Counts and times only: no owner, job or audit id leaves the database.
  const text = JSON.stringify(health);
  for (const id of ["user_", "j1", "j2", "a1", "a2"]) assert.ok(!text.includes(id), id);
});

test("the check is a staff-only, read-only GET and the Staff page shows the banner only when count is above zero", () => {
  const server = fs.readFileSync(new URL("../../server.js", import.meta.url), "utf8");
  assert.match(server, /app\.get\("\/moderation\/ai-health", staffHealthRateLimit, /);
  assert.doesNotMatch(server, /app\.(post|put|patch|delete)\("\/moderation\/ai-health"/);
  const source = fs.readFileSync(new URL("../../lib/ai-provider-health.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /\b(INSERT|UPDATE|DELETE)\b/);
  const page = fs.readFileSync(new URL("../../mobile/src/app/staff.tsx", import.meta.url), "utf8");
  assert.match(page, /if \(!health\?\.count \|\| !health\.firstAt\) return null;/);
  assert.match(page, /replace ANTHROPIC_API_KEY on Render/);
});
