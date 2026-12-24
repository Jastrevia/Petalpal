// Google's sign-in servers cannot be reached from mainland China, so an app there made an account and then waited a
// minute only to fail. When the app finds Google out of reach (mobile/src/services/googleRoute.ts) it sends its Firebase
// Auth calls here, and this server passes them on: accounts, passwords and tokens are the same ones as everywhere else.
//
// Only the calls the app makes are passed on, to two fixed Google addresses. Nothing in them is logged or kept.
import express from "express";
import { ipKeyGenerator } from "express-rate-limit";
import { createRateLimiter } from "./rate-limit.js";

const IDENTITY = "https://identitytoolkit.googleapis.com", TOKEN = "https://securetoken.googleapis.com/v1/token";
const ACCOUNT_CALLS = new Set(["signInWithCustomToken", "signInWithPassword", "lookup", "update", "sendOobCode", "signUp"]);
const TIMEOUT_MS = 15_000;

// Firebase's own error shape: the app's Firebase client turns it into the messages it already has.
const problem = (res, status, message) => res.status(status).json({ error: { code: status, message } });

function audienceOf(token) {
  try { return JSON.parse(Buffer.from(String(token).split(".")[1], "base64url").toString("utf8")).aud; } catch { return null; }
}

function targetOf(path) {
  if (path === "/token/v1/token") return { url: TOKEN, form: true };
  const call = path.match(/^\/identity\/v1\/accounts:([A-Za-z]+)$/)?.[1];
  return call && ACCOUNT_CALLS.has(call) ? { url: `${IDENTITY}/v1/accounts:${call}`, call } : null;
}

export function firebaseRelay({ fetchImpl = (...args) => fetch(...args), env = process.env, now = Date.now } = {}) {
  const router = express.Router();
  // Behind one address Google no longer sees who is guessing, so guesses and mails are counted here.
  const windowMs = 15 * 60 * 1000;
  const perAddress = createRateLimiter({ limit: 30, windowMs, key: req => ipKeyGenerator(req.ip), now });
  // Staying signed in asks once an hour, and many homes in China share one address.
  const all = createRateLimiter({ limit: 200, windowMs, key: req => ipKeyGenerator(req.ip), now });
  const perEmail = createRateLimiter({ limit: 10, windowMs, key: req => String(req.body?.email ?? "").trim().toLowerCase(), now });
  router.use((req, res, next) => {
    const json = res.json.bind(res);
    res.json = body => json(typeof body?.error === "string"
      ? { error: { code: res.statusCode, message: res.statusCode === 429 ? "TOO_MANY_ATTEMPTS_TRY_LATER" : "INVALID_REQUEST" } } : body);
    res.set("Cache-Control", "no-store");
    const target = req.method === "POST" ? targetOf(req.path) : null;
    if (!target) return problem(res, 404, "OPERATION_NOT_ALLOWED");
    req.relay = target;
    return next();
  });
  router.use(all);
  router.use((req, res, next) => (req.relay.form ? express.urlencoded({ extended: false, limit: "16kb" }) : express.json({ limit: "16kb" }))(req, res, next));
  router.use((req, res, next) => {
    if (!["signInWithPassword", "sendOobCode"].includes(req.relay.call)) return next();
    return perAddress(req, res, () => perEmail(req, res, next));
  });
  router.use(async (req, res) => {
    const { url, form, call } = req.relay, key = req.query.key, body = req.body;
    const project = env.FIREBASE_PROJECT_ID || "petalpal-b212c";
    if (typeof key !== "string" || !/^[A-Za-z0-9_-]{20,80}$/.test(key) || !body || typeof body !== "object" || Array.isArray(body)) return problem(res, 400, "INVALID_REQUEST");
    if (form && (body.grant_type !== "refresh_token" || typeof body.refresh_token !== "string")) return problem(res, 400, "INVALID_REFRESH_TOKEN");
    // Accounts are made by /auth/register; this call only adds an email to the account already signed in.
    if (["signUp", "update", "lookup"].includes(call) && typeof body.idToken !== "string") return problem(res, 400, "INVALID_ID_TOKEN");
    if (body.idToken !== undefined && audienceOf(body.idToken) !== project) return problem(res, 400, "INVALID_ID_TOKEN");
    try {
      const locale = req.get("x-firebase-locale");
      const answer = await fetchImpl(`${url}?key=${encodeURIComponent(key)}`, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "Content-Type": form ? "application/x-www-form-urlencoded" : "application/json",
          ...(locale && /^[A-Za-z-]{2,20}$/.test(locale) ? { "X-Firebase-Locale": locale } : {}) },
        body: form ? new URLSearchParams({ grant_type: "refresh_token", refresh_token: body.refresh_token }).toString() : JSON.stringify(body)
      });
      const data = await answer.json();
      // Another project's key would make this a relay for someone else's app.
      const token = data?.idToken ?? data?.id_token;
      if (token !== undefined && audienceOf(token) !== project) return problem(res, 400, "INVALID_REQUEST");
      return res.status(answer.status).json(data);
    } catch {
      return problem(res, 503, "NETWORK_REQUEST_FAILED");
    }
  });
  // A body that cannot be read: the same shape, and nothing of it in a log.
  router.use((error, _req, res, _next) => problem(res, error?.status === 413 ? 413 : 400, "INVALID_REQUEST"));
  return router;
}
