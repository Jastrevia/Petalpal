import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { SECONDARY_FLOWER_MODIFIERS } from '../../lib/flower-variant-config.js';

const require = createRequire(import.meta.url), ts = require('typescript'), folder = new URL('../src/components/garden/planting/', import.meta.url);
const read = name => fs.readFileSync(new URL(name, folder), 'utf8');
const SHEET = JSON.parse(read('feelingSheet.json'));
const load = name => {
  const { outputText } = ts.transpileModule(read(`${name}.ts`), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } });
  const module = { exports: {} };
  new Function('exports', 'require', 'module', outputText)(module.exports, () => SHEET, module);
  return module.exports;
};
const { CELLS, FEELINGS, SLOT, feelingCost, feelingKind, feelingParts, feelingSlots, feelingsInView, flowerFeelings, pastFairy, placedNow, placeFeeling } = load('feelingMotion');
const all = [...FEELINGS], TALL = .9;
const at = (feeling, j, t, seed = 3) => { const out = {}; placeFeeling(feelingKind(feeling), j, seed, t, TALL, out); return out; };

test('every emotion the server can save has its own effect', () => {
  assert.deepEqual([...all].sort(), Object.keys(SECONDARY_FLOWER_MODIFIERS).sort());
  assert.deepEqual(all.map(feelingKind).sort((a, b) => a - b), all.map((_, i) => i));
  for (const feeling of all) {
    assert.ok(feelingParts(feeling).length > 0 && feelingParts(feeling).every(part => SHEET.cells[part.cell]), feeling);
  }
});

test('the painted sheet is as large as its cells say, and none of them overlap', () => {
  const file = fs.readFileSync(new URL('../assets/garden/flower-feelings/sheet.webp', import.meta.url)), [width, height] = SHEET.size;
  assert.equal(file.toString('ascii', 12, 16), 'VP8X');
  assert.deepEqual([file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1], [width * SHEET.scale, height * SHEET.scale]);
  const cells = Object.entries(SHEET.cells);
  for (const [name, [x, y, w, h]] of cells) {
    assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= height, name);
    for (const [other, [ox, oy, ow, oh]] of cells) if (other !== name) assert.ok(x + w <= ox || ox + ow <= x || y + h <= oy || oy + oh <= y, `${name} and ${other}`);
  }
});

test('every effect stays by its own flower, always shows something, and never jumps while it can be seen', () => {
  for (const feeling of all) {
    const parts = feelingParts(feeling);
    for (let t = 20; t < 60; t += .5) {
      let shown = 0;
      parts.forEach((part, j) => {
        const now = at(feeling, j, t), next = at(feeling, j, t + 1 / 60), where = `${feeling} ${part.cell} ${j} at ${t}`;
        for (const value of [now.x, now.y, now.width, now.angle, now.alpha]) assert.ok(Number.isFinite(value), where);
        assert.ok(now.alpha >= 0 && now.alpha <= 1 && now.width >= 0 && now.width < 1.9, where);
        shown = Math.max(shown, now.alpha);
        if (now.alpha < .05) return;
        assert.ok(Math.abs(now.x) < 1.25 && now.y > -TALL - .95 && now.y < .4, `${where}: ${now.x}, ${now.y}`);
        if (next.alpha >= .25 && now.alpha >= .25) assert.ok(Math.hypot(next.x - now.x, next.y - now.y) < .12, `${where} jumps`);
      });
      assert.ok(shown > .1 || feeling === 'surprise', `${feeling} at ${t} shows nothing`);
    }
  }
});

test('two flowers with the same feeling do not move as one, and the same flower always moves the same', () => {
  for (const feeling of all) {
    const line = seed => feelingParts(feeling).map((_, j) => { const p = at(feeling, j, 31, seed); return [p.x, p.y, p.alpha].map(v => v.toFixed(4)).join(); }).join(' ');
    assert.equal(line(3), line(3));
    assert.notEqual(line(3), line(48.4), feeling);
  }
});

test('with little to spare an effect is thinned, but one that would come apart is left whole', () => {
  assert.ok(feelingParts('sadness', .4).length < feelingParts('sadness').length);
  assert.ok(feelingParts('gratitude', .1).length >= 4);
  assert.equal(feelingParts('annoyance', .4).length, feelingParts('annoyance').length);
});

test('at most two known feelings; a visiting friend, who is sent none, sees the plain flower', () => {
  assert.deepEqual(flowerFeelings(['joy', 'joy', 'neutral', 'sadness', 'love']), ['joy', 'sadness']);
  for (const none of [undefined, [], ['neutral'], ['toString']]) assert.deepEqual(flowerFeelings(none), []);
});

test('the flowers nearest the middle of the view show their feelings, never more than there is room for', () => {
  const flowers = Array.from({ length: 60 }, (_, i) => ({ x: (i % 10) * 100, y: Math.floor(i / 10) * 100, width: 60, tall: TALL, seed: i, kinds: [i % 18, (i * 5 + 7) % 18] }));
  const view = { x: 450, y: 250, halfWidth: 380, halfHeight: 380 }, { chosen, share } = feelingsInView(flowers, view, 420);
  assert.ok(chosen.length > 5 && chosen.length < flowers.length && share < 1);
  const slots = feelingSlots(flowers, chosen, share);
  assert.ok(slots.length <= 420 * SLOT && slots.length % SLOT === 0);
  for (let at = 0; at < slots.length; at += SLOT) assert.ok(CELLS[slots[at]] && [0, 1, 2].includes(slots[at + 1]) && slots.slice(at, at + SLOT).every(Number.isFinite));
  for (const at of chosen) assert.ok(Math.abs(flowers[at].x - view.x) <= view.halfWidth);
  assert.ok(chosen.some(at => flowers[at].x === 400 && flowers[at].y === 300), 'the middle one is among them');
  // Alone in view it shows everything it is made of, as many as the draw was made for.
  const one = [flowers[3]], alone = feelingsInView(one, { x: 300, y: 0, halfWidth: 100, halfHeight: 100 }, 420);
  assert.equal(feelingSlots(one, alone.chosen, alone.share).length / SLOT, feelingCost(one));
  assert.equal(feelingCost(one), one[0].kinds.reduce((n, kind) => n + feelingParts(FEELINGS[kind]).length, 0));
  assert.deepEqual(feelingsInView(flowers, { x: 9000, y: 0, halfWidth: 100, halfHeight: 100 }, 420), { chosen: [], share: 1 });
});

test('at night nothing glows over the Fairy when she stands in front of a flower', () => {
  const fairy = { x: 500, y: 400 };
  for (const [x, y] of [[500, 400], [500, 338], [500, 285], [520, 330], [480, 380]]) assert.equal(pastFairy(x, y, 380, fairy), 0, `${x},${y}`);
  assert.equal(pastFairy(580, 338, 380, fairy), 1, 'beside her it shows');
  assert.equal(pastFairy(500, 338, 420, fairy), 1, 'a flower in front of her shows over her');
  assert.equal(pastFairy(500, 338, 380, { x: -9999, y: -9999 }), 1, 'she is elsewhere');
});

test('what drifts is placed every other frame, what flies every frame', () => {
  for (const [kind, feeling] of FEELINGS.entries()) for (const slot of [0, 1, 6, 7]) {
    const turns = [placedNow(kind, slot, 0), placedNow(kind, slot, 1)];
    assert.equal(turns.filter(Boolean).length, ['surprise', 'excitement', 'sadness', 'anger', 'curiosity', 'fear'].includes(feeling) ? 2 : 1, feeling);
  }
});
