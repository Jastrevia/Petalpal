import assert from 'node:assert/strict';
import test from 'node:test';
import { loadPlantingModules } from './loadPlantingModules.mjs';

// Our Bond says what is left to the next level as things to do, never as bare points.
const load = loadPlantingModules();
const { nextLevelPlan } = load('../../bond/bondProgress');
const { bondCopy } = load('../../bond/bondCopy');
const plain = value => JSON.parse(JSON.stringify(value));
const row = (source, pointsEach, dailyCap, count = 0) => ({ source, pointsEach, dailyCap, count, points: count * pointsEach });
const today = (counts = {}) => [row('CHECK_IN', 10, 1, counts.CHECK_IN), row('STREAK_7', 20, 1), row('EVENT', 5, 3, counts.EVENT),
  row('MOMENT_LIKE', 2, 3, counts.MOMENT_LIKE), row('FAIRY_TAP', 1, 5, counts.FAIRY_TAP), row('WEEKLY_READ', 15, 1, counts.WEEKLY_READ)];
const summary = (into, forNext, counts, level = 3) => ({ level, maxed: false, pointsIntoLevel: into, pointsForNextLevel: forNext, today: today(counts) });

test('a level within reach today names the few things to do, check-in and moods first', () => {
  assert.deepEqual(plain(nextLevelPlan(summary(45, 65))), { kind: 'today', level: 4, steps: [{ source: 'CHECK_IN', times: 1 }, { source: 'EVENT', times: 2 }] });
  // Already checked in: only what is still open today counts.
  assert.deepEqual(plain(nextLevelPlan(summary(55, 65, { CHECK_IN: 1, EVENT: 1 }))), { kind: 'today', level: 4, steps: [{ source: 'EVENT', times: 2 }] });
});

test('a level out of reach today becomes ordinary days of a check-in and a mood', () => {
  // Everything open today is 51; 65 needs days, counted at a check-in and a mood (15) a day.
  assert.deepEqual(plain(nextLevelPlan(summary(0, 65, {}))), { kind: 'days', level: 4, days: 5 });
  assert.deepEqual(plain(nextLevelPlan(summary(0, 305, {}, 19))), { kind: 'days', level: 20, days: 21 });
  assert.deepEqual(plain(nextLevelPlan(summary(60, 65, { CHECK_IN: 1, EVENT: 3, MOMENT_LIKE: 3, FAIRY_TAP: 5, WEEKLY_READ: 1 }))), { kind: 'days', level: 4, days: 2 });
});

test('the highest level says so, and the sentence reads naturally in both languages', () => {
  assert.deepEqual(plain(nextLevelPlan({ ...summary(0, null), maxed: true })), { kind: 'maxed' });
  const zh = bondCopy('zh-Hans', 'PPL'), en = bondCopy('en', 'PPL');
  const steps = [{ source: 'CHECK_IN', times: 1 }, { source: 'EVENT', times: 2 }];
  assert.equal(zh.nextToday(zh.joinSteps(steps.map(step => zh.step[step.source](step.times))), 5, '花园好友'), '今天签个到、写 2 条心情，就能升到 Lv 5「花园好友」');
  assert.equal(zh.nextToday('签个到', 4), '今天签个到，就能升到 Lv 4', 'the same title is not repeated');
  assert.equal(en.nextToday(en.joinSteps(steps.map(step => en.step[step.source](step.times))), 5, 'Garden Friend'),
    'Check in and write 2 more moods today, and you reach Lv 5 · Garden Friend');
  assert.equal(zh.giftPiece('花瓣小披肩', zh.pets.puppy), '给小金毛的「花瓣小披肩」');
  for (const copy of [zh, en]) assert.doesNotMatch(JSON.stringify(copy.everyLevel), /\d+ *点|points/, 'no bare points');
});
