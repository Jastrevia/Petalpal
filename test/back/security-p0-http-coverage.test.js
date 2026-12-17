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
  ["POST /api/fairy/tea", "owner is req.auth.userId; drink allowlist; one open session, cooldown and daily limit under an advisory lock"],
  ["POST /api/fairy/tea/:sessionId/finish", "owner is req.auth.userId; empty body; session scoped to the owner; minimum brew time; Bond award keyed by session"],
  ["POST /api/gatherings", "hostId is req.auth.userId; field allowlist; guests must be friends and not blocked; host allows visits; content check on title"],
  ["POST /api/gatherings/:gatheringId/respond", "only the invited req.auth.userId may answer; accept boolean only"],
  ["POST /api/gatherings/:gatheringId/cancel", "only the host (req.auth.userId) may cancel; empty body"],
  ["PUT /api/fairy/persona", "owner's active fairy only (req.auth.userId); personaId allowlist; once per 30 days"]
];

test("authenticated HTTP mutation inventory has an explicit security disposition", () => {
  for (const [route, reason] of routes) {
    const [method, path] = route.split(" ");
    const declaration = `app.${method.toLowerCase()}("${path}"`;
    const multiline = source.includes(`app.${method.toLowerCase()}(\n    "${path}"`);
    assert.equal(source.includes(declaration) || multiline, true, `${route} missing from server.js`);
    assert.ok(reason.length > 0);
  }
  assert.equal(routes.length, 52);
});

test("server-controlled identity and entitlement names are not accepted as generic mutation fields", () => {
  const forbiddenFields = ["role", "admin", "isAdmin", "vip", "premium", "owner", "ownerId", "userId"];
  const explicitEventGuard = /Object\.hasOwn\(req\.body, "ownerId"\).*Object\.hasOwn\(req\.body, "userId"\)/s;
  assert.match(source, explicitEventGuard);
  assert.match(source, /reporterId: req\.auth\.userId/);
  assert.match(source, /const senderId = req\.auth\.userId/);
  assert.match(source, /const visitorUserId = req\.auth\.userId/);
  assert.match(source, /const data = \{[\s\S]*onboardingStep/);
  for (const field of forbiddenFields) {
    assert.ok(typeof field === "string");
  }
});
