import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { firebaseRelay } from "../../lib/firebase-relay.js";
import { app as realApp } from "../../server.js";

const KEY = "AIzaTestTestTestTestTestTest_123";
const jwt = aud => `h.${Buffer.from(JSON.stringify({ aud })).toString("base64url")}.s`;
const OURS = jwt("petalpal-b212c");
async function serve(t, app) {
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}
async function relay(t, answer = { idToken: OURS, refreshToken: "r" }, status = 200) {
  const sent = [];
  const app = express();
  app.use("/auth/firebase", firebaseRelay({ env: {}, fetchImpl: async (url, init) => {
    sent.push({ url, ...init });
    if (answer instanceof Error) throw answer;
    return new Response(JSON.stringify(answer), { status });
  } }));
  const base = await serve(t, app);
  const post = (path, body, headers = { "Content-Type": "application/json" }) => fetch(`${base}/auth/firebase${path}`, { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });
  return { sent, post, base };
}

test("a sign-in and an hourly refresh reach Google's two addresses, and only what they need goes along", async t => {
  const { sent, post } = await relay(t);
  const signIn = await post(`/identity/v1/accounts:signInWithCustomToken?key=${KEY}`, { token: "custom", returnSecureToken: true },
    { "Content-Type": "application/json", "X-Firebase-Locale": "zh-CN", Cookie: "secret=1", Authorization: "Bearer x" });
  assert.equal(signIn.status, 200);
  assert.equal(signIn.headers.get("cache-control"), "no-store");
  assert.deepEqual(await signIn.json(), { idToken: OURS, refreshToken: "r" });
  assert.equal(sent[0].url, `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${KEY}`);
  assert.deepEqual(sent[0].headers, { "Content-Type": "application/json", "X-Firebase-Locale": "zh-CN" });
  assert.deepEqual(JSON.parse(sent[0].body), { token: "custom", returnSecureToken: true });

  await post(`/token/v1/token?key=${KEY}`, "grant_type=refresh_token&refresh_token=abc%2B1", { "Content-Type": "application/x-www-form-urlencoded" });
  assert.equal(sent[1].url, `https://securetoken.googleapis.com/v1/token?key=${KEY}`);
  assert.equal(sent[1].body, "grant_type=refresh_token&refresh_token=abc%2B1");
});

test("nothing but the app's own sign-in calls is passed on", async t => {
  const { sent, post, base } = await relay(t);
  for (const path of ["/identity/v1/accounts:delete", "/identity/v1/accounts:signInWithIdp", "/identity/v1/projects", "/identity/v2/accounts:signUp",
    "/identity/v1/accounts:lookup/../x", "/token/v1/other", "/https://example.com/", "/"]) {
    assert.equal((await post(`${path}?key=${KEY}`, {})).status, 404, path);
  }
  assert.equal((await fetch(`${base}/auth/firebase/token/v1/token?key=${KEY}`)).status, 404, "GET");
  for (const [path, body] of [
    ["/identity/v1/accounts:signInWithPassword", { email: "a@b.c" }],
    [`/identity/v1/accounts:signInWithPassword?key=bad key&x=1`, { email: "a@b.c" }],
    [`/identity/v1/accounts:signUp?key=${KEY}`, { email: "a@b.c", password: "x" }],
    [`/identity/v1/accounts:lookup?key=${KEY}`, { idToken: jwt("someone-else") }],
    [`/identity/v1/accounts:lookup?key=${KEY}`, { idToken: "nonsense" }],
    [`/identity/v1/accounts:lookup?key=${KEY}`, "{broken"]
  ]) {
    const answer = await post(path, body);
    assert.equal(answer.status, 400, path);
    assert.equal(typeof (await answer.json()).error.message, "string", "Firebase's own error shape");
  }
  assert.equal(sent.length, 0);
});

test("another project's token never comes back through here", async t => {
  const { post } = await relay(t, { idToken: jwt("someone-else"), refreshToken: "r" });
  const answer = await post(`/identity/v1/accounts:signInWithPassword?key=${KEY}`, { email: "a@b.c", password: "x" });
  assert.equal(answer.status, 400);
  assert.doesNotMatch(await answer.text(), /refreshToken/);
});

test("Google's refusals keep their status and words, and an outage says so", async t => {
  const refused = await relay(t, { error: { code: 400, message: "INVALID_LOGIN_CREDENTIALS" } }, 400);
  const answer = await refused.post(`/identity/v1/accounts:signInWithPassword?key=${KEY}`, { email: "a@b.c", password: "x" });
  assert.equal(answer.status, 400);
  assert.equal((await answer.json()).error.message, "INVALID_LOGIN_CREDENTIALS");
  const down = await relay(t, new Error("offline"));
  assert.equal((await down.post(`/identity/v1/accounts:signInWithPassword?key=${KEY}`, { email: "a@b.c", password: "x" })).status, 503);
});

test("guessing one email's password stops after ten tries, in words the app understands", async t => {
  const { post, sent } = await relay(t, { error: { code: 400, message: "INVALID_LOGIN_CREDENTIALS" } }, 400);
  const guess = email => post(`/identity/v1/accounts:signInWithPassword?key=${KEY}`, { email, password: "x" });
  for (let i = 0; i < 10; i++) assert.equal((await guess(i % 2 ? "A@b.c" : " a@b.c")).status, 400);
  const stopped = await guess("a@b.c");
  assert.equal(stopped.status, 429);
  assert.equal((await stopped.json()).error.message, "TOO_MANY_ATTEMPTS_TRY_LATER");
  assert.equal((await guess("other@b.c")).status, 400, "someone else is not held up");
  assert.equal(sent.length, 11);
});

test("the real server answers here without a session, and still refuses what is not a sign-in call", async t => {
  const base = await serve(t, realApp);
  const answer = await fetch(`${base}/auth/firebase/identity/v1/accounts:delete?key=${KEY}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  assert.equal(answer.status, 404);
  assert.equal((await answer.json()).error.message, "OPERATION_NOT_ALLOWED");
});
