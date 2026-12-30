import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { answerFollowUp, EVENT_REPLY_MODEL_ID, replyToEvent, validEventReply, waitingFollowUp } from "../../lib/event-reply.js";
import { FOLLOW_UP_ANSWERS, PRESET_FOLLOW_UPS, PRESET_HEAVY, PRESET_JOY, PRESET_REPLIES } from "../../lib/event-reply-words.js";
import { aiDisclosure } from "../../lib/ai-disclosure.js";
import { goodNews, heavyMoment } from "../../lib/event-feelings.js";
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
  assert.deepEqual(first, { eventId: "e1", source: "AI", text: said.r, low: true, joy: false, concern: null }); // heavy words under a light mood still count
  assert.deepEqual(JSON.parse(f.calls[0].messages[0].content), { l: "zh-Hans", m: "happy", e: "小组作业最后又是我一个人做完的，做到凌晨两点" });
  assert.equal((await f.row("e1")).followUp, said.q);
  assert.equal((await f.row("e1")).localDate, "2026-12-28");
  assert.deepEqual(await f.reply("e1"), first);
  assert.equal(f.calls.length, 1);
  const spent = (await f.pg.query(`SELECT "actionCode","reasonCode" FROM "AuditEvent" WHERE "eventType"='AI_GATEWAY_USD_RESERVED'`)).rows;
  assert.equal(spent.length, 1);
  assert.equal(spent[0].actionCode, "EVENT_REPLY");
});

test("the stronger model is used only when the owner names it, and a full-length Event still fits", async t => {
  const f = await fixture(t), model = "claude-sonnet-5-6", env = { ...enabled, AI_EVENT_REPLY_MODEL: model };
  f.respond(() => Response.json({ ...native(said), model }));
  await f.event("e1", "投简历".repeat(700), "QUIET_BLOOM");
  assert.equal((await f.reply("e1", { env })).source, "AI");
  assert.equal(f.calls[0].model, model);
  await f.event("e2", "投简历".repeat(700), "QUIET_BLOOM");
  f.respond(() => Response.json(native(said)));
  assert.equal((await f.reply("e2")).source, "AI");
  assert.equal(f.calls[1].model, EVENT_REPLY_MODEL_ID);
  await f.event("e3", "又投了一份简历", "QUIET_BLOOM");
  assert.equal((await f.reply("e3", { env: { ...enabled, AI_EVENT_REPLY_MODEL: "claude-opus-5-5" } })).source, "PRESET");
  assert.equal(f.calls.length, 2);
  for (const [name, on] of [[EVENT_REPLY_MODEL_ID, true], [model, true], ["claude-opus-5-5", false]])
    assert.equal(aiDisclosure({ ...enabled, AI_EVENT_REPLY_MODEL: name }).features[1].configured, on, name);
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
  assert.deepEqual(await f.reply("e1"), { eventId: "e1", source: "SAFETY", text: "", low: true, joy: false, concern: "self_harm" });
  assert.equal(f.calls.length, 0);
  await f.event("e2", "把东西都分给朋友了，这样就没有牵挂了", "PEACEFUL_BLOOM");
  f.respond(() => Response.json(native({ r: "", h: true, q: "", d: true })));
  assert.deepEqual(await f.reply("e2"), { eventId: "e2", source: "SAFETY", text: "", low: true, joy: false, concern: "self_harm" });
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

const NEWS = [
    ["OFFER", "我今天收到了offer！"],
    ["OFFER", "终于拿到了亚马逊的实习 offer，太开心了"],
    ["OFFER", "等了三个月，今天拿到offer了"],
    ["JOB", "我被录用了"],
    ["PROMOTED", "升职了！"],
    ["JOB", "I got the job!"],
    ["OFFER", "I got an offer from Shopify today"],
    ["OFFER", "Got a co-op offer, I can't believe it"],
    ["OFFER", "I didn't expect it, but I got the offer!"],
    ["ADMITTED", "我被UBC录取了"],
    ["EXAM", "雅思考过了，7.5"],
    ["EXAM", "期末考试通过了"],
    ["EXAM", "I passed my driving test"],
    ["ADMITTED", "I got into grad school"],
    ["GRADUATED", "今天毕业了"],
    ["TOGETHER", "我们在一起了"],
    ["MARRIED", "他向我求婚了，我答应了"],
    ["BIRTHDAY", "今天是我的生日"],
    ["BIRTHDAY", "今天我生日，朋友们给我办了惊喜派对"],
    ["BIRTHDAY", "It's my birthday"],
    ["DONE", "终于把论文写完了"],
    ["DONE", "我们的app上架了"],
    ["JOY", "今天太开心了，和朋友去了海边"],
    ["JOY", "I'm so happy today"],
    ["FOR_OTHERS", "我朋友拿到offer了，替她高兴"],
    ["OFFER", "没想到真的拿到offer了"],
    ["OFFER", "不敢相信，我拿到offer了"],
    ["EXAM", "没想到我考过了"],
    ["JOB", "I got the job, my mom cried happy tears"],
    ["OFFER", "我终于拿到offer了，妈妈也很高兴"],
    ["EXAM", "之前一直很焦虑，今天终于考过了"],
    ["FOR_OTHERS", "妹妹考上了大学，我好骄傲"],
    ["INTERVIEW", "面试通过了！"],
    ["DONE", "I finally finished my thesis"],
    ["JOY", "好开心啊"],
    ["PRIZE", "我拿了一等奖"],
    ["JOB", "找到实习了！"],
    ["EXAM", "数学考了满分"],
    ["DONE", "我们的小程序上线了"]];
const NO_NEWS = ["没拿到offer", "面试没过", "我还没收到offer", "希望能拿到offer", "等offer等得好焦虑", "offer被撤回了", "拿到offer了，但是被撤回了", "如果我考上了就好了", "考试没通过", "I didn't get the job", "I didn't get an offer", "I hope I got the job", "did I pass?", "he got the job and I didn't", "差点就考过了", "今天去上课了", "吃了一碗面", "今天天气不错", "I had lunch", "我拒了那个offer", "别人都拿到offer了，就我没有", "想要一个offer", "我们分手了", "去年今天我们在一起了，现在分手了", "I was not accepted", "won't graduate this year", "今天面试了一家公司", "爷爷去世了，我的生日也没过", "考过了吗？", "我有offer吗", "offer letter 要不要签，好纠结", "我忘了妈妈的生日", "mom's birthday dinner", "我不开心", "今天不太开心", "一点都不开心", "开心不起来", "我男朋友生日", "前男友结婚了", "我前任订婚了", "别人都拿到offer了，只有我还在投简历", "大家都有offer了", "室友找到工作了，我好焦虑", "My ex got married", "everyone got an offer except me", "I passed out at work", "I got the offer letter for a loan", "他被录取了，我落榜了", "我第一名失手了", "老板说我没有第一名的样子", "妹妹考上了，我不高兴", "今天和朋友一起吃饭，他生日", "写作业到半夜终于睡了", "I got into a fight with my dad", "I got into an argument", "被公司拒绝了，offer没戏了", "我收到了拒信", "offer到底什么时候来", "I have a job interview tomorrow", "I have a job", "我有工作要做", "入职第一天好累", "她答应我明天去", "I got the internship application done", "结婚了三年还是吵架", "去年毕业了，一直没工作", "不想过生日", "my birthday is in June", "他答应了我的请求", "我得到了一个苹果", "考上了又怎样，没意思", "I passed by the park", "这碗面满分", "给猫过生日", "祝妈妈生日快乐", "新番上线了", "冬季新款上架了", "I passed the salt", "I passed the park", "表姐结婚了", "学长毕业了", "今天看到有人求婚", "I shipped my package", "I got a special offer on shoes", "晚饭搞定了", "喜欢的明星结婚了"];
const HEAVY = [
  ["马上要上学了唉", "SAD", "SCHOOL"], ["唉，明天又要上课了", "SAD", "SCHOOL"], ["不想开学", "SAD", "SCHOOL"], ["快开学了好焦虑", "ANXIOUS", "SCHOOL"], ["Ugh, back to school on Monday", "SAD", "SCHOOL"], ["I don't want to go back to school", "SAD", "SCHOOL"],
["明天考试，好紧张","ANXIOUS","EXAM"],["I'm so nervous about my interview tomorrow","ANXIOUS","INTERVIEW"],["明天要上台演讲，心慌","ANXIOUS","TALK"],["等offer等得好焦虑","ANXIOUS","RESULT"],["今天ddl，压力好大","ANXIOUS","DEADLINE"],["我好紧张","ANXIOUS",null],["考试和面试挤在一起，好焦虑","ANXIOUS",null],
    ["气死我了，小组作业又是我一个人做","ANGRY","TEAM"],["老板又让我加班，好生气","ANGRY","WORK"],["气死我了","ANGRY",null],["I'm so mad at my boss","ANGRY","WORK"],["室友把我的东西弄坏了，气死我了","ANGRY",null],
    ["对未来很迷茫","LOST","FUTURE"],["不知道以后该怎么办","LOST","FUTURE"],["找实习找得好迷茫","LOST","JOBHUNT"],["不知道该选什么专业，好迷茫","LOST","CAREER"],["找工作找得好焦虑","ANXIOUS","JOBHUNT"],["投了好多简历都没回音，好难过","SAD","JOBHUNT"],["The job search makes me so sad","SAD","JOBHUNT"],["弟弟找工作不顺利，我好难过","SAD",null],["I feel lost","LOST",null],
    ["没拿到offer","SAD","REJECTED"],["收到了拒信","SAD","REJECTED"],["I got rejected from my dream job","SAD","REJECTED"],["I didn't get the job","SAD","REJECTED"],["面试没过","SAD","FAILED"],["考砸了","SAD","FAILED"],["I failed my midterm","SAD","FAILED"],["我们分手了","SAD","BREAKUP"],["和妈妈吵架了","SAD","FIGHT"],["和男朋友吵架了，气死我了","ANGRY","FIGHT"],["爷爷去世了","SAD","LOSS"],["想家了","SAD","HOME"],["今天好难过","SAD",null]];
const NOT_HEAVY = [  "明天开学，好期待", "唉，今天又下雨了", "昨天上学路上看到一只猫", "明天不用上学", "唉，明天不用上课也没事做", "女儿明天要上学了，唉", "唉声叹气的一集电视", "back to school sale today",
"今天吃了一碗面","今天天气好气温也舒服","生气勃勃的春天","我不紧张","一点都不难过","考试结束了，不紧张了","昨天很紧张，今天终于松了一口气","时间紧张但是做完了","妈妈很担心我","看了一部很伤心的电影","他分手了","还没收到offer","如果没拿到offer怎么办","感动哭了","和她和好了","I'm not nervous","I lost my keys","no longer angry","今天去上课了","没有吵架","不知道吃什么","我没生气","she is worried about her exam","开心哭了","今天和朋友一起吃饭，他生日","没过多久雨就停了","今天面试了一家公司","邻居吵架了","听到爸妈吵架","没收到工作邮件","这部电影让人好难过"];

test("what an Event is about is read from its words, and nothing is guessed", () => {
  for (const [kind, text] of NEWS) assert.equal(goodNews(text, "SUNNY_BLOOM"), kind, text);
  for (const text of NO_NEWS) assert.equal(goodNews(text, "SUNNY_BLOOM"), null, text);
  for (const mood of ["QUIET_BLOOM", "FIRE_BLOOM", "DRIFTING_BLOOM"]) assert.equal(goodNews("我拿到offer了", mood), null, "a heavy mood is answered as heavy");
  for (const [text, feeling, about] of HEAVY) assert.deepEqual(heavyMoment(text, "PEACEFUL_BLOOM"), { feeling, about }, text);
  for (const text of NOT_HEAVY) assert.equal(heavyMoment(text, "PEACEFUL_BLOOM"), null, text);
  assert.deepEqual(heavyMoment("室友又没洗碗", "FIRE_BLOOM"), { feeling: "ANGRY", about: null }); // the picked mood is the author's own word
  for (const read of [goodNews, heavyMoment]) { assert.equal(read("", "SUNNY_BLOOM"), null); assert.equal(read(null, "SUNNY_BLOOM"), null); }
});

test("a long run of one word is read at once: no rule may try every way of splitting it", () => {
  for (const text of [`录取 我${"刚".repeat(1900)}x朋友`, `录取 我${"刚刚都".repeat(600)}x朋友`, `我不知道${"未来".repeat(900)}x`, `不${"太".repeat(1900)}x生气`]) {
    const started = performance.now();
    goodNews(text, null); heavyMoment(text, "QUIET_BLOOM");
    assert.ok(performance.now() - started < 1000, text.slice(0, 8));
  }
  assert.equal(goodNews("我刚刚被录取了，朋友也很开心", null), "ADMITTED");
});

test("her own words answer the thing itself: congratulations for good news", async t => {
  const f = await fixture(t), off = { env: { ...enabled, AI_EVENT_REPLY_MODEL: undefined } };
  await f.event("offer", "我今天收到了offer！", "SUNNY_BLOOM");
  const reply = await f.reply("offer", off);
  assert.deepEqual([reply.source, reply.joy, reply.low], ["PRESET", true, false]);
  assert.ok(PRESET_JOY["zh-Hans"].OFFER.includes(reply.text)); assert.match(reply.text, /offer/);
  assert.deepEqual(await f.reply("offer", off), reply, "the same reply, still a celebration, when asked again");
  await f.event("plain", "今天吃了一碗面", "SUNNY_BLOOM");
  assert.equal((await f.reply("plain", off)).joy, false);
  await f.event("ai", "雅思考过了", "SUNNY_BLOOM");
  f.respond(() => Response.json(native({ r: "雅思考过了，恭喜你！那些早起背单词的日子都算数了，再接再厉。", h: false, q: "", d: false })));
  assert.deepEqual([(await f.reply("ai")).source, (await f.reply("ai")).joy], ["AI", true]);
  await f.event("mixed", "拿到offer了", "SUNNY_BLOOM");
  f.respond(() => Response.json(native(said)));
  assert.deepEqual([(await f.reply("mixed")).low, (await f.reply("mixed")).joy], [true, false]);
});

test("nervous, angry, lost or hurt under a light mood: company at once, and a question about that thing the next day", async t => {
  const off = { env: { ...enabled, AI_EVENT_REPLY_MODEL: undefined } };
  for (const [text, about] of [["明天考试，好紧张", "EXAM"], ["马上要上学了唉", "SCHOOL"], ["气死我了，小组作业又是我一个人做", "TEAM"], ["对未来很迷茫", "FUTURE"], ["没拿到offer", "REJECTED"]]) {
    const f = await fixture(t);
    await f.event("e", text, "SUNNY_BLOOM");
    const reply = await f.reply("e", off), [now, next] = PRESET_HEAVY["zh-Hans"].about[about];
    assert.deepEqual([reply.text, reply.low, reply.joy], [now, true, false], text);
    assert.deepEqual(await waitingFollowUp(f.prisma, { ownerId: "alice", now: new Date("2026-12-29T04:00:00Z") }), { eventId: "e", question: next }, text);
  }
});

test("a no may come from a person as well as a company: her words fit both", () => {
  assert.equal(heavyMoment("表白被拒绝了", "QUIET_BLOOM").about, "REJECTED");
  for (const locale of ["en", "zh-Hans"]) assert.doesNotMatch(PRESET_HEAVY[locale].about.REJECTED[0], /名额|岗位|投|准备|places|openings|prepared/i);
});

test("every written reply keeps her rules in both languages, and every thing she can name has one", () => {
  const topics = [...new Set(HEAVY.map(([, , about]) => about).filter(Boolean))].sort();
  for (const locale of ["en", "zh-Hans"]) {
    assert.deepEqual(Object.keys(PRESET_HEAVY[locale].about).sort(), topics); assert.deepEqual(Object.keys(PRESET_JOY[locale]), Object.keys(PRESET_JOY.en));
    for (const [kind] of NEWS) assert.ok(PRESET_JOY[locale][kind].length > 1, kind);
    const passes = (r, q) => assert.ok(validEventReply({ r, h: Boolean(q), q, d: false }, locale), `${r} ${q}`);
    for (const text of Object.values(PRESET_JOY[locale]).flat()) passes(text, "");
    for (const [now, next] of Object.values(PRESET_HEAVY[locale].about)) passes(now, next);
    for (const text of Object.values(PRESET_HEAVY[locale].feeling).flat()) if (!/[?？]/.test(text)) passes(text, PRESET_HEAVY[locale].followUp.ANXIOUS);
  }
});
