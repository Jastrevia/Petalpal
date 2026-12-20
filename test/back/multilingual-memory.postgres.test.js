import assert from "node:assert/strict";
import test from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.ts";
import { candidateBackfillPreflight, runCandidateBackfill } from "../../lib/cloudflare-embedding-backfill.js";
import { CLOUDFLARE_EMBEDDING_PROFILE_KEY, getEmbeddingProfile, MULTILINGUAL_EMBEDDING_PROFILE_KEY } from "../../lib/embedding-profiles.js";
import { SemanticEventRetrievalService } from "../../lib/semantic-retrieval.js";

const databaseUrl = process.env.REAL_POSTGRES_DATABASE_URL;
const realTest = databaseUrl ? test : test.skip;

// A stand-in for the Worker: one fixed unit vector per profile, so every search finds the stored memory.
const fakeProvider = (profileKey) => {
  const profile = getEmbeddingProfile(profileKey);
  const vector = Array.from({ length: profile.dimensions }, (_, i) => i === 0 ? 1 : 0);
  return {
    describeProfile: () => profile,
    embedDocuments: async (texts) => ({ vectors: texts.map(() => vector) }),
    embedQuery: async () => ({ vectors: [vector] })
  };
};

realTest("multilingual memories: zh and en owners get 1024-d bge-m3 rows beside the English 384-d rows; English search stays en-only", async () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const owners = { en: `mm-en-${suffix}`, zh: `mm-zh-${suffix}` };
  const english = fakeProvider(CLOUDFLARE_EMBEDDING_PROFILE_KEY);
  const multilingual = fakeProvider(MULTILINGUAL_EMBEDDING_PROFILE_KEY);
  try {
    for (const [locale, ownerId] of [["en", owners.en], ["zh-Hans", owners.zh]]) {
      await prisma.user.create({ data: { id: ownerId, name: ownerId, preferredLocale: locale } });
      await prisma.aiConsent.create({ data: { userId: ownerId, termsVersion: "ai-2026-10-15",
        aiProcessing: true, personalization: true, memoryEnabled: true, grantedAt: new Date() } });
      const event = await prisma.event.create({ data: { ownerId, content: locale === "en" ? "Synthetic walk" : "合成的散步记录",
        occurredAt: new Date("2026-12-18T12:00:00Z"), timezone: "UTC", localDate: "2026-12-18",
        idempotencyKey: `mm-${suffix}-${locale}`, memoryProcessingAllowed: true } });
      await prisma.eventMemory.create({ data: { ownerId, sourceEventId: event.id, memoryType: "EVENT",
        summary: locale === "en" ? "Synthetic walk by the river" : "和朋友在河边散步", eventDate: event.occurredAt } });
    }

    // The English profile never takes a Chinese-locale owner; the multilingual one takes both.
    assert.equal((await candidateBackfillPreflight(prisma, { ownerId: owners.zh })).eligible, 0);
    const zhBefore = await candidateBackfillPreflight(prisma, { ownerId: owners.zh, profileKey: MULTILINGUAL_EMBEDDING_PROFILE_KEY });
    assert.equal(zhBefore.eligible, 1);
    assert.equal(zhBefore.profileKey, MULTILINGUAL_EMBEDDING_PROFILE_KEY);
    assert.ok(zhBefore.estimatedCostUsd > 0 && zhBefore.estimatedCostUsd < 0.0001);
    await assert.rejects(candidateBackfillPreflight(prisma, { profileKey: "test-deterministic-v1" }), /registered Cloudflare profile/);

    for (const ownerId of [owners.en, owners.zh]) {
      assert.equal((await runCandidateBackfill({ prisma, provider: multilingual, ownerId, profileKey: MULTILINGUAL_EMBEDDING_PROFILE_KEY })).generated, 1);
    }
    assert.equal((await runCandidateBackfill({ prisma, provider: english, ownerId: owners.en })).generated, 1);
    // A provider for the other profile is refused.
    await assert.rejects(runCandidateBackfill({ prisma, provider: english, ownerId: owners.zh, profileKey: MULTILINGUAL_EMBEDDING_PROFILE_KEY }));
    assert.equal((await runCandidateBackfill({ prisma, provider: multilingual, ownerId: owners.zh, profileKey: MULTILINGUAL_EMBEDDING_PROFILE_KEY })).generated, 0, "idempotent");

    const rows = await prisma.$queryRawUnsafe(`
      SELECT "ownerId", "profileKey", vector_dims("embedding") AS dims FROM "EventMemoryEmbedding"
      WHERE "ownerId" = ANY($1) AND "status" = 'GENERATED' ORDER BY "ownerId", "profileKey"`, [owners.en, owners.zh]);
    assert.deepEqual(rows.map(r => [r.ownerId, r.profileKey, r.dims]), [
      [owners.en, CLOUDFLARE_EMBEDDING_PROFILE_KEY, 384],
      [owners.en, MULTILINGUAL_EMBEDDING_PROFILE_KEY, 1024],
      [owners.zh, MULTILINGUAL_EMBEDDING_PROFILE_KEY, 1024]]);

    const search = (provider, ownerId) => new SemanticEventRetrievalService({ prisma, provider })
      .retrieve({ identity: { userId: ownerId }, query: "散步", take: 3 });
    assert.deepEqual((await search(multilingual, owners.zh)).map(m => m.summary), ["和朋友在河边散步"]);
    assert.deepEqual((await search(multilingual, owners.en)).map(m => m.summary), ["Synthetic walk by the river"]);
    assert.deepEqual((await search(english, owners.en)).map(m => m.summary), ["Synthetic walk by the river"]);
    assert.deepEqual(await search(english, owners.zh), [], "the English profile stays English-only");
    // The recent-first pass of the reading: dateFrom after the memory leaves nothing.
    assert.deepEqual(await new SemanticEventRetrievalService({ prisma, provider: multilingual })
      .retrieve({ identity: { userId: owners.zh }, query: "散步", take: 3, dateFrom: new Date("2026-12-19T00:00:00Z") }), []);

    // The column takes 384 or 1024 only.
    await assert.rejects(prisma.$executeRawUnsafe(`UPDATE "EventMemoryEmbedding" SET "embedding" = $1::vector
      WHERE "ownerId" = $2`, `[${Array(512).fill(0.1).join(",")}]`, owners.zh), /EventMemoryEmbedding_dimensions_check/);

    // Turning Long-term Memory off hides both profiles' rows from the search.
    await prisma.aiConsent.update({ where: { userId: owners.zh }, data: { memoryEnabled: false } });
    await assert.rejects(search(multilingual, owners.zh));
  } finally {
    await prisma.user.deleteMany({ where: { id: { in: Object.values(owners) } } });
    await prisma.$disconnect();
  }
});

// A new Event: with AI_MULTILINGUAL_MEMORY=true its memory gets an English and a bge-m3 embedding job, each run by its
// own model; without it, only the English one, as before.
realTest("memory extraction queues the bge-m3 job only with AI_MULTILINGUAL_MEMORY=true, and each job uses its own profile", async () => {
  const { createProductionAiWorker } = await import("../../lib/ai-worker.js");
  const { PrismaAiJobRepository, AI_JOB_TYPES } = await import("../../lib/ai-jobs.js");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const owners = [`mm-job-on-${suffix}`, `mm-job-off-${suffix}`];
  const costGate = { reserve: async () => ({}) };
  const calls = [];
  const counting = (profileKey) => {
    const provider = fakeProvider(profileKey);
    return { ...provider, embedDocuments: async (texts) => { calls.push(profileKey); return provider.embedDocuments(texts); } };
  };
  try {
    for (const [index, ownerId] of owners.entries()) {
      const env = index === 0 ? { AI_MULTILINGUAL_MEMORY: "true" } : {};
      await prisma.user.create({ data: { id: ownerId, name: ownerId, preferredLocale: "zh-Hans" } });
      await prisma.aiConsent.create({ data: { userId: ownerId, termsVersion: "ai-2026-10-15",
        aiProcessing: true, personalization: true, memoryEnabled: true, grantedAt: new Date() } });
      const event = await prisma.event.create({ data: { ownerId, content: "今天和室友一起做饭",
        occurredAt: new Date("2026-12-18T12:00:00Z"), timezone: "UTC", localDate: "2026-12-18",
        idempotencyKey: `mm-job-${suffix}-${index}`, memoryProcessingAllowed: true } });
      const repository = new PrismaAiJobRepository(prisma);
      const extraction = await repository.enqueue({ identity: { userId: ownerId }, jobType: AI_JOB_TYPES.MEMORY_EXTRACTION,
        resourceId: event.id, eventId: event.id });
      const worker = createProductionAiWorker({ prisma, env, costGate,
        embeddingProvider: counting(CLOUDFLARE_EMBEDDING_PROFILE_KEY), multilingualEmbeddingProvider: counting(MULTILINGUAL_EMBEDDING_PROFILE_KEY) });
      await worker.runJob({ jobId: extraction.id, ownerId, jobType: AI_JOB_TYPES.MEMORY_EXTRACTION });
      const jobs = await prisma.aiJob.findMany({ where: { ownerId, jobType: "EMBEDDING_GENERATION" }, orderBy: { idempotencyKey: "asc" } });
      assert.deepEqual(jobs.map(job => job.idempotencyKey.split(":")[2]), index === 0
        ? [`${CLOUDFLARE_EMBEDDING_PROFILE_KEY}.1`, `${MULTILINGUAL_EMBEDDING_PROFILE_KEY}.1`] : [`${CLOUDFLARE_EMBEDDING_PROFILE_KEY}.1`]);
      calls.length = 0;
      for (const job of jobs) await worker.runJob({ jobId: job.id, ownerId, jobType: AI_JOB_TYPES.EMBEDDING_GENERATION });
      assert.deepEqual(calls, jobs.map(job => job.idempotencyKey.split(":")[2].replace(/\.1$/, "")), "each job ran on its own model");
      const rows = await prisma.$queryRawUnsafe(`SELECT "profileKey", vector_dims("embedding") AS dims FROM "EventMemoryEmbedding"
        WHERE "ownerId" = $1 AND "status" = 'GENERATED' ORDER BY "profileKey"`, ownerId);
      assert.deepEqual(rows.map(r => [r.profileKey, r.dims]), index === 0
        ? [[CLOUDFLARE_EMBEDDING_PROFILE_KEY, 384], [MULTILINGUAL_EMBEDDING_PROFILE_KEY, 1024]] : [[CLOUDFLARE_EMBEDDING_PROFILE_KEY, 384]]);
    }
  } finally {
    await prisma.user.deleteMany({ where: { id: { in: owners } } });
    await prisma.$disconnect();
  }
});
