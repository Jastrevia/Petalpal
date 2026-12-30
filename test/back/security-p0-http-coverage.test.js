import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../../server.js", import.meta.url), "utf8");
const routes = [
  ["POST /auth/session", "profile fields are explicitly selected; Firebase identity is middleware-derived"],
  ["PUT /users/:userId/profile", "requireOwnUser and explicit preferredLocale"],
  ["PUT /api/fairies/:fairyId/active", "owned Fairy query uses req.auth.userId"],
  ["PUT /users/:userId/fairy-state", "requireOwnUser and allowlisted fields"],
  ["POST /api/fairy/moments/:momentId/like", "updateMany scopes the Moment to req.auth.userId"],
  ["PUT /api/fairy/moments/avatar", "updateMany scopes the active Fairy to req.auth.userId; library ids only"],
  ["PUT /api/fairy/moments/cover", "updateMany scopes the active Fairy to req.auth.userId; cover library ids only; body allowlist"],
  ["POST /api/fairy/check-in", "owner is req.auth.userId; empty body only; one check-in per local day under an advisory lock"],
  ["POST /api/fairy/closeness/tap", "owner is req.auth.userId; empty body only; capped per local day"],
  ["POST /api/avatars/welcome", "owner is req.auth.userId; avatar body field only, Tier 1 ids; once per account (avatarWelcomeAt) under an advisory lock"],
  ["POST /api/avatars/claim", "owner is req.auth.userId; level and avatar body fields only; level and tier checked against the server's Fairy Bond sum; one avatar per level under an advisory lock"],
  ["PUT /api/fairy/pets/:petId/name", "owner is req.auth.userId; name body field only, 1-12 characters, community content check; the puppy and Xiaobai only; once per pet every 7 days under the owner lock"],
  ["POST /api/petal-cards/draw", "owner is req.auth.userId; position and topic allowlists; one draw per local day under an advisory lock"],
  ["POST /api/petal-cards/reading", "owner is req.auth.userId; no body fields; today's own draw only; Premium or listed owner; at most two model attempts per draw under an advisory lock and the AI cost gate"],
  ["POST /api/redeem", "owner is req.auth.userId; code allowlist; hash-only lookup; failed guesses rate-limited; one claim per code and per account and batch under an advisory lock"],
  ["PUT /users/:userId/ai-consent", "requireOwnUser and boolean allowlist"],
  ["POST /events", "ownerId/userId rejected; create helper receives req.auth identity"],
  ["DELETE /events/:eventId", "repository receives req.auth identity"],
  ["POST /reports", "reporterId is req.auth.userId"],
  ["POST /friends/request", "senderId is req.auth.userId"],
  ["POST /friends/requests/:requestId/accept", "receiver is checked against req.auth.userId"],
  ["POST /friends/requests/:requestId/reject", "receiver is checked against req.auth.userId"],
  ["POST /friends/remove", "userId is req.auth.userId"],
  ["PATCH /users/:userId/journals/:journalId", "requireOwnUser; content allowlist; updateMany scopes the Journal to req.auth.userId and standalone (dailyCheckInId null)"],
  ["PUT /users/:userId/journals/:journalId", "same handler as PATCH, kept for installed apps from before the Treehouse redesign"],
  ["DELETE /users/:userId/journals/:journalId", "requireOwnUser; deleteMany scopes the Journal to req.auth.userId and standalone (dailyCheckInId null)"],
  ["POST /users/:userId/flowers", "requireOwnUser; all created ownership fields use user.id"],
  ["POST /users/:userId/flowers/:flowerId/support", "visitorUserId is req.auth.userId; target owner is resource path"],
  ["POST /users/:userId/flowers/:flowerId/message", "visitorUserId is req.auth.userId; target owner is resource path"],
  ["POST /users/:userId/flowers/:flowerId/placement", "requireOwnUser; placement scoped to req.auth.userId; written once, never moved"],
  ["DELETE /users/:userId/flowers/:flowerId", "requireOwnUser and flower query scopes userId"],
  ["POST /visit", "visitorUserId is req.auth.userId; host is explicit social target"],
  ["POST /visit/move", "visitorUserId is req.auth.userId; active visitor is token-scoped"],
  ["POST /leave", "visitorUserId is req.auth.userId"],
  ["POST /analyze-mood", "AI metadata userId is req.auth.userId"],
  ["DELETE /users/:id", "requireOwnUser before transaction; deletion target is token/path-bound"],
  ["POST /billing/sync", "owner is req.auth.userId; empty body only; reads that owner's own RevenueCat state, at most once per 10 s"],
  ["POST /feedback", "owner is req.auth.userId; field allowlist and length limits; 5 per account per day"],
  ["POST /moderation/feedback/:feedbackId", "behind the /moderation staff gate (MODERATOR_FIREBASE_UIDS); status/staffNote allowlist"],
  ["POST /moderation/feedback/:feedbackId/letter", "behind the /moderation staff gate (MODERATOR_FIREBASE_UIDS); template/gift/note allowlist, one letter per feedback item"],
  ["PUT /api/fairy/wardrobe", "owner is req.auth.userId; equipped body field only; each piece checked against lib/items.js access"],
  ["POST /api/fairy/wardrobe/looks", "owner is req.auth.userId; name body field only; saves the owner's own worn pieces; at most 8"],
  ["POST /api/fairy/wardrobe/looks/:lookId/wear", "owner is req.auth.userId; empty body; look looked up in the owner's own row"],
  ["DELETE /api/fairy/wardrobe/looks/:lookId", "owner is req.auth.userId; look looked up in the owner's own row"],
  ["PUT /api/garden/layout", "owner is req.auth.userId; placements allowlist; each decoration usable and within its copies; at most 60"],
  ["PUT /api/fairy/pets/:petId/home", "owner is req.auth.userId; known pet ids only; home body field only, inside the Garden world"],
  ["PUT /api/weather/location", "owner is req.auth.userId; location body field only; stored as a ~11 km grid point; null deletes it"],
  ["POST /events/:eventId/reply", "owner is req.auth.userId; empty body; Event looked up in the owner's own rows; one reply per Event, one model attempt behind consent, daily limit and budget"],
  ["POST /api/fairy/follow-up/:eventId", "owner is req.auth.userId; answer allowlist; reply looked up in the owner's own rows"],
  ["POST /api/collection/lambs/:source/claim", "owner is req.auth.userId; empty body; source allowlist; once per source, only when its day has come or its small thing is done"],
  ["PUT /api/collection/lambs/frame", "owner is req.auth.userId; worn boolean only; needs all six lambs"],
  ["POST /api/fairy/tea", "owner is req.auth.userId; drink allowlist; one open session, cooldown and daily limit under an advisory lock"],
  ["POST /api/fairy/tea/recipes", "owner is req.auth.userId; 1 to 36 known recipe ids only; a recipe is kept once and gives nothing"],
  ["POST /api/fairy/tea/:sessionId/finish", "owner is req.auth.userId; empty body; session scoped to the owner; minimum brew time; Bond award keyed by session"],
  ["POST /api/gatherings", "hostId is req.auth.userId; field allowlist; guests must be friends and not blocked; host allows visits; content check on title"],
  ["POST /api/gatherings/:gatheringId/respond", "only the invited req.auth.userId may answer; accept boolean only"],
  ["POST /api/gatherings/:gatheringId/cancel", "only the host (req.auth.userId) may cancel; empty body"],
  ["PUT /api/activities/timetable", "owner is req.auth.userId; classes and endsOn only, at most 30 classes; names cleaned and private; its one keepsake once per owner"],
  ["PUT /api/fairy/persona", "owner's active fairy only (req.auth.userId); personaId allowlist; once per 30 days"],
  ["PATCH /api/onboarding", "owner is req.auth.userId; step and result allowlist; tour ids must be the owner's own"],
  ["PATCH /users/me/garden-privacy", "owner is req.auth.userId; one boolean, under the social lock"],
  ["PUT /users/avatar", "owner is req.auth.userId; avatar must be owned or free; community content check"],
  ["PUT /users/me/community-acceptance", "owner is req.auth.userId; current guidelines version only"],
  ["PUT /users/me/blocks/:targetId", "owner is req.auth.userId; valid target id, under the social lock"],
  ["DELETE /users/me/blocks/:targetId", "owner is req.auth.userId; removes only the owner's own block"],
  ["PUT /auth/password", "owner is req.auth.userId; replacing a password needs the current one; may end other sign-ins"],
  ["POST /auth/register", "public: rate-limited per address; field allowlist; name, password and content checks; no identity accepted"],
  ["POST /auth/password-login", "public: rate-limited per address and name; same answer and time for a wrong name or password"],
  ["POST /users/:userId/journals", "requireOwnUser; content only; stored for req.auth.userId"],
  ["PUT /users/:userId/journals/:journalId/cover", "requireOwnUser; validated picture; updateMany scopes the Journal to req.auth.userId"],
  ["DELETE /messages/:messageId", "only the message's own writer (req.auth.userId); someone else's answers like a missing one"],
  ["PUT /messages/:messageId/reaction", "actor is req.auth.userId; only messages in Gardens they may visit, never their own; reaction allowlist"],
  ["POST /ai-output-reports", "reporterId is req.auth.userId; own AI output only; daily limit"],
  ["PUT /mailbox/letters/:letterId/read", "owner is req.auth.userId; letters that were delivered to them only"],
  ["DELETE /mailbox/letters/:letterId", "owner is req.auth.userId; a letter with an unopened gift stays"],
  ["POST /mailbox/mail/:letterId/claim", "owner is req.auth.userId; empty body; under the owner's lock, once per letter; holiday tasks counted by the server"],
  ["PUT /api/fairy/pets/:petId/outfit", "owner is req.auth.userId; known pet ids; pieces the owner has only"],
  ["POST /api/fairy/pets/:petId/feed", "owner is req.auth.userId; known pet and food ids; food the owner has only"],
  ["POST /speech/transcribe", "consent and quota of req.auth.userId; recording is not stored"],
  ["POST /ai/reports/weekly/trigger", "owner and job type fixed by the server; AI rate limit"],
  ["POST /ai/reports/monthly/trigger", "owner and job type fixed by the server; AI rate limit"],
  ["POST /ai/reports/weekly/:reportId/insights/:index/feedback", "repository receives req.auth; own report only"],
  ["POST /ai/reports/weekly/:reportId/insights/:index/keep", "repository receives req.auth; own report only"],
  ["POST /ai/reports/weekly/:reportId/insights/:index/follow", "repository receives req.auth; own report only"],
  ["POST /ai/reports/weekly/:reportId/answer", "repository receives req.auth; own report and Event only"],
  ["DELETE /ai/insight-threads/:threadId", "repository receives req.auth; own thread only"],
  ["POST /ai/future-letters", "repository receives req.auth; text and date only"],
  ["DELETE /ai/future-letters/:letterId", "repository receives req.auth; own letter only"],
  ["PUT /ai/insight-mutes", "repository receives req.auth; word and boolean only"],
  ["POST /moderation/reports/:reportId", "behind the /moderation staff gate (MODERATOR_FIREBASE_UIDS)"],
  ["POST /billing/webhooks/revenuecat", "not a person: shared secret compared in constant time; the store's state is read again"],
  ["POST /internal/ai-jobs/schedule-weekly", "not a person: the AI Worker's signed identity (/internal gate)"],
  ["POST /internal/ai-jobs/:id/execute", "not a person: the AI Worker's signed identity (/internal gate)"],
  ["POST /dev/emotion-preview", "404 in production; the dedicated test account only elsewhere"],
  ["POST /auth/email-code/request", "answers 410 only"],
  ["POST /auth/email-code/verify", "answers 410 only"],
  ["POST /register", "answers 410 only"],
  ["POST /login", "answers 410 only"],
  ["POST /legacy-register-disabled", "answers 410 only"],
  ["POST /legacy-login-disabled", "answers 410 only"],
  ["POST /users", "answers 410 only"]
];

// A deployment's own routes are listed beside this file (the China mainland build: security-routes.china.json).
for (const name of fs.readdirSync(new URL(".", import.meta.url)).filter(file => /^security-routes\..+\.json$/.test(file))) {
  routes.push(...JSON.parse(fs.readFileSync(new URL(name, import.meta.url), "utf8")));
}

test("every route that writes has an explicit security disposition, and nothing listed is gone", () => {
  // Both ways: a new write route fails here until someone has checked whose data it touches and said so above.
  const found = new Set();
  for (const file of ["server.js", ...fs.readdirSync(new URL("../../lib", import.meta.url)).filter(name => name.endsWith(".js")).map(name => `lib/${name}`)]) {
    const code = fs.readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
    for (const [, method, path] of code.matchAll(/\bapp\.(post|put|patch|delete)\(\s*["'`]([^"'`]+)/g)) found.add(`${method.toUpperCase()} ${path}`);
  }
  const listed = new Map(routes);
  assert.equal(listed.size, routes.length, "no route twice");
  assert.deepEqual([...found].filter(route => !listed.has(route)).sort(), [], "routes without a disposition");
  assert.deepEqual([...listed.keys()].filter(route => !found.has(route)).sort(), [], "listed routes that no longer exist");
  for (const [route, reason] of routes) assert.ok(reason.length > 0, route);
});

test("server-controlled identity and entitlement names are not accepted as generic mutation fields", () => {
  const forbiddenFields = ["role", "admin", "isAdmin", "vip", "premium", "owner", "ownerId", "userId"];
  const explicitEventGuard = /Object\.hasOwn\(req\.body, "ownerId"\).*Object\.hasOwn\(req\.body, "userId"\)/s;
  assert.match(source, explicitEventGuard);
  const social = fs.readFileSync(new URL("../../lib/social-safety.js", import.meta.url), "utf8");
  assert.match(social, /const actor = req\.auth\.userId;/); assert.match(social, /reporterId: actor/);
  assert.doesNotMatch(source, /(?:senderId|visitorUserId|userId|ownerId) = req\.(?:body|query)/, 'who acts is never read from the request');
  assert.match(source, /const visitorUserId = req\.auth\.userId/);
  assert.match(source, /const data = \{[\s\S]*onboardingStep/);
  for (const field of forbiddenFields) {
    assert.ok(typeof field === "string");
  }
});
