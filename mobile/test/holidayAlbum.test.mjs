import assert from 'node:assert/strict';
import test from 'node:test';
import { loadPlantingModules } from './loadPlantingModules.mjs';
import { HOLIDAY_IDS, LUNAR_HOLIDAYS, holidayDate } from '../../lib/holidays.js';
import { HOLIDAY_PIECES as SERVER_PIECES } from '../../lib/mail-letters.js';

// The app module runs in its own context: compare plain copies.
const plain = value => JSON.parse(JSON.stringify(value));
const art = loadPlantingModules({}, null, {})('../../mailbox/holidayArt');

test('the app knows the same holidays, dates and pieces as the server', () => {
  assert.deepEqual(plain(art.HOLIDAYS), HOLIDAY_IDS);
  for (const holiday of HOLIDAY_IDS) {
    assert.ok(art.STAMP_ART[holiday], `${holiday} has a stamp`);
    for (const year of [2026, 2027, 2030, 2035]) assert.equal(art.nextHolidayDate(holiday, `${year}-01-01`), holidayDate(holiday, year) >= `${year}-01-01` ? holidayDate(holiday, year) : null, `${holiday} ${year}`);
  }
  assert.equal(Object.keys(LUNAR_HOLIDAYS).length, 5);
  const server = Object.entries(SERVER_PIECES).flatMap(([holiday, pieces]) => pieces.map(piece => `${holiday}:${piece.petId}:${piece.id}`));
  assert.deepEqual(plain(art.HOLIDAY_PIECES.map(piece => `${piece.holiday}:${piece.petId}:${piece.id}`)), server);
});

test('next holiday date: today counts, a passed holiday moves to next year, past the table is null', () => {
  assert.equal(art.nextHolidayDate('christmas', '2026-12-25'), '2026-12-25');
  assert.equal(art.nextHolidayDate('christmas', '2026-12-26'), '2027-12-25');
  assert.equal(art.nextHolidayDate('spring-festival', '2026-12-16'), '2027-02-06');
  assert.equal(art.nextHolidayDate('mid-autumn', '2035-09-17'), null);
});

test('the album counts only opened holiday letters: stamps with their years, and pieces', () => {
  const delivery = (id, holiday, year, claimed, pieces = []) => ({ id, localDate: `${year}-12-25`, holiday, year, claimed,
    gift: { stamp: holiday, foods: 5 }, granted: claimed ? { foods: [], avatar: null, stamp: holiday, pieces } : null });
  const { stamps, pieces } = art.holidayCollection([
    delivery('mail-holiday-christmas-2026', 'christmas', 2026, true, [{ petId: 'puppy', id: 'holly-wreath' }]),
    delivery('mail-holiday-christmas-2027', 'christmas', 2027, true),
    delivery('mail-holiday-qixi-2027', 'qixi', 2027, false),
    { id: 'mail-welcome-1', localDate: '2026-12-16', gift: { foods: 10 }, claimed: true, granted: { foods: ['berry-tart'], avatar: null } },
  ]);
  assert.deepEqual(plain([...stamps]), [['christmas', [2026, 2027]]]);
  assert.deepEqual(plain([...pieces]), ['puppy:holly-wreath']);
});
