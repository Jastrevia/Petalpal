import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
test('every pavilion book has its painted spine in both languages, and none is painted while the page opens', () => {
  const book = read('src/components/bookhouse/PavilionBook.tsx');
  for (const id of ['weekly', 'monthly', 'notes', 'collection']) for (const locale of ['zh', 'en']) {
    const file = `assets/reflection/spines/${id}-${locale}.webp`;
    assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), file);
    assert.ok(book.includes(`${id}: require('../../../${file}')`), `${file} is used for its own book`);
  }
  assert.doesNotMatch(book, /encodeToBase64/);
});
test('a spine fills its place on the shelf instead of showing at the size of its file', () => {
  const page = read('src/app/reflection.tsx');
  assert.match(page, /spineFill = \{[^}]*width: '100%', height: '100%'/);
  assert.equal(page.match(/<Image source=\{spines\[item\]\}[^>]*style=\{spineFill\}/g).length, 2);
});
