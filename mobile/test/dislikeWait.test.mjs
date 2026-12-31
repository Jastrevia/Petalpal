import test from 'node:test';
import assert from 'node:assert/strict';
import { hookHarness } from './hookHarness.mjs';
import { loadPlantingModules } from './loadPlantingModules.mjs';

/** The real hook, with a clock the test moves. */
function dislikes() {
  let now = 0, next = 1; const timers = new Map(), saved = [], asked = [], hooks = hookHarness();
  const { useDislike, DISLIKE_ASK_MS } = loadPlantingModules(undefined, hooks.react, undefined, true, { runtimeGlobals: {
    setTimeout: (run, ms) => { timers.set(next, { run, at: now + ms }); return next++; }, clearTimeout: id => { timers.delete(id); } } })('useDislike');
  const scene = { flower: 'rose', quiet: false }, react = (id, kind) => { saved.push([id, kind]); };
  let state = hooks.mount(() => useDislike(react, scene.flower, scene.quiet));
  const show = () => { state = hooks.render(); return state; };
  return { saved, asked, scene, show, DISLIKE_ASK_MS, waiting: () => state.waiting,
    press(id) { state.press(id, () => asked.push(id)); show(); }, cancel() { state.cancel(); show(); },
    pass(ms) { now += ms; for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.run(); } show(); } };
}

test('a dislike left alone for three seconds is saved and then offers the reasons and Block, once', () => {
  const it = dislikes();
  assert.equal(it.DISLIKE_ASK_MS, 3000);
  it.press('m1');
  assert.equal(it.waiting(), 'm1', 'shown at once');
  it.pass(2900);
  assert.deepEqual([it.saved, it.asked], [[], []], 'nothing opens early');
  it.pass(100);
  assert.deepEqual([it.saved, it.asked, it.waiting()], [[['m1', 'DISLIKE']], ['m1'], null]);
  it.pass(9000);
  assert.deepEqual(it.asked, ['m1']);
});

test('taken back within three seconds, nothing is sent and nothing opens', () => {
  const it = dislikes();
  it.press('m1'); it.pass(1500); it.press('m1');
  assert.equal(it.waiting(), null);
  it.pass(5000);
  it.press('m1'); it.pass(1000); it.cancel(); it.pass(5000); // a like instead
  assert.deepEqual([it.saved, it.asked], [[], []]);
  it.press('m1'); it.pass(2000);
  assert.deepEqual(it.asked, [], 'pressed again, the three seconds start over');
  it.pass(1000);
  assert.deepEqual(it.asked, ['m1']);
});

test('closing the flower sooner keeps the dislike and opens nothing', () => {
  const it = dislikes();
  it.press('m1'); it.pass(1000);
  it.scene.flower = undefined; it.show();
  assert.deepEqual(it.saved, [['m1', 'DISLIKE']]);
  it.pass(5000);
  assert.deepEqual([it.saved.length, it.asked], [1, []]);
});

test('two messages in a row open one sheet; none opens over another dialog', () => {
  const it = dislikes();
  it.press('m1'); it.pass(1000); it.press('m2');
  assert.deepEqual([it.saved, it.waiting()], [[['m1', 'DISLIKE']], 'm2']);
  it.pass(3000);
  assert.deepEqual([it.saved.length, it.asked], [2, ['m2']]);
  it.press('m3'); it.scene.quiet = true; it.show(); it.pass(3000);
  assert.deepEqual([it.saved.at(-1), it.asked], [['m3', 'DISLIKE'], ['m2']]);
});
