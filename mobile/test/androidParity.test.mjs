import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

// Android ships the same app as the released iOS one: same splash, same store rules.
const require = createRequire(import.meta.url);
const appJson = require('../app.json');
const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('native splash and the JS splash overlay show the same PetalPal picture, colour and size', () => {
  const [, splash] = appJson.expo.plugins.find(p => Array.isArray(p) && p[0] === 'expo-splash-screen');
  const overlay = read('../src/components/animated-icon.tsx');
  assert.equal(splash.image, './assets/images/splash-icon.png');
  assert.match(overlay, new RegExp(`SPLASH_BACKGROUND = '${splash.backgroundColor}'`));
  assert.match(overlay, new RegExp(`SPLASH_IMAGE_WIDTH = ${splash.imageWidth};`));
  assert.match(overlay, /const image = <Image style=\{styles\.splashImage\} source=\{require\('@\/assets\/images\/splash-icon\.png'\)\} \/>/);
  assert.doesNotMatch(overlay, /#208AEF/i, 'Expo template blue is gone');
});

test('no Expo template icon is left in the Android adaptive icon', () => {
  const icon = appJson.expo.android.adaptiveIcon;
  assert.equal(icon.monochromeImage, undefined);
  for (const file of [icon.foregroundImage, icon.backgroundImage]) assert.ok(fs.existsSync(new URL(`../${file}`, import.meta.url)), file);
});

test('Redeem a code is web only: never on iOS (App Review 3.1.1) or Android (Play Payments policy)', () => {
  const overlay = read('../src/components/features/FeatureOverlay.tsx');
  assert.match(overlay, /\{Platform\.OS === 'web' \? <RedeemCodeChip \/> : null\}/);
  assert.equal(overlay.match(/<RedeemCodeChip \/>/g).length, 1);
});

test('Android release manifest keeps backups off and template permissions blocked', () => {
  const android = appJson.expo.android;
  assert.equal(android.allowBackup, false);
  // Garden weather (expo-location) asks for approximate location only: precise location stays blocked.
  assert.deepEqual(android.blockedPermissions, ['android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.WRITE_EXTERNAL_STORAGE',
    'android.permission.ACCESS_FINE_LOCATION']);
});

test('the Android test APK is the store app: production settings and checks, installable without a store', () => {
  const { build } = JSON.parse(fs.readFileSync(new URL('../eas.json', import.meta.url), 'utf8'));
  const apk = build['android-test'];
  assert.equal(apk.android.buildType, 'apk');
  assert.equal(apk.distribution, 'internal');
  assert.equal(apk.environment, build.production.environment);
  // Its own update channel, so a hotfix for released apps never reaches it by accident, or the other way round.
  assert.notEqual(apk.channel, build.production.channel);
  assert.match(fs.readFileSync(new URL('../app.config.js', import.meta.url), 'utf8'), /EAS_BUILD_PROFILE==='android-test'\|\|[^\n]*validateStoreEnvironment/);
});
