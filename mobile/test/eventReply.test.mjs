import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const panel = read('src/components/features/EventsPanel.tsx'), card = read('src/components/fairy/EventReplyCard.tsx');
const followUp = read('src/components/garden/FollowUpCard.tsx'), service = read('src/services/eventReply.ts');

test('her reply comes first under a saved Event, and never blocks saving', () => {
  const saved = panel.slice(panel.indexOf('After Save & Analyze'));
  assert.ok(saved.indexOf('<EventReplyCard') > 0 && saved.indexOf('<EventReplyCard') < saved.indexOf('styles.cardLabel'), 'above the flower');
  assert.match(panel, /choices=\{!onboardingActive\(\)\}/, 'the first-time tour goes on to its flower');
  assert.doesNotMatch(read('src/hooks/useEventJournal.ts'), /eventReply/, 'saving does not wait for her');
  assert.match(service, /requestEventReply[\s\S]*?catch \{ return null; \}/, 'an older server or no network shows no card');
  assert.match(card, /if \(reply === null\) return null;/);
});

test('words of danger show the help page, never a reply or the light choices', () => {
  const guard = card.indexOf('if (reply?.concern) return');
  assert.ok(guard > 0 && guard < card.indexOf('reply.text'));
  assert.match(card, /<SafetySupportInline concern=\{reply\.concern\} \/>/);
});

test('big good news gets petals and a cup to celebrate, never beside the help page', () => {
  assert.match(card, /reply\?\.joy \? <PetalRain \/> : null/); assert.match(card, /reply\?\.joy && !reply\.low && choices/);
  assert.match(read('src/components/fairy/PetalRain.tsx'), /if \(over \|\| reduced\) return null;/, 'still for reduced motion');
});

test('an AI reply says so and can be reported', () => {
  assert.match(card, /reply\?\.source === 'AI' \?[\s\S]*copy\.ai[\s\S]*<AiOutputReport kind="reply"/);
  assert.match(fs.readFileSync(new URL('../../lib/ai-output-reporting.js', import.meta.url), 'utf8'), /reply:'eventReply'/);
});

test('the day-after question waits for every other card and is put away by any answer', () => {
  for (const wait of ['!paused', '!held', '!welcomeActive', 'inGarden', 'bookGone']) assert.ok(followUp.includes(wait), wait);
  const quiet = file => Number(read(file).match(/QUIET_MS = ([\d_]+)/)[1].replaceAll('_', ''));
  assert.ok(quiet('src/components/garden/FollowUpCard.tsx') >= quiet('src/components/garden/UpdateNotice.tsx') + 500, 'never opens together with the update card');
  assert.match(followUp, /onClose=\{\(\) => answered \? finish\(\) : answer\('LATER'\)\}/);
  const waits = read('src/components/garden/GardenHud.tsx').match(/<FollowUpCard[\s\S]*?\/>/)[0];
  for (const other of ['isGardenLoading', 'aiPromptOpen', 'levelUpOpen', 'openFeature', 'entryOpen', 'bondOpen', 'momentsOpen']) assert.ok(waits.includes(other), other);
});

test('three teas a day, then the table rests until tomorrow; tea is poured no earlier than the server allows', () => {
  const tea = read('src/components/fairy/TeaTogether.tsx'), server = fs.readFileSync(new URL('../../lib/fairy-tea.js', import.meta.url), 'utf8');
  const brew = Number(tea.match(/BREW_MS = (\d+)/)[1]), least = Number(server.match(/minBrewMs: ([\d_]+)/)[1].replaceAll('_', ''));
  assert.ok(brew > least);
  const day = read('src/services/teaDay.ts');
  assert.equal(Number(day.match(/TEAS_A_DAY = (\d+)/)[1]), Number(server.match(/dailyLimit: (\d+)/)[1]), 'the device counts like the server');
  assert.match(tea, /!day\.full && coming\.length < POT_HOLDS/, 'nothing can be taken from the cabinet after the third');
  assert.match(read('src/services/useSignedOutCleanup.ts'), /forgetTeaDay\(\)/);
  assert.match(service, /startTea[\s\S]*?TEA_DAILY_LIMIT' \? 'full' : null/);
  const offered = [...service.match(/type TeaDrink = ([^;]+);/)[1].matchAll(/'([a-z-]+)'/g)].map(([, id]) => id), known = [...server.matchAll(/\{ id: "([a-z-]+)", name/g)].map(([, id]) => id);
  assert.ok(offered.length > 5); for (const id of offered) assert.ok(known.includes(id), `the server knows ${id}`);
  assert.match(service, /error\.status === 400 && drink !== 'flower-tea'/); // an older server is given the drink it knows
});

test('every new card turns with the device and has both languages', () => {
  assert.match(read('src/components/fairy/ComfortSheet.tsx'), /supportedOrientations=\{MODAL_ORIENTATIONS\}/);
  for (const file of ['EventReplyCard', 'SitWithHer', 'TeaTogether']) assert.match(read(`src/components/fairy/${file}.tsx`), /en: \{[\s\S]*'zh-Hans': \{/);
});
