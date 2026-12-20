import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { dailyDeck, drawPetalCard, reversedAt } from "../../lib/petal-card-draw.js";
import { PETAL_READING_MODEL_ID, petalReadingFor, petalWriteEventHint, requestPetalReading, validPetalReading } from "../../lib/petal-reading.js";

const ZH = ["死神正位说的是结束与转变：骑着白马的身影慢慢走过，远处的太阳正在升起，一段旧的故事走到尽头，空出来的地方正好留给新的东西。",
  "放在今天的运势里，它像是在提醒你，可以轻轻放下一件拖了很久的小事。这几天你常常选「安静」，也许心里已经在为改变腾出地方了。",
  "今天不必急着把一切想清楚，留一点时间给自己，看看哪些东西其实已经可以放手。"];
const EN = ["Death upright speaks of endings and change: a figure on a white horse passes slowly while the sun rises, and an old chapter closes to make room.",
  "For today's fortune it suggests a gentle clearing, a good day to let a long unfinished thing rest. Your recent quiet days may already be preparing the ground for something new.",
  "Keep a little space today to notice what you are ready to set down."];

test("a reading is three paragraphs in the right language and length, with no numbers, fate or advice words", () => {
  assert.equal(validPetalReading(ZH, "zh-Hans"), true);
  assert.equal(validPetalReading(EN, "en"), true);
  assert.equal(validPetalReading(ZH.slice(0, 2), "zh-Hans"), false, "three paragraphs");
  assert.equal(validPetalReading(ZH, "en"), false, "language");
  assert.equal(validPetalReading(EN, "zh-Hans"), false, "language");
  assert.equal(validPetalReading(["短。", "短。", "短。"], "zh-Hans"), false, "too short");
  assert.equal(validPetalReading([ZH[0], ZH[1], ZH[2] + ZH[0] + ZH[1]], "zh-Hans"), false, "too long");
  assert.equal(validPetalReading([ZH[0], ZH[1], "今天你一定会遇到对的人，留一点时间给自己，看看哪些东西其实已经可以放手。"], "zh-Hans"), false, "certainty");
  assert.equal(validPetalReading([ZH[0], ZH[1], "可以考虑买入一点股票，留一点时间给自己，看看哪些东西其实已经可以放手。"], "zh-Hans"), false, "finance");
  assert.equal(validPetalReading([ZH[0], ZH[1].replace("这几天", "这3天"), ZH[2]], "zh-Hans"), false, "numbers");
  assert.equal(validPetalReading([ZH[0], ZH[1], "这几天可能有点倒霉，留一点时间给自己，看看哪些东西其实已经可以放手。"], "zh-Hans"), false, "luck (zh)");
  assert.equal(validPetalReading([EN[0], EN[1], "With a little luck this week goes well, so keep a little space to notice what you are ready to set down."], "en"), false, "luck (en)");
  // The agreed voice (owner 2026-11-11): the meaning for the topic first, the state and what to watch, one or two things to try.
  assert.equal(validPetalReading(["逆位星星放在工作和学习上，意思是你对结果的信心正在变弱。事情并没有停，只是你越来越看不到它的进展，也开始怀疑自己能不能做好。",
    "现在的状态多半是一直在投入，却很少得到让自己安心的反馈，所以容易把正常的疲惫看成能力不够。需要留意的是，这是一段低谷，不是对你能力的评价。",
    "可以试着把手上的任务拆小，每天只定一件当天能做完的事，做完就记下来。也可以试着这周留出一个晚上，不安排任何任务。"], "zh-Hans"), true);
  assert.equal(validPetalReading(["The Knight of Swords upright, for love, means you have made up your mind about something and want to say it now. You have mostly thought it through already.",
    "Right now you are moving faster than the other person. You may feel you have said everything that needs saying while they are still taking in the first part, and being direct can come across as impatience or pressure. What needs care is your pace and tone, more than the point itself.",
    "You could try writing down, in one sentence, the one thing you most want them to understand, and saying only that. Afterwards, you could try asking what they think and letting them finish before you answer."], "en"), true);
  assert.equal(validPetalReading([EN[0], EN[1], "You should quit your job today and keep a little space to notice what you are ready to set down."], "en"), false);
  assert.equal(validPetalReading([EN[0], EN[1], "What is ready? What can wait? Keep a little space today to notice what you are ready to set down."], "en"), false, "one question at most");
  assert.equal(validPetalReading([EN[0], `${EN[1]}\nMore.`, EN[2]], "en"), false, "no line breaks inside a paragraph");
});

const enabled = {
  PETAL_CARDS_OWNER_IDS: "*", PETAL_READING_OWNER_IDS: "alice", AI_PETAL_READING_MODEL: PETAL_READING_MODEL_ID,
  AI_GATEWAY_ENABLED: "true", AI_GATEWAY_ANTHROPIC_ENABLED: "true",
  CLOUDFLARE_AI_GATEWAY_ACCOUNT_ID: "a".repeat(32), CLOUDFLARE_AI_GATEWAY_ID: "synthetic-petal-test",
  CLOUDFLARE_AI_GATEWAY_TOKEN: "synthetic-gateway", ANTHROPIC_API_KEY: "synthetic-anthropic",
  AI_USER_DAILY_USD_LIMIT: "10", AI_USER_MONTHLY_USD_LIMIT: "10", AI_GLOBAL_DAILY_USD_LIMIT: "10",
  AI_GLOBAL_MONTHLY_USD_LIMIT: "10", AI_ANTHROPIC_MONTHLY_USD_LIMIT: "10"
};
const native = p => ({ model: PETAL_READING_MODEL_ID, type: "message", role: "assistant", stop_reason: "end_turn",
  content: [{ type: "text", text: JSON.stringify({ p }) }], usage: { input_tokens: 700, output_tokens: 300 } });
const NOW = new Date("2026-10-30T20:00:00Z"); // 13:00 on the 30th in Vancouver

// Disposable PostgreSQL engine with just the tables the draw, the reading and the cost gate touch,
// behind a small Prisma-shaped adapter. Injected fetch only: no credential or model runtime.
async function fixture(t, { personalization = true, aiProcessing = true, locale = "zh-Hans" } = {}) {
  const pg = new PGlite({ parsers: { 1114: value => new Date(`${value}Z`) } });
  t.after(() => pg.close());
  await pg.exec(`CREATE TABLE "User" ("id" text PRIMARY KEY,"timezone" text,"preferredLocale" text, "emailVerifiedAt" timestamp(3) DEFAULT now());
    INSERT INTO "User" VALUES ('alice','America/Vancouver','${locale}'), ('bob','America/Vancouver','en');
    CREATE TABLE "AiConsent" ("userId" text PRIMARY KEY,"termsVersion" text,"aiProcessing" boolean,
      "personalization" boolean,"memoryEnabled" boolean,"updatedAt" timestamp(3));
    INSERT INTO "AiConsent" VALUES ('alice','synthetic',${aiProcessing},${personalization},false,'2000-01-01'),
      ('bob','synthetic',true,true,true,'2000-01-01');
    CREATE TABLE "SubscriptionEntitlement" ("userId" text PRIMARY KEY,"tier" text,"status" text,"plan" text,"currentPeriodEnd" timestamp(3));
    CREATE TABLE "AuditEvent" ("id" text PRIMARY KEY,"createdAt" timestamp NOT NULL DEFAULT now(),"eventType" varchar(64),
      "outcome" varchar(32),"actorUserId" varchar(128),"targetClass" varchar(64),"targetSafeId" varchar(128),"actionCode" varchar(64),"reasonCode" varchar(64));
    CREATE TABLE "Event" ("id" text PRIMARY KEY,"ownerId" text,"localDate" text,"primaryGardenMood" text,"content" text);
    INSERT INTO "Event" VALUES ('e1','alice','2026-10-29','QUIET_BLOOM','A private sentence that must never be sent'),
      ('e2','alice','2026-10-27','QUIET_BLOOM','x'), ('e3','alice','2026-10-24','HEALING_BLOOM','x'),
      ('e4','alice','2026-10-20','SUNNY_BLOOM','too old'), ('e5','alice','2026-10-28',NULL,'no mood');
    CREATE TABLE "PetalCardDraw" ("id" text PRIMARY KEY,"userId" text,"localDate" text,"position" int,"cardId" text,
      "topic" text,"reversed" boolean,"createdAt" timestamp(3) DEFAULT now(), UNIQUE ("userId","localDate"));
    CREATE TABLE "PetalCardReading" ("id" text PRIMARY KEY,"userId" text,"drawId" text UNIQUE,"locale" text,"status" text,
      "attempts" int DEFAULT 1,"paragraphs" jsonb DEFAULT '[]',"sources" jsonb DEFAULT '[]',"model" text,"createdAt" timestamp(3) DEFAULT now(),"updatedAt" timestamp(3));`);
  let ids = 0;
  const one = async (db, sql, params) => (await db.query(sql, params)).rows[0] ?? null;
  const adapt = db => ({
    $queryRawUnsafe: async (sql, ...params) => (await db.query(sql, params)).rows,
    $queryRaw: async () => [{ locked: "" }],
    user: { findUnique: ({ where }) => one(db, `SELECT * FROM "User" WHERE "id"=$1`, [where.id]) },
    aiConsent: { findUnique: ({ where }) => one(db, `SELECT * FROM "AiConsent" WHERE "userId"=$1`, [where.userId]) },
    subscriptionEntitlement: { findUnique: ({ where }) => one(db, `SELECT * FROM "SubscriptionEntitlement" WHERE "userId"=$1`, [where.userId]) },
    event: { findMany: async ({ where }) => (await db.query(`SELECT "primaryGardenMood" FROM "Event" WHERE "ownerId"=$1
      AND "localDate">=$2 AND "localDate"<=$3 AND "primaryGardenMood" = ANY($4)`,
      [where.ownerId, where.localDate.gte, where.localDate.lte, where.primaryGardenMood.in])).rows,
      count: async ({ where }) => Number((await db.query(`SELECT count(*)::int AS n FROM "Event" WHERE "ownerId"=$1
        AND "localDate">=$2 AND "localDate"<=$3`, [where.ownerId, where.localDate.gte, where.localDate.lte])).rows[0].n) },
    petalCardDraw: {
      findMany: async ({ where, take }) => (await db.query(`SELECT * FROM "PetalCardDraw" WHERE "userId"=$1 AND "localDate"<$2
        ORDER BY "localDate" DESC LIMIT $3`, [where.userId, where.localDate.lt, take])).rows,
      findUnique: ({ where: { userId_localDate: key } }) => one(db, `SELECT * FROM "PetalCardDraw" WHERE "userId"=$1 AND "localDate"=$2`, [key.userId, key.localDate]),
      create: ({ data }) => one(db, `INSERT INTO "PetalCardDraw" ("id","userId","localDate","position","cardId","topic","reversed")
        VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`, [`d${++ids}`, data.userId, data.localDate, data.position, data.cardId, data.topic, data.reversed])
    },
    petalCardReading: {
      count: async ({ where }) => where.draw
        ? (await one(db, `SELECT count(*)::int AS n FROM "PetalCardReading" r JOIN "PetalCardDraw" d ON d."id"=r."drawId"
          WHERE r."userId"=$1 AND r."status"=$2 AND r."drawId" <> $3 AND d."localDate" >= $4`,
          [where.userId, where.status, where.drawId.not, where.draw.localDate.gte])).n
        : (await one(db, `SELECT count(*)::int AS n FROM "PetalCardReading" WHERE "userId"=$1 AND "status"=$2
        AND "drawId" <> $3`, [where.userId, where.status, where.drawId.not])).n,
      findUnique: ({ where }) => one(db, `SELECT * FROM "PetalCardReading" WHERE "drawId"=$1`, [where.drawId]),
      create: ({ data }) => one(db, `INSERT INTO "PetalCardReading" ("id","userId","drawId","locale","status","attempts","updatedAt")
        VALUES ($1,$2,$3,$4,$5,$6,now()) RETURNING *`, [`r${++ids}`, data.userId, data.drawId, data.locale, data.status, data.attempts]),
      update: ({ where, data }) => {
        const keys = Object.keys(data);
        return one(db, `UPDATE "PetalCardReading" SET ${keys.map((key, i) => `"${key}"=$${i + 2}`).join(",")},"updatedAt"=now()
          WHERE "id"=$1 RETURNING *`, [where.id, ...keys.map(key => ["paragraphs", "sources"].includes(key) ? JSON.stringify(data[key]) : data[key])]);
      }
    }
  });
  const prisma = { ...adapt(pg), $transaction: fn => pg.transaction(tx => fn(adapt(tx))) };
  const calls = [];
  let response = () => Response.json(native(ZH));
  const fetchImpl = async (url, options) => {
    assert.match(url, /^https:\/\/gateway\.ai\.cloudflare\.com\/v1\/a{32}\/synthetic-petal-test\/anthropic\/v1\/messages$/);
    calls.push(JSON.parse(options.body));
    return response();
  };
  const draw = (userId = "alice", position = 0, topic = "FORTUNE", now = NOW) => drawPetalCard(prisma, { userId, position, topic, heavy: true, now });
  const reading = async drawId => one(pg, `SELECT "status","attempts","paragraphs" FROM "PetalCardReading" WHERE "drawId"=$1`, [drawId]);
  return { pg, prisma, calls, fetchImpl, draw, reading, respond: fn => { response = fn; } };
}
const ask = (f, env = enabled, userId = "alice", now = NOW, retrieval) => requestPetalReading(f.prisma, { userId, env, now, fetchImpl: f.fetchImpl, retrieval });
const day = n => new Date(NOW.getTime() + n * 86_400_000);
const place = (userId, id) => dailyDeck(userId, "2026-10-30", { heavy: true }).indexOf(id);

test("a listed owner's reading is written once from the card, its orientation, the topic and the week's moods", async (t) => {
  const f = await fixture(t);
  const at = place("alice", "major-13"), drawn = await f.draw("alice", at, "FORTUNE");
  assert.deepEqual(await petalReadingFor(f.prisma, { userId: "alice", drawId: drawn.id, env: enabled, now: NOW }),
    { available: true, needsConsent: false, locked: false, freeLeft: null, status: "NONE" });
  assert.deepEqual(await ask(f), { available: true, needsConsent: false, locked: false, freeLeft: null, status: "READY", paragraphs: ZH, sources: [] });
  assert.equal(f.calls.length, 1);
  const input = JSON.parse(f.calls[0].messages[0].content);
  assert.deepEqual(input, { l: "zh-Hans", q: "FORTUNE", c: { n: "死神", o: reversedAt("alice", "2026-10-30", at) ? "reversed" : "upright",
    k: drawn.card.keywords, s: "一段结束，腾出新的位置。", d: drawn.card.text }, m: { 低落: 2, 治愈: 1 } });
  assert.doesNotMatch(f.calls[0].messages[0].content, /private sentence/);
  assert.equal(f.calls[0].model, PETAL_READING_MODEL_ID);
  // The prompt: no certain outcomes, no picture or tarot lessons, plain voice, and the words the validator rejects.
  for (const rule of [/never of certain outcomes/, /Do not describe the picture/, /Do not teach tarot/, /No metaphors/, /Keep every sentence literal/, /Do not repeat or paraphrase s or d/, /可以试着…/, /好运, 厄运, 倒霉/, /you should, you must/]) {
    assert.match(f.calls[0].system, rule);
  }
  const reserved = (await f.pg.query(`SELECT "actionCode" FROM "AuditEvent" WHERE "eventType"='AI_GATEWAY_USD_RESERVED'`)).rows;
  assert.deepEqual(reserved.map(row => row.actionCode), ["PETAL_READING"]);
  // Kept: asking again shows the same reading without another call.
  assert.equal((await ask(f)).status, "READY");
  assert.equal(f.calls.length, 1);
});

test("without Personalization the reading uses the card and topic only", async (t) => {
  const f = await fixture(t, { personalization: false, locale: "en" });
  f.respond(() => Response.json(native(EN)));
  await f.draw("alice", 3, "LOVE");
  assert.equal((await ask(f)).status, "READY");
  const input = JSON.parse(f.calls[0].messages[0].content);
  assert.equal(input.m, null);
  assert.equal(input.q, "LOVE");
});

test("an output that fails the checks gets one more try, then the reading is hidden", async (t) => {
  const f = await fixture(t);
  const drawn = await f.draw();
  f.respond(() => Response.json(native(["你注定会遇到好运。", "一定会。", "就这样。"])));
  assert.equal((await ask(f)).status, "NONE", "one attempt left");
  assert.deepEqual(await f.reading(drawn.id), { status: "FAILED", attempts: 1, paragraphs: [] });
  assert.equal((await ask(f)).status, "FAILED");
  assert.equal(f.calls.length, 2);
  assert.equal((await ask(f)).status, "FAILED");
  assert.equal(f.calls.length, 2, "no third call");
  // Each failed attempt leaves only its code for the ops export: no user, draw or card id.
  const failures = (await f.pg.query(`SELECT "actorUserId","targetSafeId","reasonCode" FROM "AuditEvent"
    WHERE "eventType"='PETAL_READING_FAILED'`)).rows;
  assert.deepEqual(failures, [{ actorUserId: null, targetSafeId: null, reasonCode: "AI_GATEWAY_GROUNDING_FAILED" },
    { actorUserId: null, targetSafeId: null, reasonCode: "AI_GATEWAY_GROUNDING_FAILED" }]);
});

test("a provider error is recorded by its code", async (t) => {
  const f = await fixture(t);
  await f.draw();
  f.respond(() => new Response("upstream", { status: 401 }));
  assert.equal((await ask(f)).status, "NONE");
  const codes = (await f.pg.query(`SELECT "reasonCode" FROM "AuditEvent" WHERE "eventType"='PETAL_READING_FAILED'`)).rows;
  assert.deepEqual(codes, [{ reasonCode: "AI_GATEWAY_PROVIDER_AUTH_FAILED" }]);
});

test("a second try after a failure can succeed", async (t) => {
  const f = await fixture(t);
  await f.draw();
  f.respond(() => new Response("upstream", { status: 500 }));
  assert.equal((await ask(f)).status, "NONE");
  f.respond(() => Response.json(native(ZH)));
  assert.equal((await ask(f)).status, "READY");
  assert.equal(f.calls.length, 2);
});

test("everyone gets three free readings, then only unlocked owners; a written reading stays", async (t) => {
  const f = await fixture(t);
  f.respond(() => Response.json(native(EN)));
  const drawIds = [];
  for (let n = 0; n < 3; n++) {
    drawIds.push((await f.draw("bob", n, "WORK", day(n))).id);
    const reading = await ask(f, enabled, "bob", day(n));
    assert.equal(reading.status, "READY", `free reading ${n + 1}`);
    assert.equal(reading.freeLeft, 2 - n, "the draw's own reading is not counted against it");
  }
  // A fourth day: locked, no call; the earlier readings still show.
  const fourth = await f.draw("bob", 4, "LOVE", day(3));
  const calls = f.calls.length;
  assert.deepEqual(await ask(f, enabled, "bob", day(3)), { available: true, needsConsent: false, locked: true, freeLeft: 0, status: "NONE" });
  assert.equal(f.calls.length, calls);
  assert.equal((await petalReadingFor(f.prisma, { userId: "bob", drawId: drawIds[0], env: enabled, now: day(3) })).status, "READY");
  // Failed attempts never use up a free reading.
  const failing = await fixture(t);
  failing.respond(() => new Response("upstream", { status: 500 }));
  await failing.draw("bob", 1, "WORK");
  await ask(failing, enabled, "bob"); await ask(failing, enabled, "bob");
  assert.equal((await petalReadingFor(failing.prisma, { userId: "bob", drawId: (await failing.draw("bob", 1, "WORK")).id, env: enabled, now: NOW })).freeLeft, 3);
  // VIP lifts the free limit; an expired one does not.
  await f.pg.exec(`INSERT INTO "SubscriptionEntitlement" VALUES ('bob','PREMIUM','EXPIRED','LIFETIME',NULL)`);
  assert.equal((await ask(f, enabled, "bob", day(3))).locked, true);
  await f.pg.exec(`UPDATE "SubscriptionEntitlement" SET "status"='ACTIVE' WHERE "userId"='bob'`);
  // The cost gate counts calls by the database's real day, where these simulated days all fall.
  const unlocked = await ask(f, { ...enabled, AI_PETAL_READING_DAILY_LIMIT: "10" }, "bob", day(3));
  assert.equal(unlocked.status, "READY");
  assert.equal(unlocked.freeLeft, null);
  assert.equal((await f.reading(fourth.id)).status, "READY");
});

test("VIP owners get three readings per account-local week; the beta list has no weekly limit", async (t) => {
  const f = await fixture(t);
  f.respond(() => Response.json(native(EN)));
  const env = { ...enabled, AI_PETAL_READING_DAILY_LIMIT: "10" };
  await f.pg.exec(`INSERT INTO "SubscriptionEntitlement" VALUES ('bob','PREMIUM','ACTIVE','MONTHLY','2027-01-01T00:00:00Z')`);
  // Tuesday 27 to Thursday 29 October 2026 in Vancouver: one week, which starts Monday the 26th.
  for (const n of [-3, -2, -1]) {
    await f.draw("bob", n + 4, "WORK", day(n));
    const reading = await ask(f, env, "bob", day(n));
    assert.equal(reading.status, "READY");
    assert.equal(reading.freeLeft, null);
    assert.equal(reading.weeklyLeft, 2 - (n + 3));
  }
  await f.draw("bob", 1, "LOVE", day(0));
  const calls = f.calls.length;
  assert.deepEqual(await ask(f, env, "bob", day(0)), { available: true, needsConsent: false, locked: true, freeLeft: null, weeklyLeft: 0, status: "NONE" });
  assert.equal(f.calls.length, calls, "no model call once the week is used up");
  // Monday 2 November starts a new week.
  await f.draw("bob", 2, "LOVE", day(3));
  assert.equal((await ask(f, env, "bob", day(3))).status, "READY");
  // An expired monthly plan is not VIP, whatever its status says.
  await f.pg.exec(`UPDATE "SubscriptionEntitlement" SET "currentPeriodEnd"='2026-10-01T00:00:00Z' WHERE "userId"='bob'`);
  await f.draw("bob", 3, "LOVE", day(4));
  assert.equal((await ask(f, env, "bob", day(4))).locked, true);
  // Listed owners keep unlimited readings and never see a weekly count.
  const listed = await ask(f, { ...env, PETAL_READING_OWNER_IDS: "bob" }, "bob", day(4));
  assert.equal(listed.status, "READY");
  assert.equal("weeklyLeft" in listed, false);
});

test("only with the switches, only with AI Processing", async (t) => {
  const f = await fixture(t);
  await f.draw("alice", 2, "PEOPLE");
  assert.deepEqual(await ask(f, { ...enabled, AI_PETAL_READING_MODEL: undefined }), { available: false });
  assert.deepEqual(await ask(f, { ...enabled, AI_PETAL_READING_MODEL: "claude-haiku-5-5" }), { available: false }, "only the Opus model");
  assert.equal(await ask(f, { ...enabled, PETAL_CARDS_OWNER_IDS: "bob" }), null, "petal cards off for alice");
  await f.pg.exec(`UPDATE "AiConsent" SET "aiProcessing"=false WHERE "userId"='alice'`);
  assert.deepEqual(await ask(f), { available: true, needsConsent: true, locked: false, freeLeft: null, status: "NONE" });
  assert.equal(f.calls.length, 0, "no call without AI Processing");
});

test("nothing drawn today: nothing to read", async (t) => {
  const f = await fixture(t);
  assert.equal(await ask(f), null);
  assert.equal(f.calls.length, 0);
});

// Deeper VIP reading (lib/tarot-agent.js): a Haiku plan with no owner content, tools run by the server, Opus writes
// with citations that must come from the tools. Injected responses only.
test("VIP agent reading: plan, owner-scoped tools, grounded citations; a bad citation falls back to the plain reading", async (t) => {
  const f = await fixture(t);
  await f.pg.exec(`INSERT INTO "SubscriptionEntitlement" VALUES ('bob','PREMIUM','ACTIVE','MONTHLY','2027-01-01T00:00:00Z');
    INSERT INTO "Event" VALUES ('b1','bob','2026-10-29','QUIET_BLOOM','private'), ('b2','bob','2026-10-28','SUNNY_BLOOM','private');`);
  const env = { ...enabled, AI_PETAL_READING_AGENT: "true", AI_PETAL_READING_DAILY_LIMIT: "10", AI_TAROT_PLAN_DAILY_LIMIT: "10", AI_PETAL_READING_DEEP_DAILY_LIMIT: "10" };
  const searches = [];
  // Honors dateFrom like the real search (Event.occurredAt on or after it).
  const stored = [
    { id: "mem-1", ownerId: "bob", summary: "Finished the poster for the club fair after two late nights.", eventDate: new Date("2026-10-28T19:00:00Z") },
    { id: "mem-x", ownerId: "alice", summary: "SOMEONE ELSE", eventDate: new Date("2026-10-27T19:00:00Z") },
    { id: "mem-old", ownerId: "bob", summary: "Moved into the new flat near campus.", eventDate: new Date("2026-09-15T19:00:00Z") }];
  const retrieval = { retrieve: async args => { searches.push(args); return stored.filter(m => !args.dateFrom || m.eventDate >= args.dateFrom); } };
  let cite = ["m1"];
  f.respond(() => {
    const body = f.calls.at(-1);
    const reply = data => Response.json({ model: body.model, type: "message", role: "assistant", stop_reason: "end_turn",
      content: [{ type: "text", text: JSON.stringify(data) }], usage: { input_tokens: 500, output_tokens: 200 } });
    if (body.model === "claude-haiku-5-5") return reply({ calls: [
      { tool: "memory_search", days: 7, query: "work and study", count: 1 }, { tool: "mood_stats", days: 7, query: "", count: 1 },
      { tool: "past_readings", days: 7, query: "", count: 2 }] });
    return body.output_config.format.schema.required.includes("s") ? reply({ p: EN, s: cite }) : reply({ p: EN });
  });
  await f.draw("bob", 1, "WORK", day(-1));
  const drawn = await f.draw("bob", 2, "WORK");
  const result = await ask(f, env, "bob", NOW, retrieval);
  assert.equal(result.status, "READY");
  assert.deepEqual(result.sources, [{ kind: "MEMORY", eventDate: "2026-10-28" }]);
  assert.deepEqual(f.calls.map(call => call.model), ["claude-haiku-5-5", "claude-opus-5-5"]);
  const [plan, write] = f.calls.map(call => JSON.parse(call.messages[0].content));
  assert.deepEqual(Object.keys(plan).sort(), ["c", "l", "q", "tools"], "the plan sees only the card, topic and tool list");
  assert.doesNotMatch(JSON.stringify(f.calls[0]), /poster|private/);
  // The last seven Vancouver dates first (from 24 Oct 00:00 local = 07:00 UTC), then older moments fill the rest.
  assert.deepEqual(searches, [{ identity: { userId: "bob" }, query: "work and study", take: 3, dateFrom: new Date("2026-10-24T07:00:00Z") },
    { identity: { userId: "bob" }, query: "work and study", take: 3 }]);
  const tools = Object.fromEntries(write.t.map(item => [item.tool, item]));
  assert.deepEqual(tools.memory_search.memories, [{ id: "m1", s: "Finished the poster for the club fair after two late nights.", recent: true },
    { id: "m2", s: "Moved into the new flat near campus.", recent: false }], "recent first and marked; another owner's memory is dropped");
  assert.match(f.calls[1].system?.[0]?.text ?? JSON.stringify(f.calls[1].system ?? ""), /Prefer recent memories/);
  assert.equal(tools.past_readings.past.length, 1);
  assert.equal(Object.values(tools.mood_stats.moods).reduce((a, b) => a + b, 0), 2);
  assert.doesNotMatch(JSON.stringify(write), /mem-1|SOMEONE ELSE/, "memory ids and other owners never reach the model");
  assert.equal((await petalReadingFor(f.prisma, { userId: "bob", drawId: drawn.id, env, now: NOW })).sources.length, 1);

  // Next day: the writer cites a memory the tools never returned, so the plain reading is written instead.
  cite = ["m9"];
  await f.draw("bob", 3, "LOVE", day(1));
  f.calls.length = 0;
  const fallback = await ask(f, env, "bob", day(1), retrieval);
  assert.equal(fallback.status, "READY");
  assert.deepEqual(fallback.sources, []);
  assert.deepEqual(f.calls.map(call => call.model), ["claude-haiku-5-5", "claude-opus-5-5", "claude-opus-5-5"]);
  const fallbacks = (await f.pg.query(`SELECT "outcome", "actorUserId", "targetSafeId", "reasonCode" FROM "AuditEvent"
    WHERE "eventType"='TAROT_AGENT_FALLBACK'`)).rows;
  assert.deepEqual(fallbacks, [{ outcome: "FALLBACK", actorUserId: null, targetSafeId: null, reasonCode: "WRITE_AI_GATEWAY_GROUNDING_FAILED" }],
    "why the deeper reading fell back is kept, with no owner or draw id");
  assert.equal((await f.pg.query(`SELECT 1 FROM "AuditEvent" WHERE "eventType"='PETAL_READING_FAILED'`)).rows.length, 0,
    "a fallback is not a failed reading");

  // Agent off, or no memory consent: the plain reading only.
  await f.pg.exec(`UPDATE "AiConsent" SET "memoryEnabled"=false WHERE "userId"='bob'`);
  await f.draw("bob", 4, "PEOPLE", day(2));
  f.calls.length = 0;
  await ask(f, env, "bob", day(2), retrieval);
  assert.deepEqual(f.calls.map(call => call.model), ["claude-opus-5-5"]);
});

// Before VIP is on sale, the team can try the deeper reading with their own accounts: listed in
// AI_PETAL_READING_AGENT_OWNER_IDS, with full memory consent. Anyone not listed and not VIP gets the plain reading.
test("listed test accounts get the deeper reading without VIP", async (t) => {
  const f = await fixture(t);
  await f.pg.exec(`UPDATE "AiConsent" SET "memoryEnabled"=true WHERE "userId"='alice'`);
  const retrieval = { retrieve: async () => [{ id: "mem-a", ownerId: "alice", summary: "Walked home slowly after the exam.", eventDate: new Date("2026-10-28T19:00:00Z") }] };
  f.respond(() => {
    const body = f.calls.at(-1);
    const reply = data => Response.json({ model: body.model, type: "message", role: "assistant", stop_reason: "end_turn",
      content: [{ type: "text", text: JSON.stringify(data) }], usage: { input_tokens: 500, output_tokens: 200 } });
    if (body.model === "claude-haiku-5-5") return reply({ calls: [{ tool: "memory_search", days: 7, query: "exam", count: 1 }] });
    return body.output_config.format.schema.required.includes("s") ? reply({ p: ZH, s: ["m1"] }) : reply({ p: ZH });
  });
  const base = { ...enabled, AI_PETAL_READING_AGENT: "true", AI_PETAL_READING_DAILY_LIMIT: "10", AI_TAROT_PLAN_DAILY_LIMIT: "10", AI_PETAL_READING_DEEP_DAILY_LIMIT: "10" };
  await f.draw("alice", 1, "WORK");
  const plain = await ask(f, base, "alice", NOW, retrieval);
  assert.deepEqual(f.calls.map(call => call.model), ["claude-opus-5-5"], "not listed, not VIP: plain reading");
  assert.deepEqual(plain.sources, []);
  f.calls.length = 0;
  await f.draw("alice", 2, "WORK", day(1));
  const deep = await ask(f, { ...base, AI_PETAL_READING_AGENT_OWNER_IDS: "someone,alice" }, "alice", day(1), retrieval);
  assert.deepEqual(f.calls.map(call => call.model), ["claude-haiku-5-5", "claude-opus-5-5"]);
  assert.deepEqual(deep.sources, [{ kind: "MEMORY", eventDate: "2026-10-28" }]);
});

// Before the draw: a deeper-reading owner with no Event in the last seven local dates is told so, once the app asks.
test("write-an-Event hint: only for the deeper reading, only with no Event in the last seven local days", async (t) => {
  const f = await fixture(t);
  await f.pg.exec(`UPDATE "AiConsent" SET "memoryEnabled"=true WHERE "userId"='alice'`);
  const env = { ...enabled, AI_PETAL_READING_AGENT: "true", AI_PETAL_READING_AGENT_OWNER_IDS: "alice" };
  const hint = (e = env, now = NOW, userId = "alice") => petalWriteEventHint(f.prisma, { userId, env: e, now });
  assert.equal(await hint(), false, "an Event on 29 Oct is inside 24-30 Oct");
  // 5 Nov in Vancouver: the window is 30 Oct - 5 Nov, with no Event.
  assert.equal(await hint(env, day(6)), true);
  // 4 Nov: the window opens on 29 Oct, the day of the last Event.
  assert.equal(await hint(env, day(5)), false);
  assert.equal(await hint({ ...env, AI_PETAL_READING_AGENT: undefined }, day(6)), false, "agent off");
  assert.equal(await hint({ ...env, AI_PETAL_READING_AGENT_OWNER_IDS: "" }, day(6)), false, "not listed and not VIP");
  await f.pg.exec(`UPDATE "AiConsent" SET "memoryEnabled"=false WHERE "userId"='alice'`);
  assert.equal(await hint(env, day(6)), false, "no Long-term Memory: the plain reading, no hint");
});
