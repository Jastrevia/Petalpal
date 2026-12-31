// Ships a JavaScript-only fix to store builds over the air (EAS Update), without a new App Store review.
//
//   npm run hotfix -- "Fix the tarot share button"               people on the version in app.json
//   npm run hotfix -- --for 1.0.2 "Fix the tarot share button"   people still on 1.0.2 (release-config.cjs says which may)
//   npm run hotfix -- --test "Smoother drag"                      only the team's own test build (EAS profile ios-test)
//   npm run hotfix -- --check [--test | --for 1.0.2]               makes the update and checks its files, publishes nothing
//
// The update is bundled here, so it must carry the production settings, never this machine's .env files:
// it loads the EAS "production" environment and runs the same production-only check as a store build
// (release-config.cjs), so an update pointed at the TEST backend stops before anything is published.
// A fresh Metro cache keeps an older API origin from being inlined. Native changes (a new package with
// native code, app.json plugins, permissions) cannot ship this way: they need a new store build and a
// version bump (see docs/operations/INCIDENT_RUNBOOK.md).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkUpdate, filesToSend, MOST_FILES, patternsFor, readEmbedded } from './updateAssets.mjs';

const { updateVersion } = createRequire(import.meta.url)('../release-config.cjs');
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const words = process.argv.slice(2);
const check = words[0] === '--check' && !!words.shift();
const channel = words[0] === '--test' ? (words.shift(), 'ios-test') : 'production';
const target = words[0] === '--for' ? words.splice(0, 2)[1] : null;
if (target !== null) updateVersion(target); // stops here for a version that cannot take it
const message = check ? 'check' : words.join(' ').trim();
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
delete env.PETALPAL_UPDATE_FILES;
const test = channel !== 'production', platforms = test ? ['ios'] : ['ios', 'android'];
const inProduction = (command) => {
  const result = spawnSync('npx', ['-y', 'eas-cli@27.9.0', 'env:exec', 'production', `PETALPAL_STORE_BUILD=1 ${command}`, '--non-interactive'], { cwd: root, env, stdio: 'inherit' });
  // Thrown, not process.exit: the 500 MB made on the way are cleared below.
  if (result.status !== 0) throw new Error('The update was not published');
};
try {
  // What each installed app already carries is left out (updateAssets.mjs).
  const version = target ?? JSON.parse(readFileSync(path.join(root, 'app.json'), 'utf8')).expo.version;
  const embedded = platforms.map(platform => readEmbedded(root, `${version}-${platform}${test ? '-ios-test' : ''}`));
  const made = path.join(cache, 'made');
  const exported = (platform) => {
    rmSync(made, { recursive: true, force: true });
    inProduction(`node node_modules/expo/bin/cli export --dump-assetmap --output-dir "${made}" --platform ${platform}`);
  };
  const files = platforms.flatMap((platform, at) => {
    exported(platform);
    return filesToSend(Object.values(JSON.parse(readFileSync(path.join(made, 'assetmap.json'), 'utf8'))), embedded[at]);
  });
  rmSync(made, { recursive: true, force: true });
  if (files.length > MOST_FILES) throw new Error(`${files.length} new files: more than one update can carry. This needs a new store build`);
  console.log(`\n${new Set(files.map(asset => asset.files[0])).size} new or changed files go with this update; the app has the others.\n`);
  env.PETALPAL_UPDATE_FILES = path.join(cache, 'files.json');
  writeFileSync(env.PETALPAL_UPDATE_FILES, JSON.stringify(patternsFor(files, root)));
  if (check) {
    const report = platforms.map((platform, at) => { exported(platform); return `${platform}: ${checkUpdate(made, platform, embedded[at])} files in the update, and every other one is in the app.`; });
    console.log(`\n${report.join('\n')}`);
  } else inProduction(`npx -y eas-cli@27.9.0 update --channel ${channel} --environment production ${test ? '--platform ios ' : ''}--message "$PETALPAL_UPDATE_MESSAGE" --non-interactive`);
  if (!check && process.env.SENTRY_AUTH_TOKEN) {
    // Readable stack traces for this update in Sentry (needs SENTRY_ORG and SENTRY_PROJECT too).
    spawnSync('npx', ['sentry-expo-upload-sourcemaps', 'dist'], { cwd: root, env, stdio: 'inherit' });
  }
} catch (error) {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
} finally {
  rmSync(cache, { recursive: true, force: true });
}
