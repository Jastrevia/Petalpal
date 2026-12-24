import assert from "node:assert/strict";
import test from "node:test";

import prisma from "../../lib/prisma.js";
import { hashPassword, verifyPassword } from "../../lib/accounts.js";
import { setSessionEnderForTests } from "../../lib/session-ender.js";
import { setFirebaseSignInTokenIssuerForTests, setFirebaseTokenVerifierForTests } from "../../lib/auth.js";
import { app } from "../../server.js";

// A forgotten password is set again only through the account's email: a reset link, then a
// sign-in with that email just now. The email must be verified: an unverified address could be anyone's.
test("a forgotten password is reset only by a fresh sign-in with a verified email", async t => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}`;
  const now = Math.floor(Date.now() / 1000);
  let hash = await hashPassword("before123");
  const originals = { user: prisma.user.findUnique, find: prisma.accountPassword.findUnique, upsert: prisma.accountPassword.upsert };
  prisma.user.findUnique = async () => ({ id: "u1" });
  prisma.accountPassword.findUnique = async () => ({ hash });
  prisma.accountPassword.upsert = async ({ update }) => { hash = update.hash; };
  t.after(() => {
    prisma.user.findUnique = originals.user; prisma.accountPassword.findUnique = originals.find; prisma.accountPassword.upsert = originals.upsert;
    setFirebaseTokenVerifierForTests();
  });
  const reset = () => fetch(`${url}/auth/password`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: "Bearer t" },
    body: JSON.stringify({ password: "after123" }) });
  const signedIn = claims => setFirebaseTokenVerifierForTests(async () => ({ uid: "fb1", email: "a@b.co", ...claims }));

  signedIn({ firebase: { sign_in_provider: "password" }, email_verified: false, auth_time: now });
  assert.equal((await reset()).status, 403, "an unverified email");
  signedIn({ firebase: { sign_in_provider: "password" }, email_verified: true, auth_time: now - 3600 });
  assert.equal((await reset()).status, 403, "a sign-in an hour ago");
  signedIn({ firebase: { sign_in_provider: "custom" }, email_verified: true, auth_time: now });
  assert.equal((await reset()).status, 403, "a name-and-password sign-in needs the current password");
  assert.equal(await verifyPassword("before123", hash), true);
  signedIn({ firebase: { sign_in_provider: "password" }, email_verified: true, auth_time: now });
  assert.equal((await reset()).status, 200);
  assert.equal(await verifyPassword("after123", hash), true);
});

// An email connected but never verified could be anyone's (and Firebase mails a reset link to any address
// on file), so signing in with it opens nothing; the account name or PP number (a custom token) still does.
test("an email-and-password sign-in with an unverified address opens no account", async t => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}`;
  const original = prisma.user.findUnique;
  prisma.user.findUnique = async () => ({ id: "u1", name: "Bloom_22", accountId: "PP12345678", email: null, emailVerifiedAt: null });
  t.after(() => { prisma.user.findUnique = original; setFirebaseTokenVerifierForTests(); });
  const recovery = () => fetch(`${url}/auth/recovery`, { headers: { Authorization: "Bearer t" } });
  setFirebaseTokenVerifierForTests(async () => ({ uid: "fb1", email: "a@b.co", email_verified: false, firebase: { sign_in_provider: "password" } }));
  const refused = await recovery();
  assert.equal(refused.status, 403);
  assert.equal((await refused.json()).code, "EMAIL_UNVERIFIED");
  setFirebaseTokenVerifierForTests(async () => ({ uid: "fb1", email: "a@b.co", email_verified: true, firebase: { sign_in_provider: "password" } }));
  assert.notEqual((await recovery()).status, 403, "a verified email signs in");
  setFirebaseTokenVerifierForTests(async () => ({ uid: "fb1", firebase: { sign_in_provider: "custom" } }));
  assert.notEqual((await recovery()).status, 403, "the account name or PP number signs in");
});

// Someone who learned the old password must not stay signed in after it is replaced.
test("replacing a password ends every other sign-in, and this device carries on", async t => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}`;
  let hash = await hashPassword("before123"), ended = [], issuer = async uid => `pass-${uid}`;
  const originals = { user: prisma.user.findUnique, find: prisma.accountPassword.findUnique, upsert: prisma.accountPassword.upsert };
  prisma.user.findUnique = async () => ({ id: "u1" });
  prisma.accountPassword.findUnique = async () => (hash ? { hash } : null);
  prisma.accountPassword.upsert = async ({ update }) => { hash = update.hash; };
  setFirebaseTokenVerifierForTests(async () => ({ uid: "fb1", firebase: { sign_in_provider: "custom" } }));
  setSessionEnderForTests(async uid => { ended.push(uid); });
  setFirebaseSignInTokenIssuerForTests(async uid => issuer(uid));
  t.after(() => {
    prisma.user.findUnique = originals.user; prisma.accountPassword.findUnique = originals.find; prisma.accountPassword.upsert = originals.upsert;
    setFirebaseTokenVerifierForTests(); setSessionEnderForTests(); setFirebaseSignInTokenIssuerForTests();
  });
  const change = async body => { const response = await fetch(`${url}/auth/password`, { method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: "Bearer t" }, body: JSON.stringify(body) }); return [response.status, await response.json()]; };

  assert.equal((await change({ password: "after1234", currentPassword: "wrong1234", endOtherSessions: true }))[0], 403);
  assert.deepEqual(ended, [], "a wrong current password signs nobody out");
  assert.deepEqual(await change({ password: "after1234", currentPassword: "before123" }), [200, { hasPassword: true }]);
  assert.deepEqual(ended, [], "an app that cannot take the new sign-in is not signed out");
  assert.deepEqual(await change({ password: "again1234", currentPassword: "after1234", endOtherSessions: true }), [200, { hasPassword: true, signInToken: "pass-fb1" }]);
  assert.deepEqual(ended, ["fb1"]);
  issuer = async () => { throw new Error("no credential"); };
  assert.deepEqual(await change({ password: "third1234", currentPassword: "again1234", endOtherSessions: true }), [200, { hasPassword: true }]);
  assert.deepEqual(ended, ["fb1"], "without a new sign-in for this device, nobody is signed out");
  hash = null;
  assert.deepEqual((await change({ password: "first1234", endOtherSessions: true }))[1], { hasPassword: true }, "a first password has no old sign-ins to end");
});
