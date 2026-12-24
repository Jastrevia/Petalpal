import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

const sql = name => readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8");

test("an Event may be a mood alone, in the database too; neither words nor a mood is still refused", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  // The real Event table with its real first constraint, and the columns this rule reads.
  const table = sql("202609140001_ai_foundation").match(/CREATE TABLE "Event" \([\s\S]*?\n\);/)[0];
  assert.match(table, /Event_content_not_blank_check/);
  await db.exec(`${table} ALTER TABLE "Event" ADD COLUMN "primaryGardenMood" VARCHAR(32);`);
  const add = (id, content, mood) => db.query(`INSERT INTO "Event" ("id","ownerId","content","occurredAt","timezone","localDate","idempotencyKey","updatedAt","primaryGardenMood")
    VALUES ($1,'alice',$2,now(),'UTC','2026-12-24',$4,now(),$3)`, [id, content, mood, id]);
  await add("words", "a walk", null);
  await assert.rejects(add("before", "", "Joy"), /not_blank/, "the fault this change repairs");
  await db.exec(sql("202612240001_mood_only_events"));
  await add("mood", "", "Joy");
  await add("both", "a walk", "Joy");
  await assert.rejects(add("neither", "  ", null), /words_or_mood/);
});
