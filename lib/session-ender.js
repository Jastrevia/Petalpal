// Ends every sign-in of an account made before now: their next request is refused. Firebase's own way by default; a
// deployment with sessions of its own (China mainland) names another at start (setSessionEnder).
import { revokeFirebaseSessions } from "./firebase-admin.js";

let configured = (uid, _before) => revokeFirebaseSessions(uid), ender = null;
/** `before`: when this device's new token was about to be made; a sign-in made after it stays. */
export const endSessions = (uid, before = new Date()) => (ender ?? configured)(uid, before);
export function setSessionEnder(fn) { configured = fn; }
export function setSessionEnderForTests(fn) { ender = fn || null; }
