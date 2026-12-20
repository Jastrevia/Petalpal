// Evidence limits shared by the backend and the Cloudflare Worker (cloudflare-worker/src/index.js).
// Keep this file free of imports: the Worker bundles it, and anything it pulled in would have to run on Workers.
export const REPORT_EVIDENCE_LIMITS = Object.freeze({
  WEEKLY: Object.freeze({ candidateTake: 32, maxEvidence: 8, maxContextCharacters: 4_000, maxPerTheme: 2, minimumEvidence: 2 }),
  MONTHLY: Object.freeze({ candidateTake: 64, maxEvidence: 16, maxContextCharacters: 8_000, maxPerTheme: 3, minimumEvidence: 3 })
});
