import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { answerFollowUp, EVENT_REPLY_MODEL_ID, replyToEvent, validEventReply, waitingFollowUp } from "../../lib/event-reply.js";
import { FOLLOW_UP_ANSWERS, PRESET_FOLLOW_UPS, PRESET_REPLIES } from "../../lib/event-reply-words.js";
import { safetyConcern } from "../../lib/safety-concern.js";

const enabled = {
  AI_EVENT_REPLY_MODEL: EVENT_REPLY_MODEL_ID, AI_GATEWAY_ENABLED: "true", AI_GATEWAY_ANTHROPIC_ENABLED: "true",
  CLOUDFLARE_AI_GATEWAY_ACCOUNT_ID: "a".repeat(32), CLOUDFLARE_AI_GATEWAY_ID: "synthetic-reply-test",
  CLOUDFLARE_AI_GATEWAY_TOKEN: "synthetic-gateway", ANTHROPIC_API_KEY: "synthetic-anthropic",
  AI_USER_DAILY_USD_LIMIT: "10", AI_USER_MONTHLY_USD_LIMIT: "10", AI_GLOBAL_DAILY_USD_LIMIT: "10",
  AI_GLOBAL_MONTHLY_USD_LIMIT: "10", AI_ANTHROPIC_MONTHLY_USD_LIMIT: "10"
};
const said = { r: "小组作业一个人做到半夜，换谁都会委屈的。先不用懂事，我在这儿陪你。", h: true, q: "昨天那份小组作业，今天心里还堵着吗？", d: false };
const native = data => ({ model: EVENT_REPLY_MODEL_ID, type: "message", role: "assistant", stop_reason: "end_turn",
  content: [{ type: "text", text: JSON.stringify(data) }], usage: { input_tokens: 900, output_tokens: 90 } });
const NOW = new Date("2026-12-28T04:00:00Z"); // noon in Shanghai
const migration = fs.readFileSync(new URL("../../prisma/migrations/202612280001_event_reply/migration.sql", import.meta.url), "utf8");

// Disposable PostgreSQL engine, the real migration, synthetic rows and injected fetch only.
async function fixture(t, { locale = "zh-Hans", aiProcessing = true } = {}) {
  const pg = new PGlite({ parsers: { 1114: value => new Date(`${value}Z`) } });
  t.after(() => pg.close());
  await pg.exec(`CREATE TABLE "User" ("id" text PRIMARY KEY,"timezone" text,"preferredLocale" text,"emailVerifiedAt" timestamp(3) DEFAULT now());
    INSERT INTO "User" VALUES ('alice','Asia/Shanghai','${locale}'),('bob','Asia/Shanghai','zh-Hans');
    CREATE TABLE "AiConsent" ("userId" text PRIMARY KEY,"aiProcessing" boolean,"personalization" boolean,"memoryEnabled" boolean,"updatedAt" timestamp(3));
    INSERT INTO "AiConsent" VALUES ('alice',${aiProcessing},false,false,'2000-01-01');
    CREATE TABLE "AuditEvent" ("id" text PRIMARY KEY,"createdAt" timestamp NOT NULL DEFAULT now(),"eventType" varchar(64),
      "outcome" varchar(32),"actorUserId" varchar(128),"targetClass" varchar(64),"targetSafeId" varchar(128),"actionCode" varchar(64),"reasonCode" varchar(64));
    CREATE TABLE "Event" ("id" text PRIMARY KEY,"ownerId" text REFERENCES "User"("id") ON DELETE CASCADE,"content" text,"primaryGardenMood" text, UNIQUE("id","ownerId"));
    ${migration}`);
  const adapt = db => ({ $queryRawUnsafe: async (sql, ...params) => (await db.query(sql, params)).rows });
  const prisma = { ...adapt(pg), $transaction: fn => pg.transaction(tx => fn(adapt(tx))) };
  const calls = [];
  let response = () => Response.json(native(said));
  const fetchImpl = async (_url, options) => { calls.push(JSON.parse(options.body)); return response(); };
  const event = (id, content, mood, ownerId = "alice") => pg.query(`INSERT INTO "Event" VALUES ($1,$2,$3,$4)`, [id, ownerId, content, mood]);
  const reply = (eventId, options = {}) => replyToEvent(prisma, { ownerId: "alice", eventId, now: NOW, env: enabled, fetchImpl, ...options });
  const row = async id => (await pg.query(`SELECT * FROM "EventReply" WHERE "eventId"=$1`, [id])).rows[0];
  return { pg, prisma, calls, event, reply, row, respond: fn => { response = fn; } };
}

test("the server's words-of-danger rule is the app's, pattern for pattern", () => {
  const read = path => fs.readFileSync(new URL(path, import.meta.url), "utf8");
  const patterns = source => source.slice(source.indexOf("const SELF_HARM"), source.indexOf("export function safetyConcern")).replaceAll(": RegExp[]", "").trim();
  assert.equal(patterns(read("../../lib/safety-concern.js")), patterns(read("../../mobile/src/services/emotionalSafety.ts")));
  assert.equal(safetyConcern("我不想活了"), "self_harm");
  assert.equal(safetyConcern("今天考试没考好"), null);
});

test("she answers what was written, once, from this Event alone", async t => {
  const f = await fixture(t);
  await f.event("other", "别的事情", "SUNNY_BLOOM");
  await f.event("e1", "小组作业最后又是我一个人做完的，做到凌晨两点", "SUNNY_BLOOM");
  const first = await f.reply("e1");
  assert.deepEqual(first, { eventId: "e1", source: "AI", text: said.r, low: true, concern: null }); // heavy words under a light mood still count
  assert.deepEqual(JSON.parse(f.calls[0].messages[0].content), { l: "zh-Hans", m: "happy", e: "小组作业最后又是我一个人做完的，做到凌晨两点" });
  assert.equal((await f.row("e1")).followUp, said.q);
  assert.equal((await f.row("e1")).localDate, "2026-12-28");
  assert.deepEqual(await f.reply("e1"), first);
  assert.equal(f.calls.length, 1);
  const spent = (await f.pg.query(`SELECT "actionCode","reasonCode" FROM "AuditEvent" WHERE "eventType"='AI_GATEWAY_USD_RESERVED'`)).rows;
  assert.equal(spent.length, 1);
  assert.equal(spent[0].actionCode, "EVENT_REPLY");
});

test("two requests at once store one reply and make one call", async t => {
  const f = await fixture(t);
  await f.event("e1", "和室友吵架了", "FIRE_BLOOM");
  await Promise.all([f.reply("e1"), f.reply("e1"), f.reply("e1")]);
  assert.equal(f.calls.length, 1);
});

test("without the model she still answers in her own words", async t => {
  for (const [options, env] of [[{ aiProcessing: false }, enabled], [{}, { ...enabled, AI_EVENT_REPLY_MODEL: undefined }],
    [{}, { ...enabled, AI_EVENT_REPLY_DAILY_LIMIT: "0" }], [{}, { ...enabled, AI_GATEWAY_ENABLED: "false" }]]) {
    const f = await fixture(t, options);
    await f.event("e1", "今天什么都不想做", "QUIET_BLOOM");
    const reply = await f.reply("e1", { env });
    assert.equal(reply.source, "PRESET");
    assert.ok(PRESET_REPLIES["zh-Hans"].QUIET_BLOOM.includes(reply.text));
    assert.equal(reply.low, true);
    assert.equal(f.calls.length, 0);
  }
  const f = await fixture(t);
  await f.event("mood-only", "", "SUNNY_BLOOM");
  assert.equal((await f.reply("mood-only")).source, "PRESET");
  assert.equal(f.calls.length, 0);
});

test("a refused or broken model reply keeps her own words and is never asked for again", async t => {
  for (const response of [() => new Response("upstream", { status: 500 }), () => Response.json(native({ ...said, r: "加油，一切都会好的" })),
    () => Response.json(native({ ...said, r: "That sounds hard." })), () => Response.json(native({ ...said, r: "你可能有抑郁症，去看看医生吧" })),
    () => Response.json(native({ ...said, r: "你为什么不早点说呢？" })), () => Response.json(native({ ...said, r: "看看 https://example.com 吧" }))]) {
    const f = await fixture(t);
    f.respond(response);
    await f.event("e1", "小组作业最后又是我一个人做完的", "QUIET_BLOOM");
    assert.equal((await f.reply("e1")).source, "PRESET");
    await f.reply("e1");
    assert.equal(f.calls.length, 1);
  }
});

test("words of danger never reach the model, and danger the model notices replaces its words", async t => {
  const f = await fixture(t);
  await f.event("e1", "我真的不想活了", "SUNNY_BLOOM");
  assert.deepEqual(await f.reply("e1"), { eventId: "e1", source: "SAFETY", text: "", low: true, concern: "self_harm" });
  assert.equal(f.calls.length, 0);
  await f.event("e2", "把东西都分给朋友了，这样就没有牵挂了", "PEACEFUL_BLOOM");
  f.respond(() => Response.json(native({ r: "", h: true, q: "", d: true })));
  assert.deepEqual(await f.reply("e2"), { eventId: "e2", source: "SAFETY", text: "", low: true, concern: "self_harm" });
  assert.equal(await waitingFollowUp(f.prisma, { ownerId: "alice", now: new Date(NOW.getTime() + 86_400_000) }), null);
});

test("another owner's Event is not found, and a reply goes with its Event", async t => {
  const f = await fixture(t);
  await f.event("theirs", "秘密", "QUIET_BLOOM", "bob");
  assert.equal(await f.reply("theirs"), null);
  assert.equal(await f.reply("missing"), null);
  await f.event("e1", "小组作业", "QUIET_BLOOM");
  await f.reply("e1");
  assert.equal(await answerFollowUp(f.prisma, { ownerId: "bob", eventId: "e1", answer: "BETTER" }), null);
  await f.pg.query(`DELETE FROM "Event" WHERE "id"='e1'`);
  assert.equal(await f.row("e1"), undefined);
});

test("the day after a heavy Event she asks once, by the account's own calendar", async t => {
  const f = await fixture(t);
  await f.event("light", "晒太阳", "SUNNY_BLOOM");
  f.respond(() => Response.json(native({ r: "晒太阳的时候，连影子都是暖的。", h: false, q: "", d: false })));
  await f.reply("light");
  f.respond(() => Response.json(native(said)));
  await f.event("e1", "小组作业最后又是我一个人做完的", "QUIET_BLOOM");
  await f.reply("e1");
  const at = iso => waitingFollowUp(f.prisma, { ownerId: "alice", now: new Date(iso) });
  assert.equal(await at("2026-12-28T15:59:00Z"), null); // 23:59 the same evening in Shanghai
  assert.deepEqual(await at("2026-12-28T16:01:00Z"), { eventId: "e1", question: said.q }); // 00:01 the next day
  assert.doesNotMatch((await at("2026-12-30T04:00:00Z")).question, /昨天/); // two days on it is no longer "yesterday"
  assert.equal(await at("2026-12-31T04:00:00Z"), null); // then she lets it go
  assert.deepEqual(await answerFollowUp(f.prisma, { ownerId: "alice", eventId: "e1", answer: "nope" }), { invalid: true });
  assert.equal((await answerFollowUp(f.prisma, { ownerId: "alice", eventId: "e1", answer: "HARD" })).text, FOLLOW_UP_ANSWERS["zh-Hans"].HARD);
  assert.equal(await at("2026-12-29T04:00:00Z"), null);
  assert.equal((await f.row("light")).followUpAnswer, null);
});

test("one answer puts away the other waiting questions, and later ones still come", async t => {
  const f = await fixture(t);
  for (const id of ["a", "b"]) { await f.event(id, "有点累", "QUIET_BLOOM"); await f.reply(id); }
  const tomorrow = new Date("2026-12-29T04:00:00Z");
  await f.event("c", "又累了", "QUIET_BLOOM");
  await f.reply("c", { now: tomorrow });
  const waiting = await waitingFollowUp(f.prisma, { ownerId: "alice", now: tomorrow });
  await answerFollowUp(f.prisma, { ownerId: "alice", eventId: waiting.eventId, answer: "LATER" });
  assert.equal(await waitingFollowUp(f.prisma, { ownerId: "alice", now: tomorrow }), null);
  assert.equal((await waitingFollowUp(f.prisma, { ownerId: "alice", now: new Date("2026-12-30T04:00:00Z") })).eventId, "c");
});

test("her own words pass the rules she holds the model to", () => {
  for (const locale of ["en", "zh-Hans"]) {
    for (const text of Object.values(PRESET_REPLIES[locale]).flat()) {
      if (/[?？]/.test(text)) continue; // a few of hers wonder aloud
      assert.ok(validEventReply({ r: text, h: false, q: "", d: false }, locale), text);
    }
    for (const text of PRESET_FOLLOW_UPS[locale]) assert.ok(validEventReply({ r: PRESET_REPLIES[locale].QUIET_BLOOM[2], h: true, q: text, d: false }, locale), text);
  }
});
