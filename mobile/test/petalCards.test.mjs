import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { DRAWABLE_PETAL_CARDS, PETAL_CARDS } from '../../lib/petal-cards.js';

const ts = createRequire(import.meta.url)('typescript');
// Transpile one TS module and run it with injected imports.
function load(relative, imports) {
  const exports = {};
  const source = fs.readFileSync(new URL(`../src/${relative}`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  vm.runInNewContext(outputText, { exports, require: imports });
  return exports;
}

// Every card the server deals has bundled art, and nothing else is bundled. The 9 heavy cards come
// all together or not at all; the server deals them only with PETAL_HEAVY_CARDS=on, set once they ship.
const HEAVY = PETAL_CARDS.filter(card => card.heavy).map(card => card.id);
const required = [];
const art = load('components/petalCards/petalCardArt.ts', path => { required.push(path); return path; });
const bundled = Object.keys(art.PETAL_CARD_ART);
const heavyBundled = HEAVY.filter(id => bundled.includes(id)).length;
assert.ok(heavyBundled === 0 || heavyBundled === HEAVY.length, 'all 9 heavy paintings or none');
assert.deepEqual(bundled.sort(), (heavyBundled ? PETAL_CARDS : DRAWABLE_PETAL_CARDS).map(card => card.id).sort());
assert.equal(art.petalCardArt('major-17'), '@/assets/petal-cards/major-17.webp');
assert.equal(art.petalCardArt(null), undefined);
for (const path of required) assert.ok(fs.existsSync(new URL(`../assets/${path.replace('@/assets/', '')}`, import.meta.url)), path);
const files = fs.readdirSync(new URL('../assets/petal-cards/', import.meta.url));
assert.deepEqual(files.sort(), bundled.map(id => `${id}.webp`).sort());
// Under a deeper reading: which saved days it drew on (never their text), and a VIP's weekly count.
const notes = load('components/petalCards/readingNotes.ts', () => ({}));
const memory = eventDate => ({ kind: 'MEMORY', eventDate });
assert.equal(notes.readingSourcesLine([], 'en'), null);
assert.equal(notes.readingSourcesLine(undefined, 'zh-Hans'), null);
assert.equal(notes.readingSourcesLine([memory('2026-10-28')], 'en'), 'Drew on your note from 28 Oct.');
assert.equal(notes.readingSourcesLine([memory('2026-10-28'), memory('2026-11-02')], 'en'), 'Drew on your notes from 28 Oct and 2 Nov.');
assert.equal(notes.readingSourcesLine([memory('2026-10-28'), memory('2026-10-28')], 'en'), 'Drew on your note from 28 Oct.', 'same day once');
assert.equal(notes.readingSourcesLine([memory('2026-10-28'), memory('2026-11-02')], 'zh-Hans'), '参考了你10月28日和11月2日的记录。');
assert.equal(notes.readingSourcesLine([memory(null)], 'en'), 'Drew on one of your saved moments.');
assert.equal(notes.readingSourcesLine([memory('not a date')], 'zh-Hans'), '参考了你记下的一个时刻。');
assert.equal(notes.readingSourcesLine([{ kind: 'OTHER', eventDate: '2026-10-28' }], 'en'), null);
assert.equal(notes.weeklyLeftLine(2, 'en'), '2 readings left this week.');
assert.equal(notes.weeklyLeftLine(1, 'en'), '1 reading left this week.');
assert.equal(notes.weeklyLeftLine(0, 'zh-Hans'), '这是本周最后一次解读。');
assert.match(notes.weeklyLockedLine('en'), /Monday/);
assert.match(notes.writeEventHint('zh-Hans').text, /最近 7 天/);
assert.equal(notes.writeEventHint('zh-Hans').button, '去写 Event');
assert.equal(notes.writeEventHint('en').button, 'Write an Event');
// The ring shows the hint only when the server sends it, and its button opens Events.
const ring = fs.readFileSync(new URL('../src/components/petalCards/PetalRing.tsx', import.meta.url), 'utf8');
assert.match(ring, /today\?\.writeEventHint \? <View testID="petal-write-event"/);
assert.match(ring, /openGardenPanel\('events'\)/);
console.log('petalCards tests passed');
