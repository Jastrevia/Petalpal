// Ships a JavaScript-only fix to store builds over the air (EAS Update), without a new App Store review.
//
//   npm run hotfix -- "Fix the tarot share button"               people on the version in app.json
//   npm run hotfix -- --for 1.0.2 "Fix the tarot share button"   people still on 1.0.2 (release-config.cjs says which may)
//   npm run hotfix -- --test "Smoother drag"                      only the team's own test build (EAS profile ios-test)
//
// The update is bundled here, so it must carry the production settings, never this machine's .env files:
// it loads the EAS "production" environment and runs the same production-only check as a store build
// (release-config.cjs), so an update pointed at the TEST backend stops before anything is published.
// A fresh Metro cache keeps an older API origin from being inlined. Native changes (a new package with
// native code, app.json plugins, permissions) cannot ship this way: they need a new store build and a
// version bump (see docs/operations/INCIDENT_RUNBOOK.md).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { updateVersion } = createRequire(import.meta.url)('../release-config.cjs');
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const words = process.argv.slice(2);
const channel = words[0] === '--test' ? (words.shift(), 'ios-test') : 'production';
const target = words[0] === '--for' ? words.splice(0, 2)[1] : null;
if (target !== null) updateVersion(target); // stops here for a version that cannot take it
const message = words.join(' ').trim();
if (!message) {
  console.error('Say what the update fixes:  npm run hotfix -- "Fix the tarot share button"');
  process.exit(1);
}
// The update is bundled from this computer's node_modules: they must hold today's library patches, not an older set.
const patched = spawnSync('npm', ['run', 'postinstall'], { cwd: root, env: { ...process.env, CI: '1' }, stdio: 'ignore' });
if (patched.error || patched.status !== 0) {
  console.error('The library patches (mobile/patches) do not fit what is installed here. Run  npm ci  in mobile, then try again.');
  process.exit(1);
}
const cache = mkdtempSync(path.join(tmpdir(), 'petalpal-hotfix-'));
const env = { ...process.env, TMPDIR: cache, PETALPAL_UPDATE_MESSAGE: message };
delete env.PETALPAL_UPDATE_FOR;
if (target) env.PETALPAL_UPDATE_FOR = target;
// Local settings must not leak into a store update.
for (const key of Object.keys(env)) if (key.startsWith('EXPO_PUBLIC_')) delete env[key];
// `eas update` reads app.config.js before it has fetched the "production" environment, and the store check there then finds
// nothing and stops (2026-12-30: no hotfix could be sent). So the environment comes first, and the check is asked for inside it.
// The message travels as a variable: no quote or $ in it can become part of the command.
delete env.PETALPAL_STORE_BUILD;
const eas = 'npx -y eas-cli@27.9.0';
const update = `PETALPAL_STORE_BUILD=1 ${eas} update --channel ${channel} --environment production ${channel === 'production' ? '' : '--platform ios '}--message "$PETALPAL_UPDATE_MESSAGE" --non-interactive`;
try {
  const result = spawnSync('npx', ['-y', 'eas-cli@27.9.0', 'env:exec', 'production', update, '--non-interactive'], { cwd: root, env, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
  if (process.env.SENTRY_AUTH_TOKEN) {
    // Readable stack traces for this update in Sentry (needs SENTRY_ORG and SENTRY_PROJECT too).
    spawnSync('npx', ['sentry-expo-upload-sourcemaps', 'dist'], { cwd: root, env, stdio: 'inherit' });
  }
} finally {
  rmSync(cache, { recursive: true, force: true });
}
