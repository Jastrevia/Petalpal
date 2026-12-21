// Staff-page alarm for a rejected Anthropic key (GET /moderation/ai-health). The production key lasts
// about a month; when it expires every Claude call fails with AI_GATEWAY_PROVIDER_AUTH_FAILED and,
// without this, nobody notices for days. Read-only, counts and timestamps only: no user, draw or job id.
// Sources: tarot attempts (AuditEvent PETAL_READING_FAILED, lib/petal-reading.js) and Weekly/Monthly
// jobs whose last attempt failed with the code (AIJob.lastError, lib/ai-worker.js). A Weekly 2.0 report
// that fell back to code templates succeeded, so it is not counted here.

export const PROVIDER_AUTH_CODE = "AI_GATEWAY_PROVIDER_AUTH_FAILED";
export const PROVIDER_AUTH_WINDOW_HOURS = 24;

const iso = value => value ? new Date(value).toISOString() : null;
const minDate = (a, b) => !a ? b : !b ? a : (a < b ? a : b);
const maxDate = (a, b) => !a ? b : !b ? a : (a > b ? a : b);

export async function providerAuthFailures(prisma, { now = new Date() } = {}) {
  const since = new Date(now.getTime() - PROVIDER_AUTH_WINDOW_HOURS * 3_600_000);
  const [row] = await prisma.$queryRawUnsafe(`/* ai-provider-health */ SELECT
      r."count"::int AS "readings", r."firstAt" AS "readingsFirstAt", r."lastAt" AS "readingsLastAt",
      j."count"::int AS "reportJobs", j."firstAt" AS "jobsFirstAt", j."lastAt" AS "jobsLastAt"
    FROM (SELECT count(*) AS "count", min("createdAt") AS "firstAt", max("createdAt") AS "lastAt" FROM "AuditEvent"
          WHERE "eventType" = 'PETAL_READING_FAILED' AND "reasonCode" = $2 AND "createdAt" >= $1) r,
         (SELECT count(*) AS "count", min("updatedAt") AS "firstAt", max("updatedAt") AS "lastAt" FROM "AIJob"
          WHERE "lastError" = $3 AND "updatedAt" >= $1) j`,
    since, PROVIDER_AUTH_CODE, `AI job failed: ${PROVIDER_AUTH_CODE}`);
  const readings = Number(row?.readings ?? 0), reportJobs = Number(row?.reportJobs ?? 0);
  return {
    code: PROVIDER_AUTH_CODE, windowHours: PROVIDER_AUTH_WINDOW_HOURS, count: readings + reportJobs, readings, reportJobs,
    firstAt: iso(minDate(row?.readingsFirstAt, row?.jobsFirstAt)), lastAt: iso(maxDate(row?.readingsLastAt, row?.jobsLastAt))
  };
}
