import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
const read = file => fs.readFileSync(new URL(`../src/components/garden/${file}`, import.meta.url), 'utf8');

// Skia keeps each mask blur it draws, and on the phones each costs the graphics driver memory nobody counts. A blur that
// moves every frame filled the phone until the app was closed (SoftSprite.tsx). These are the files whose art moves.
test('blurs that move are painted once on the phones', () => {
  const critters = read('critters/GardenCritters.tsx');
  for (const m of critters.matchAll(/<BlurMask/g)) {
    const before = critters.slice(0, m.index);
    assert.ok(before.lastIndexOf('<SoftSprite') > before.lastIndexOf('</SoftSprite>'), 'the walkers’ shadow is inside SoftSprite');
  }
  const petals = read('water/FloatingPetalLayer.tsx');
  const sheet = petals.slice(petals.indexOf('function SheetGlint'), petals.indexOf('function Petals('));
  assert.ok(sheet.includes('<Atlas') && !/BlurMask|<Petal |<PetalGlint|<PetalArt/.test(sheet), 'nothing on the sheet is blurred again');
  assert.match(petals, /useSheetDetail\(zoom, fit\)/); assert.match(read('rendering/sheetDetail.ts'), /close \? closest : finest/, 'zoomed in, the petals still come from a sheet');
  const flies = read('fireflies/FireflyLayer.tsx'), lights = flies.slice(flies.indexOf('function Lights('), flies.indexOf('function Fireflies('));
  assert.ok(lights.includes('<Atlas') && !/<Circle|RadialGradient|FireflyLight/.test(lights), 'all fireflies are placed from one sheet');
});

// A <Blur> is worked out again in every frame, on drawing surfaces of its own. The swing's lantern light and two shadows
// needed 28 of them, half the graphics time of a Garden at night.
test('the lantern light and the still shadows are painted once everywhere', () => {
  for (const [file, blurs] of [['SwingEntity.tsx', 1], ['LandmarkLayer.tsx', 4], ['StaticLandmarkEntities.tsx', 2]]) {
    const code = read(file), found = [...code.matchAll(/<Blur /g)];
    assert.equal(found.length, blurs, file);
    for (const m of found) {
      const before = code.slice(0, m.index);
      assert.ok(before.lastIndexOf('<SoftSprite everywhere') > before.lastIndexOf('</SoftSprite>'), `${file}: a blur is outside SoftSprite`);
    }
  }
  assert.equal(read('SwingEntity.tsx').match(/<Glow /g).length, 10);
  assert.ok(!/<Mask\b/.test(read('water/WaterTopAssembly.tsx')), 'the front bank fades in its own shader');
});
