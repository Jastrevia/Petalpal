// At most DAILY_FLOWER_LIMIT flowers planted per account-local day (time.md); VIP owners pass their
// own limit (lib/billing.js VIP_LIMITS.dailyFlowers). A flower counts when it is planted, not when
// its Event is written: an Event left unplanted costs nothing and its flower can be planted another
// day. The count lives in DailyFlowerQuota, not in Flower rows, so deleting a flower never gives the
// day's planting back.
// DAILY_GROW_LIMIT_ENABLED=false (synthetic TEST runs) lifts the limit, as for Daily Grow.
export const DAILY_FLOWER_LIMIT = 2;
// Events a day: as many as the day's flowers (2, VIP 3; owner's decision 2026-12-21), so every
// Event can grow its flower. Each Event is also read by the LLM. Same switch as above; server.js
// passes the owner's flower limit to lib/ai-jobs.js as dailyEventLimit.
export const flowerLimitEnabled = () => process.env.DAILY_GROW_LIMIT_ENABLED !== "false";

// Takes one of the day's plantings inside the caller's transaction. A single conditional
// upsert, so two requests at once can never both take the last one.
export async function reserveFlowerPlanting(tx, { userId, localDate, limit = DAILY_FLOWER_LIMIT }) {
  if (!flowerLimitEnabled()) return { granted: true, limit: null, planted: null };
  const rows = await tx.$queryRawUnsafe(
    `/* flower-quota:reserve */ INSERT INTO "DailyFlowerQuota" ("userId", "localDate", "planted", "updatedAt")
     VALUES ($1, $2, 1, CURRENT_TIMESTAMP)
     ON CONFLICT ("userId", "localDate") DO UPDATE
       SET "planted" = "DailyFlowerQuota"."planted" + 1, "updatedAt" = CURRENT_TIMESTAMP
       WHERE "DailyFlowerQuota"."planted" < $3
     RETURNING "planted"`,
    userId, localDate, limit);
  if (rows.length) return { granted: true, limit, planted: Number(rows[0].planted) };
  return { granted: false, limit, planted: limit };
}

// Whether today still has a planting left, without taking it. An Event written once the day is
// full grows no flower, as there would be nothing left to plant it with.
export async function flowerPlantingOpen(tx, { userId, localDate, limit = DAILY_FLOWER_LIMIT }) {
  if (!flowerLimitEnabled()) return { granted: true, limit: null, planted: null };
  const row = await tx.dailyFlowerQuota.findUnique({ where: { userId_localDate: { userId, localDate } } });
  const planted = Math.min(row?.planted ?? 0, limit);
  return { granted: planted < limit, limit, planted };
}

export async function flowerQuotaToday(prisma, { userId, localDate, limit = DAILY_FLOWER_LIMIT }) {
  if (!flowerLimitEnabled()) return { localDate, limit: null, planted: null, remaining: null };
  const row = await prisma.dailyFlowerQuota.findUnique({ where: { userId_localDate: { userId, localDate } } });
  const planted = Math.min(row?.planted ?? 0, limit);
  return { localDate, limit, planted, remaining: limit - planted };
}
