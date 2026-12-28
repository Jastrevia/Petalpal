import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { loadPlantingModules } from './loadPlantingModules.mjs';
import { GOAT_FRAME, LAMBS, LAMB_GIFTS, LAMB_GOALS } from '../../lib/year-lambs.js';

const plain = value => JSON.parse(JSON.stringify(value));
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const load = loadPlantingModules({}, null, {});
const letters = load('../../mailbox/mailLetters');
const service = read('../src/services/yearLambs.ts'), art = read('../src/components/collection/lambArt.ts'), page = read('../src/components/collection/LambCollection.tsx');

test('the app knows the server\'s lambs, sources and frame, and every lamb has art and a name', () => {
  assert.deepEqual([...service.match(/LAMB_IDS[^=]*= \[([^\]]+)\]/)[1].matchAll(/'([a-z]+)'/g)].map(match => match[1]), [...LAMBS]);
  assert.match(service, new RegExp(`GOAT_FRAME = '${GOAT_FRAME}'`));
  for (const lamb of LAMBS) {
    assert.match(art, new RegExp(`${lamb}: require\\('@/assets/goat-year/${lamb}\\.webp'\\)`));
    assert.ok(existsSync(new URL(`../assets/goat-year/${lamb}.webp`, import.meta.url)));
    assert.equal([...art.matchAll(new RegExp(`\\b${lamb}: '`, 'g'))].length, 2, `${lamb} is named in both languages`);
  }
  assert.ok(existsSync(new URL('../assets/goat-year/goat-frame.webp', import.meta.url)));
  for (const { id } of [...LAMB_GIFTS, ...LAMB_GOALS]) {
    const key = id.includes('-') ? `'${id}'` : id;
    assert.ok([...page.matchAll(new RegExp(`(?:gifts|goals): \\{[^\\n]*[ {]${key}: `, 'g'))].length === 2, `${id} has words in both languages`);
  }
});

test('only a letter that brings a lamb speaks of one, and it never says which', () => {
  const letter = (id, holiday, year, gift) => ({ id, localDate: `${year}-01-01`, holiday, year, gift, claimed: false, granted: null });
  for (const locale of ['en', 'zh-Hans']) {
    const line = letters.LAMB_LINES[locale];
    assert.ok(letters.mailLetter(letter('mail-holiday-new-year-2027', 'new-year', 2027, { stamp: 'new-year', foods: 5, lamb: true }), locale, false).body.endsWith(line));
    assert.ok(!letters.mailLetter(letter('mail-holiday-new-year-2028', 'new-year', 2028, { stamp: 'new-year', foods: 5 }), locale, false).body.includes(line));
  }
  assert.deepEqual(Object.keys(plain(letters.LAMB_LINES)), ['en', 'zh-Hans']);
});
