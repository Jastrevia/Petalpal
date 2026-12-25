import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
const read = file => fs.readFileSync(new URL(`../src/components/garden/${file}`, import.meta.url), 'utf8');

// Skia keeps each mask blur it draws, and on Android each costs the graphics driver memory nobody counts. A blur that
// moves every frame filled the phone until the app was closed (SoftSprite.tsx). These are the files whose art moves.
test('blurs that move are painted once on Android', () => {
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
