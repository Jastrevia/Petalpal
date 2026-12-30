import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const synthetic = process.argv.includes('--synthetic');
const integration = process.argv.includes('--integration');
const productionApiOrigin = 'https://petalpal-v2.onrender.com';
const productionFirebaseProject = 'petalpal-b212c';
const productionAuthDomain = 'petalpal-b212c.firebaseapp.com';
const productionFirebaseAppId = '1:879846854472:web:02b860eacfaf5bb7616d7d'; // public default in mobile/src/services/firebase.ts
if (synthetic && integration) throw new Error('Choose one build target: --synthetic or --integration');
// A production export must retain the existing users' Firebase project/Web App.
// Shape checks cannot prove the public key's provider binding; that remains a
// human-only check. Never silently package TEST settings as a production artifact.
if (!synthetic && !integration) {
  for (const [name, valid] of [
    ['EXPO_PUBLIC_FIREBASE_API_KEY', /^AIza[0-9A-Za-z_-]{35}$/.test(String(process.env.EXPO_PUBLIC_FIREBASE_API_KEY || ''))],
    ['EXPO_PUBLIC_FIREBASE_PROJECT_ID', process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID === productionFirebaseProject],
    ['EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN', process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN === productionAuthDomain],
    ['EXPO_PUBLIC_FIREBASE_APP_ID', process.env.EXPO_PUBLIC_FIREBASE_APP_ID === productionFirebaseAppId],
    ['CLOUDFLARE_API_ORIGIN', !process.env.CLOUDFLARE_API_ORIGIN || process.env.CLOUDFLARE_API_ORIGIN === productionApiOrigin],
  ]) if (!valid) throw new Error(`Production build requires the approved production ${name}`);
}
// Integration build: explicit test backend + test Firebase Web App, never production.
const apiOrigin = integration ? (process.env.CLOUDFLARE_API_ORIGIN || '') : productionApiOrigin;
if (integration) {
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(apiOrigin) || apiOrigin.toLowerCase() === productionApiOrigin) {
    throw new Error('Integration build requires CLOUDFLARE_API_ORIGIN: an exact non-production HTTPS origin');
  }
  if (process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID === productionFirebaseProject ||
      String(process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN).toLowerCase() === productionAuthDomain ||
      process.env.EXPO_PUBLIC_FIREBASE_APP_ID === productionFirebaseAppId) {
    throw new Error('Integration build must use the isolated test Firebase project, not production');
  }
  // Reject placeholders (e.g. the literal key names) and malformed values; names only in errors.
  const value = name => String(process.env[name] || '');
  const project = value('EXPO_PUBLIC_FIREBASE_PROJECT_ID');
  for (const [name, valid] of [
    ['EXPO_PUBLIC_FIREBASE_API_KEY', /^AIza[0-9A-Za-z_-]{35}$/.test(value('EXPO_PUBLIC_FIREBASE_API_KEY'))],
    ['EXPO_PUBLIC_FIREBASE_PROJECT_ID', /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)],
    ['EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN', value('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN') === `${project}.firebaseapp.com`],
    ['EXPO_PUBLIC_FIREBASE_APP_ID', /^1:\d+:web:[0-9a-f]+$/.test(value('EXPO_PUBLIC_FIREBASE_APP_ID'))],
  ]) if (!valid) throw new Error(`Integration build requires a valid ${name} from the TEST Firebase Web App config`);
}
const config = JSON.parse(readFileSync(new URL('../mobile/app.json', import.meta.url)));
if (config.expo.web.output !== 'single') throw new Error('Review hosting routing before changing Expo output mode');
const names = ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'APP_ID'].map(x => `EXPO_PUBLIC_FIREBASE_${x}`);
// Do not inherit unrelated provider credentials or native test flags into Expo.
const env = Object.fromEntries(['PATH', 'HOME', 'TMPDIR', 'SystemRoot'].filter(k => process.env[k]).map(k => [k, process.env[k]]));
// Published policies (mobile/public/legal, served by the Worker). Public pages: Cloudflare
// Access must bypass /legal/* so people who are not signed in, and store review, can read them.
const legal = 'https://app.jastrevia.com/legal';
Object.assign(env, {
  NODE_ENV: 'production', EXPO_NO_DOTENV: '1', EXPO_NO_TELEMETRY: '1', CI: '1',
  EXPO_PUBLIC_API_BASE_URL: apiOrigin,
  EXPO_PUBLIC_PRIVACY_POLICY_URL: `${legal}/privacy.html`,
  EXPO_PUBLIC_TERMS_URL: `${legal}/terms.html`,
  EXPO_PUBLIC_DELETION_URL: `${legal}/account-deletion.html`
});
const fixtures = ['synthetic-public-build-fixture', 'fixture.invalid', 'petalpal-synthetic', 'synthetic-public-app'];
for (const [index, name] of names.entries()) {
  if (!synthetic && !process.env[name]) throw new Error(`Missing required public frontend setting: ${name}`);
  env[name] = synthetic ? fixtures[index] : process.env[name];
}
console.log(`Exporting Expo Web (${synthetic ? 'synthetic validation only' : integration ? 'isolated integration configuration' : 'production configuration'}).`);
// Our changes to the drawing library (mobile/patches) are normally put in by npm's install scripts, which the build
// machine skips on purpose (npm ci --ignore-scripts). Without them the page still exports, but the Garden stutters and
// the tea scene stays empty (seen live 2026-12-29), so they go in here, and a build they do not fit stops.
const patched = spawnSync('npm', ['--prefix', 'mobile', 'run', 'postinstall'], {
  cwd: new URL('..', import.meta.url), env, stdio: 'ignore'
});
if (patched.error || patched.status !== 0) throw new Error('The library patches in mobile/patches do not apply; run npm ci in mobile');
// Expo/Metro output is deliberately suppressed: never echo public key values
// or arbitrary build-time configuration into CI logs. Exit status is sufficient.
const result = spawnSync('npm', ['--prefix', 'mobile', 'run', 'build:web', '--', '--max-workers', '2'], {
  cwd: new URL('..', import.meta.url), env, stdio: 'ignore'
});
if (result.error || result.status !== 0) throw new Error('Expo export failed; inspect with synthetic configuration only');
console.log('Expo Web export completed; no deployment performed.');
