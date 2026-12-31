import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { loadPlantingModules } from './loadPlantingModules.mjs';

// Android ships the same app as the released iOS one: same splash, same store rules.
const require = createRequire(import.meta.url);
const appJson = require('../app.json');
const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('native splash and the storybook that takes over from it show the same PetalPal picture, colour and size', () => {
  const [, splash] = appJson.expo.plugins.find(p => Array.isArray(p) && p[0] === 'expo-splash-screen');
  const overlay = read('../src/components/opening/StorybookOpening.tsx');
  assert.equal(splash.image, './assets/images/splash-icon.png');
  assert.match(overlay, new RegExp(`SPLASH_BACKGROUND = '${splash.backgroundColor}'`));
  assert.match(overlay, new RegExp(`SPLASH_IMAGE_WIDTH = ${splash.imageWidth};`));
  assert.match(overlay, /source=\{require\('@\/assets\/images\/splash-icon\.png'\)\}/);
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

test('Android: a Garden that closes lets go of its picture and empties Skia\'s cache, on the thread that paints', () => {
  const dir = new URL('../patches/', import.meta.url), name = fs.readdirSync(dir).find(file => file.startsWith('@shopify+react-native-skia+'));
  const patch = fs.readFileSync(new URL(name, dir), 'utf8');
  const part = file => { const at = patch.indexOf(`diff --git a/node_modules/@shopify/react-native-skia/${file} `); assert.ok(at >= 0, file); return patch.slice(at, (patch.indexOf('\ndiff --git', at) + 1) || undefined); };
  // The container's own last frame and drawing list, emptied on the thread that paints (gardenImageRelease.ts calls it).
  assert.match(part('src/sksg/Container.native.ts'), /Draw first frame[\s\S]{0,220}\+ +sharedRecorder\.applyUpdates\(sharedValues\);\n +nativeDrawOnscreen/, 'the first frame shows the values of now, not those it was recorded with');
  assert.match(part('src/sksg/Container.native.ts'), /this\.letGo = \(\) => \{\n\+ +Rea\.runOnUI\(\(\) => \{\n\+ +"worklet";\n\+ +sharedRecorder\.reset\(\);\n\+ +sharedRecorder\.play\(picture\);/);
  // JavaScript sends an empty picture; that only marks the view.
  assert.match(part('cpp/rnskia/RNSkPictureView.h'), /^\+ +_closing = true;\n\+#if defined\(__ANDROID__\) \|\| defined\(__APPLE__\)\n\+ +continue;/m);
  const view = part('android/cpp/rnskia-android/RNSkAndroidView.h');
  assert.match(view, /^\+ +if \(!T::_closing\.exchange\(false\)\) \{\n\+ +return;/m, 'other canvases never empty the cache of an open Garden');
  assert.match(view, /letGoPicture\(\)/); assert.match(view, /purgeCache\(\)/);
  assert.match(part('android/cpp/jni/include/JniSkiaBaseView.h'), /^\+ +_skiaAndroidView->letGoIfClosing\(\);/m);
  assert.match(part('android/cpp/rnskia-android/RNSkOpenGLCanvasProvider.cpp'), /^\+ +directContext->purgeUnlockedResources\(GrPurgeResourceOptions::kAllResources\);/m);
  // iPhone and iPad: the same when a Garden closes, and also when iOS says it is short of memory.
  const apple = part('apple/RNSkAppleView.h'), metal = part('apple/RNSkMetalCanvasProvider.mm'), host = part('apple/SkiaUIView.mm');
  assert.match(apple, /^\+ +if \(!T::_closing\.exchange\(false\)\) \{\n\+ +return;/m, 'other canvases never empty the cache of an open Garden');
  assert.match(apple, /letGoPicture\(\);\n\+ +purgeCache\(\);/);
  assert.match(metal, /isMainThread[\s\S]*UIApplicationStateBackground[\s\S]*^\+ +directContext->purgeUnlockedResources\(GrPurgeResourceOptions::kAllResources\);/m, 'only on the thread that paints, never in the background');
  assert.match(host, /^\+ +_impl->letGoIfClosing\(\);\n +_impl = nullptr;/m);
  assert.match(host, /^\+- \(void\)didReceiveMemoryWarning \{\n\+ +if \(_impl != nullptr\) \{\n\+ +_impl->purgeCache\(\);/m);
  assert.equal(host.match(/^\+ +(?:selector:@selector\(didReceiveMemoryWarning\)|removeObserver:self)/gm).length, 2, 'listens, and stops listening');
});

test('what keeps the Garden\'s memory level runs on every phone, not only on Android', () => {
  const read = file => fs.readFileSync(new URL(`../src/components/${file}`, import.meta.url), 'utf8');
  assert.match(read('garden/rendering/SoftSprite.tsx'), /const once = everywhere \|\| Platform\.OS !== 'web';/);
  assert.match(read('garden/GardenStaticRun.tsx'), /const images = Platform\.OS !== 'web' \? gardenImagesIn/);
  const canvas = read('garden/GardenCanvas.tsx');
  assert.match(canvas, /\n    configureGardenRootRelease\(canvasRoot\(\), collectGardenMemory\);\n    ownGardenCanvas\(id\);/);
  assert.match(canvas, /if \(id === undefined\) return;\n    return \(\) => closeGardenCanvas\(id\);/);
  assert.doesNotMatch(read('garden/gardenNativeFrames.ts').slice(read('garden/gardenNativeFrames.ts').indexOf('export function keepGardenMemoryLevel')), /Platform/);
});

test('a phone held sideways hides its status bar on Android, as iOS does by itself', () => {
  const at = (width, height, OS = 'android') => {
    const calls = [];
    const { default: Bar } = loadPlantingModules({}, { useEffect: run => { run(); } }, {}, false, {
      'react-native': { Platform: { OS }, StatusBar: { setHidden: hidden => calls.push(hidden) }, useWindowDimensions: () => ({ width, height }) } })('../../SidewaysStatusBar');
    Bar();
    return calls;
  };
  assert.deepEqual([at(800, 360), at(360, 800), at(1280, 800), at(800, 360, 'ios')], [[true], [false], [false], []]);
});

test('the panels keep their upright width on a phone held sideways, and their full width on a tablet', () => {
  const at = (width, height, most) => loadPlantingModules({}, {}, {}, false,
    { 'react-native': { useWindowDimensions: () => ({ width, height }) } })('../../../hooks/uprightWidth').useUprightWidth(most, 12);
  assert.deepEqual([at(360, 800, 680), at(800, 360, 680), at(852, 393, 440), at(1180, 820, 680), at(820, 1180, 440)], [336, 336, 369, 680, 440]);
  for (const file of ['features/FeatureOverlay', 'collection/CollectionPanel', 'moments/FairyMomentsPanel', 'fairy/FairyEntryCard', 'bond/OurBondPanel']) {
    assert.match(read(`../src/components/${file}.tsx`), /useUprightWidth\(/, file);
  }
});

test("Android shows the Garden's frames directly: through a TextureView, Skia throws away the ones not shown yet", () => {
  assert.match(read('../src/components/garden/GardenCanvas.tsx'), /<Canvas [^>]*opaque=\{Platform\.OS === 'android'\}/);
});

test('a journal just saved offers its photo at once, and saving puts the keyboard away while the fields still hold it', () => {
  const page = read('../src/components/bookhouse/book3d/WritingPage.tsx');
  assert.match(page, /<JournalCover [^>]*readOnly=\{writable && !editing && state !== 'saved'\}/);
  assert.match(page, /Keyboard\.dismiss\(\);\n\s+saving\.current = true; setState\('saving'\)/, 'Android keeps the keyboard up once a focused field is locked');
});

test('the iPhone and iPad test build is the store app: production variables, the store checks, its own update channel', () => {
  const { build } = JSON.parse(fs.readFileSync(new URL('../eas.json', import.meta.url), 'utf8'));
  const ios = build['ios-test'];
  assert.equal(ios.distribution, 'internal');
  assert.equal(ios.environment, 'production');
  assert.deepEqual(ios.ios, build.production.ios, 'made on the same Xcode as the store app');
  assert.equal(ios.channel, 'ios-test');
  assert.match(fs.readFileSync(new URL('../app.config.js', import.meta.url), 'utf8'), /EAS_BUILD_PROFILE==='ios-test'\|\|[^\n]*validateStoreEnvironment/);
});
