import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

// The team letters' Chinese font is cut down to the characters they use (scripts/subset-letter-font.sh).
// A character added to mailLetters.ts without running the script again would show in another font.
test('the letter font covers every character of the team letters', () => {
  const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const covered = new Set(read('assets/fonts/LetterKai-ZH.chars.txt'));
  const missing = [...new Set(read('src/components/mailbox/mailLetters.ts'))].filter(ch => ch.codePointAt(0) > 127 && !covered.has(ch));
  assert.deepEqual(missing, [], 'run scripts/subset-letter-font.sh');
  assert.ok(fs.statSync(new URL('../assets/fonts/LetterKai-ZH.ttf', import.meta.url)).size < 400_000, 'the cut font stays small');
  assert.match(read('assets/fonts/LetterKai-OFL.txt'), /SIL OPEN FONT LICENSE Version 1\.1/);
});
