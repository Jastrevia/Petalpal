import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

const ts = createRequire(import.meta.url)('typescript'), read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
function load(path) {
  const module = { exports: {} }, { outputText } = ts.transpileModule(read(path), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } });
  vm.runInThisContext(`(function(exports, require, module) {${outputText}\n})`)(module.exports, name => (name.endsWith('/teaRecipe') ? load('src/services/teaRecipe.ts') : {}), module);
  return module.exports;
}
const { TEA_INGREDIENTS, POT_HOLDS, SHELF_HOLDS, TEA_MENU, almost, drinkIn, isDark, teaColour, teaBody, drinkOf, isIced } = load('src/services/teaRecipe.ts');
const { TEA_RECIPES, recipeOf, cupName } = load('src/services/teaRecipes.ts');
const { teaLayout, vesselsOf, placeAt, pailMouth, PAIL, HANDS, POT, KETTLE, CUP, GLASS, LAMP, BOX, HER } = load('src/components/fairy/teaStage.ts');
const pots = Array.from({ length: 2 ** TEA_INGREDIENTS.length }, (_, bits) => TEA_INGREDIENTS.filter((_item, index) => bits >> index & 1)).filter(pot => pot.length && pot.length <= POT_HOLDS);

test('every mixture is a real drink with a menu’s name, or a dark brew; every recipe can be made', () => {
  assert.equal(TEA_RECIPES.length, 36); assert.equal(pots.length, 793);
  const drinks = [...read('src/services/eventReply.ts').match(/type TeaDrink = ([^;]+);/)[1].matchAll(/'([a-z-]+)'/g)].map(([, id]) => id);
  let real = 0;
  for (const pot of pots) {
    const found = recipeOf(pot), dark = isDark(pot), zh = cupName(pot, 'zh-Hans');
    if (pot.length === 1 && isIced(pot)) { assert.equal(found, null); assert.equal(dark, false); continue; } // ice alone cannot be poured
    assert.equal(dark, !drinkIn(pot), pot.join()); assert.equal(drinkOf(pot) === 'dark-brew', dark, pot.join()); assert.equal(zh === '黑暗料理', dark, pot.join());
    if (dark) assert.equal(found, null, pot.join());
    else {
      real += 1;
      assert.ok(zh.length <= 10, `${pot.join()}: ${zh}`);
      // A picture from the book only beside a cup of the same drink: honey and ice at most are more.
      if (found) assert.ok(pot.every(item => ['honey', 'ice'].includes(item) || found.needs.includes(item)) && found.needs.every(item => pot.includes(item)), pot.join());
    }
    const way = almost(pot);
    if (way) { assert.ok(dark && drinkIn(way.pot) && way.pot.length <= POT_HOLDS, pot.join()); assert.ok(way.add.length); }
    assert.ok(drinks.includes(drinkOf(pot)), pot.join());
    assert.ok(teaColour(pot).every(part => part >= 0 && part <= 1)); assert.ok(teaBody(pot) >= .8 && teaBody(pot) <= .95);
    for (const locale of ['en', 'zh-Hans']) assert.ok(cupName(pot, locale).length > 1);
  }
  assert.ok(real > 120 && real < 260, `${real} real drinks`);
  for (const recipe of TEA_RECIPES) {
    assert.equal(recipeOf(recipe.needs), recipe, recipe.id); assert.ok(recipe.needs.length <= POT_HOLDS);
    assert.equal(cupName(recipe.needs, 'zh-Hans'), recipe.name['zh-Hans']);
  }
  for (const of of [recipe => recipe.id, recipe => recipe.name.en, recipe => recipe.name['zh-Hans'], recipe => [...recipe.needs].sort().join()]) assert.equal(new Set(TEA_RECIPES.map(of)).size, 36);
});

test('what nobody drinks together is no drink', () => {
  for (const pot of ['leaves strawberry blueberry', 'leaves strawberry blueberry orange', 'milk lemon', 'milk orange', 'coffee strawberry', 'coffee blueberry milk', 'matcha orange', 'coffee matcha leaves milk', 'flowers coffee lemon', 'coffee matcha lemon orange', 'matcha blueberry ice', 'milk mint'])
    { const things = pot.split(' '); assert.ok(isDark(things), pot); assert.equal(cupName(things, 'en'), 'Mystery brew'); }
  assert.equal(new Set(TEA_MENU.map(({ made }) => [...made].sort().join())).size, TEA_MENU.length);
  for (const locale of ['en', 'zh-Hans']) assert.equal(new Set(TEA_MENU.map(({ name }) => name[locale])).size, TEA_MENU.length);
  // She says what is missing before anyone pours: coffee and black tea want milk.
  assert.deepEqual(almost(['coffee', 'leaves']).add, ['milk']); assert.equal(cupName(almost(['coffee', 'leaves']).pot, 'zh-Hans'), '鸳鸯奶茶');
  assert.equal(almost(['coffee', 'leaves', 'ice', 'honey']), null); // no room left for it
  assert.equal(almost(['milk', 'lemon']), null); assert.equal(almost(['leaves']), null); assert.equal(almost(['ice']), null);
  assert.equal(cupName(['strawberry', 'lemon', 'ice'], 'zh-Hans'), '冰草莓柠檬水'); assert.equal(recipeOf(['strawberry', 'lemon', 'ice']), null);
  assert.equal(cupName(['milk'], 'zh-Hans'), '月光热牛奶'); assert.equal(cupName(['milk', 'ice'], 'zh-Hans'), '冰牛奶'); assert.equal(cupName(['honey', 'ice'], 'en'), 'Iced honey water');
});

test('a finger on the pot takes what lies there, and nothing where nothing lies', () => {
  const left = POT.x - POT.w / 2 + 152, floor = POT.y - POT.h / 2 + 212;
  assert.equal(placeAt(left - 29, floor, [true, true, true, true]), 0); assert.equal(placeAt(left + 29, floor, [true, true, true, true]), 1); assert.equal(placeAt(left + 12, floor - 14, [true, true, true, true]), 3);
  assert.equal(placeAt(left - 29, floor, [false, true]), 1); assert.equal(placeAt(left, floor, []), -1); assert.equal(placeAt(left, floor, [false]), -1);
  assert.equal(placeAt(KETTLE.x, KETTLE.y, [true]), -1); assert.equal(placeAt(POT.x, POT.y - 120, [true]), -1);
});

test('a cup with something more in it says so', () => {
  assert.equal(cupName(['coffee', 'milk', 'mint'], 'zh-Hans'), '薄荷拿铁'); assert.equal(cupName(['coffee', 'milk', 'mint'], 'en'), 'Mint latte');
  assert.equal(recipeOf(['coffee', 'milk', 'mint']), null); assert.equal(recipeOf(['coffee', 'milk', 'honey', 'ice']).id, 'honey-latte'); assert.equal(cupName(['ice', 'leaves', 'honey', 'lemon'], 'zh-Hans'), '冰蜂蜜柠檬红茶');
});

test('the cabinet fits every screen and hides neither the Fairy, the pot nor her words', () => {
  const vessels = vesselsOf({ x: 0, y: 0, w: 800, h: 630 });
  assert.equal(vessels.length, TEA_INGREDIENTS.length); assert.equal(TEA_INGREDIENTS.length, SHELF_HOLDS * 3);
  const stage = read('src/components/fairy/teaStage.ts').match(/const VESSEL = \{([^}]+)\}/)[1];
  assert.deepEqual([...stage.matchAll(/(\w+): \[/g)].map(([, name]) => name), [...TEA_INGREDIENTS], 'each vessel stands where its ingredient is taken from');
  for (const item of TEA_INGREDIENTS) assert.ok(HANDS[item], item);
  for (const [w, h, left = 0, top = 0] of [[320, 568, 0, 20], [375, 667, 0, 20], [360, 640, 0, 24], [360, 740, 0, 30], [390, 844, 0, 47], [412, 915, 0, 30], [430, 932, 0, 59], [600, 960, 0, 24], [768, 1024, 0, 24], [1024, 1366, 0, 24],
    [568, 320], [667, 375], [727, 466], [740, 360], [844, 390, 47], [932, 430, 59], [960, 600], [1024, 768, 0, 24], [1180, 820, 0, 24], [1280, 720], [1440, 900], [1920, 1080]]) {
    const size = `${w}x${h}`, { view, words, cabinet, pail } = teaLayout(w, h, { left, top, right: left }), { scale } = view, x = at => (at - view.x) * scale, y = at => (at - view.y) * scale;
    const spots = vesselsOf(cabinet).map(({ press }) => ({ left: x(press.x - press.w / 2), right: x(press.x + press.w / 2), top: y(press.y - press.h / 2), bottom: y(press.y + press.h / 2) }));
    for (const spot of spots) {
      assert.ok(spot.left >= 0 && spot.right <= w && spot.top >= top && spot.bottom <= h, `${size}: a vessel is off the screen ${JSON.stringify(spot)}`);
      assert.ok(spot.right - spot.left >= 36 && spot.bottom - spot.top >= 33, `${size}: too small to take ${JSON.stringify(spot)}`);
      assert.ok(spot.right <= x(785) || spot.bottom <= y(318), `${size}: over the Fairy's face`);
      assert.ok(spot.bottom <= y(POT.y - POT.h / 2) || spot.right <= x(POT.x - POT.w / 2), `${size}: over the pot`);
      assert.ok(spot.right <= words.left || spot.left >= words.left + words.width || spot.top >= words.top + 60, `${size}: under her words`);
    }
    if (w > h) assert.ok(words.width <= 190 || words.left + words.width <= x(785), `${size}: her words over her face`);
    assert.ok(words.width >= 180 && words.left >= 0 && words.left + words.width <= w - left - 60, `${size}: her words ${JSON.stringify(words)}`);
    for (const piece of [POT, KETTLE, CUP, GLASS, LAMP]) assert.ok(x(piece.x - piece.w / 2) >= 0 && x(piece.x + piece.w / 2) <= w && y(piece.y + piece.h / 2) <= h, `${size}: something on the table is cut off`);
    // The pail on the ground: all of it in view, large enough to hit, under neither the table's things, the cabinet nor her words.
    const bin = { left: x(pail.x - PAIL.w / 2), right: x(pail.x + PAIL.w / 2), top: y(pail.y - PAIL.h / 2), bottom: y(pail.y + PAIL.h / 2) };
    assert.ok(bin.left >= left && bin.right <= w && bin.bottom <= h && bin.top > words.top + 60, `${size}: the pail ${JSON.stringify(bin)}`);
    for (const spot of spots) assert.ok(spot.right <= bin.left || spot.left >= bin.right || spot.bottom <= bin.top, `${size}: a vessel over the pail`);
    for (const piece of [POT, CUP, GLASS, LAMP]) assert.ok(x(piece.x - piece.w / 2) >= bin.right || y(piece.y + piece.h / 2) <= bin.top, `${size}: something stands before the pail`);
    assert.ok(pailMouth(pail).y < pail.y && pailMouth(pail).y > pail.y - PAIL.h / 2);
    assert.ok(x(BOX.open.x + BOX.open.w) <= w && y(HER.rest.y + 40) >= 0, size);
  }
});

test('every picture and the tune are there, and nothing painted lies unused', () => {
  const code = ['TeaCanvas.tsx', 'TeaRecipeBook.tsx', 'useMusicBox.ts'].map(name => read(`src/components/fairy/${name}`)).join('\n');
  const used = [...code.matchAll(/@\/assets\/activities\/tea\/([\w.-]+)/g)].map(([, name]) => name);
  assert.ok(used.length > 45); for (const name of used) assert.ok(existsSync(new URL(`../assets/activities/tea/${name}`, import.meta.url)), name);
});

test('no thanks to press, no closing by itself, and the music box never talks over the owner’s music', () => {
  const tea = read('src/components/fairy/TeaTogether.tsx'), box = read('src/components/fairy/useMusicBox.ts');
  assert.equal(tea.split('onPress={onClose}').length - 1, 1); assert.doesNotMatch(tea, /[^=]onClose\(\)/); // only the cross closes it
  assert.match(box, /interruptionMode: 'mixWithOthers'/); assert.match(box, /playsInSilentMode: false/); assert.match(box, /\.remove\(\)/);
});

test('at night no light is worked out for pixels it does not reach', () => {
  const { NIGHT_GLOW, LAKE_ENDS, FIREFLIES, FIREFLY_REACH } = load('src/components/fairy/teaNight.ts'), canvas = read('src/components/fairy/TeaCanvas.tsx');
  assert.doesNotMatch(NIGHT_GLOW, /\bfor\b/); // eleven fireflies for every pixel of the screen took half of each frame
  assert.match(canvas, /LAKE_ENDS - box\.y/); assert.ok(LAKE_ENDS >= 640);
  assert.ok(.42 * Math.exp(-FIREFLY_REACH / 20) * 255 < .5, 'the edge of its square cannot be seen');
  assert.equal(FIREFLIES.length, 11); for (const fly of FIREFLIES) assert.ok(fly.x >= 40 && fly.x <= 1060 && fly.y >= 150 && fly.y <= 1240);
});

test('a closed table gives its pictures back, and nothing of the covered Garden keeps breathing', () => {
  const canvas = read('src/components/fairy/TeaCanvas.tsx'), close = read('src/components/fairy/useTeaCanvasClose.ts');
  assert.equal(canvas.split('<Canvas').length - 1, 1); assert.match(canvas, /useTeaCanvasClose\(\);\s+return <Canvas ref=\{canvas\}/);
  assert.match(close, /ownGardenCanvas\(id\)/); assert.match(close, /return \(\) => closeGardenCanvas\(id\)/);
  // Emptying Skia's cache on an iPad threw out the covered Garden's textures as well: 0.7 seconds of stillness.
  assert.match(close, /Platform\.OS !== 'android'\) return;\s+return \(\) => closeGardenCanvas/);
  assert.match(read('src/components/fairy/useTeaCanvasClose.web.ts'), /ownGardenWebView\([^;]+;[\s\S]*setTimeout\(release, 0\)/);
  assert.match(read('src/components/garden/SwingEntity.tsx'), /if \(animationEnabled && lanternLightingEnabled && !reducedMotion\)/);
});
