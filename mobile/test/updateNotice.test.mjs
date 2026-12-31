import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const news = read('src/components/garden/updateNews.ts'), card = read('src/components/garden/UpdateNotice.tsx');

test('every update letter the server sends has words in both languages and its card in the Garden', () => {
  const server = fs.readFileSync(new URL('../../lib/mail-letters.js', import.meta.url), 'utf8');
  const ids = [...server.matchAll(/id: "(mail-update-[\d-]+)"/g)].map(match => match[1]);
  assert.ok(ids.length);
  const letters = read('src/components/mailbox/mailLetters.ts');
  for (const id of ids) {
    assert.ok(news.includes(`'${id}'`), `${id} has a card`);
    assert.equal(letters.split(`'${id}'`).length - 1, 4, `${id} has a look, a painting and words in en and zh-Hans`);
  }
  // A row in one language only would leave an English line on a Chinese card.
  const items = news.match(/\{ art: require.*$/gm);
  assert.ok(items.length >= 3);
  for (const item of items) assert.match(item, /en: '[^']+', 'zh-Hans': '[^']+'/);
  for (const [, file] of news.matchAll(/require\('@\/([^']+)'\)/g)) assert.ok(fs.existsSync(new URL(`../${file}`, import.meta.url)), file);
});

test('the update card shows once, and waits for the Garden\'s other cards', () => {
  assert.match(card, /AsyncStorage\.setItem\(updateNoticeSeenKey\(userId\), mark\)/, 'closing it is remembered per account');
  assert.match(card, /seen !== undefined && seen !== seenMark\(waiting!\)/, 'never before the saved answer is known');
  // New words under the same letter come up once more, also for someone who closed the first card or read the letter.
  assert.match(card, /edition > 1 \? `\$\{id\}#\$\{UPDATE_NEWS\[id\]\.edition\}` : id/);
  assert.match(card, /edition > 1 \|\| !isLetterReadConfirmed/);
  assert.match(card, /giftsWait && <Text style=\{styles\.gifts\}/, 'no gift is promised once the letter has been opened');
  for (const wait of ['!paused', '!held', '!welcomeActive', 'inGarden', 'bookGone']) assert.ok(card.includes(wait), wait);
  assert.match(card, /supportedOrientations=\{MODAL_ORIENTATIONS\}/);
  const hud = read('src/components/garden/GardenHud.tsx');
  const waits = hud.match(/<UpdateNotice[\s\S]*?\/>/)[0];
  for (const other of ['isGardenLoading', 'aiPromptOpen', 'levelUpOpen', 'openFeature', 'entryOpen', 'bondOpen']) assert.ok(waits.includes(other), other);
});

test('its button opens the Mailbox at the update letter', () => {
  assert.match(read('src/app/index.tsx'), /pathname: '\/mailbox', params: \{ letter \}/);
  assert.match(read('src/app/mailbox.tsx'), /openLetter=\{typeof letter === 'string' \? letter : undefined\}/);
  assert.match(read('src/components/mailbox/MailboxPage.tsx'), /next\.find\(\(letter\) => letter\.id === openLetter\)/);
});
