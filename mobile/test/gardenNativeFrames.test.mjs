import assert from 'node:assert/strict';
import test from 'node:test';
import { loadPlantingModules } from './loadPlantingModules.mjs';
const load = loadPlantingModules(undefined, undefined, undefined, true, { 'react-native': { Platform: { OS: 'android' } }, 'react-native-reanimated': { runOnUI: run => run }, 'react-native-worklets': {} });
const { createFrameGate } = load('../gardenNativeFrames'), { EVEN_FRAME_MS } = load('../gardenFrameGate');

const setup = () => {
  let time = 100_000; const queue = [], painted = [];
  const gate = createFrameGate(7, () => time, run => queue.push(run), false);
  const frame = name => { time += 16.7; queue.splice(0).forEach(run => run()); if (!gate.hold(7, () => painted.push(name))) painted.push(name); };
  return { gate, frame, painted, advance: ms => { time += ms; }, runQueued: () => queue.splice(0).forEach(run => run()), queue };
};

test('left alone the Garden paints every other frame; other canvases are never held', () => {
  const { gate, frame, painted, advance } = setup();
  advance(10_000);
  for (let i = 0; i < 60; i++) frame(i);
  assert.ok(painted.length >= 28 && painted.length <= 32, `painted ${painted.length} of 60`);
  assert.equal(gate.hold(8, () => {}), false);
});

test('a touch and the moments after it paint every frame', () => {
  const { gate, frame, painted, advance } = setup();
  advance(10_000);
  gate.touch(true);
  for (let i = 0; i < 30; i++) frame(i);
  assert.equal(painted.length, 30);
  gate.touch(false);
  for (let i = 30; i < 60; i++) frame(i);
  assert.equal(painted.length, 60);
});

test('a moving camera counts as touched', () => {
  const { gate, frame, painted, advance } = setup();
  advance(10_000);
  gate.moved();
  for (let i = 0; i < 30; i++) frame(i);
  assert.equal(painted.length, 30);
});

test('the last frame before everything stops is still painted', () => {
  const { gate, painted, advance, runQueued, queue } = setup();
  advance(10_000);
  assert.equal(gate.hold(7, () => painted.push('first')), false);
  advance(16);
  assert.equal(gate.hold(7, () => painted.push('last')), true);
  assert.deepEqual(painted, []);
  runQueued();
  assert.deepEqual(painted, [], 'still too soon');
  assert.equal(queue.length, 1);
  advance(20);
  runQueued();
  assert.deepEqual(painted, ['last']);
});

test('on Android a touch and the clock in one frame paint once, with the touch already in it', () => {
  let time = 100_000, queue = [], camera = 0;
  const painted = [], gate = createFrameGate(7, () => time, run => queue.push(run), true), paint = () => painted.push(camera);
  gate.touch(true);
  for (let i = 1; i <= 30; i++) {
    time += 16.7;
    camera = i; gate.moved(); gate.hold(7, paint);                             // the touch, before the frame's animation step
    const now = queue; queue = []; now.forEach(run => run()); gate.hold(7, paint); // the animation step, then the clock's repaint
  }
  assert.deepEqual(painted, Array.from({ length: 30 }, (_, i) => i + 1));
  assert.equal(gate.hold(8, () => {}), false, 'other canvases are never held');
});

test('Android clears what the Garden threw away on both threads, never under a finger', () => {
  // As the module sees them: the timer it sets, and Hermes' own collection.
  let tick = null, collections = 0;
  const scope = { gc: () => { collections++; }, setInterval: run => { tick = run; return 1; }, clearInterval: () => { tick = null; } };
  const { keepGardenMemoryLevel, noteGardenTouch } = loadPlantingModules(undefined, undefined, undefined, true, {
    globalThis: scope, 'react-native': { Platform: { OS: 'android' } }, 'react-native-reanimated': { runOnUI: run => run }, 'react-native-worklets': {} })('../gardenNativeFrames');
  const stop = keepGardenMemoryLevel();
  tick();
  assert.equal(collections, 2);
  noteGardenTouch(true); tick();
  assert.equal(collections, 2);
  noteGardenTouch(false); tick();
  assert.equal(collections, 4);
  stop();
  assert.equal(tick, null);
});

test('a resting Garden keeps 30 frames a second however late in its frame it paints', () => {
  let vsync = 100_000, late = 0, queue = [];
  const scope = { get __frameTimestamp() { return vsync; }, _getAnimationTimestamp: () => vsync + late, requestAnimationFrame: run => queue.push(run) };
  const { installFrameGate, removeFrameGate } = loadPlantingModules(undefined, undefined, undefined, true, {
    globalThis: scope, 'react-native': { Platform: { OS: 'android' } }, 'react-native-reanimated': { runOnUI: run => run }, 'react-native-worklets': {} })('../gardenNativeFrames');
  installFrameGate(7);
  vsync += 10_000;
  const painted = [];
  for (let i = 0; i < 60; i++) {
    vsync += 16.7;
    late = 0.5; const now = queue; queue = []; now.forEach(run => run());
    late = 9; scope.__skiaFrameGate.hold(7, () => { painted.push(i); });
  }
  assert.ok(painted.length >= 28 && painted.length <= 32, `painted ${painted.length} of 60`);
  removeFrameGate();
  assert.equal(scope.__skiaFrameGate.hold(7, () => {}), false, 'without a Garden nothing is held back');
  assert.equal(scope.__skiaFrameGate.ticks(), true);
});

test('Android: a Garden that closes gives up its last picture, and no later frame puts one back', () => {
  let queue = [];
  const sent = [], painted = [];
  const scope = { __frameTimestamp: 100_000, _getAnimationTimestamp: () => 100_000, requestAnimationFrame: run => queue.push(run),
    SkiaViewApi: { setJsiProperty: (...what) => sent.push(what) } };
  const { installFrameGate, removeFrameGate, closeGardenCanvas } = loadPlantingModules(undefined, undefined, undefined, true, {
    globalThis: scope, 'react-native': { Platform: { OS: 'android' } }, 'react-native-reanimated': { runOnUI: run => run },
    'react-native-worklets': { runOnUISync: run => run() } })('../gardenNativeFrames');
  const flush = () => { const now = queue; queue = []; now.forEach(run => run()); };
  const paint = id => { if (!scope.__skiaFrameGate.hold(id, () => painted.push(id))) painted.push(id); };
  installFrameGate(7);
  paint(7);
  closeGardenCanvas(7);
  assert.deepEqual(sent, [[7, 'picture', null]]);
  flush(); paint(7); flush();
  assert.deepEqual(painted, [], 'neither the frame that waited nor one that comes late');
  removeFrameGate(); paint(7);
  assert.deepEqual(painted, [], 'its animations may outlive the gate');
  paint(8);
  assert.deepEqual(painted, [8], 'other canvases paint as before');
  installFrameGate(9); paint(7); flush();
  assert.deepEqual(painted, [8], 'nor under the next Garden');
  paint(9); flush();
  assert.deepEqual(painted, [8, 9]);
  // React may run the effects of one canvas twice.
  closeGardenCanvas(9); installFrameGate(9); paint(9); flush();
  assert.deepEqual(painted, [8, 9, 9]);
});

test('at rest the Garden\'s clocks move on once for each picture, and every frame while it is touched', () => {
  for (const oncePerFrame of [true, false]) {
    let time = 100_000, queue = [], ticked = 0, painted = 0;
    const gate = createFrameGate(7, () => time, run => queue.push(run), oncePerFrame);
    // A frame as the phone runs it: the clocks (two of them), what was put off, then the picture if a clock moved.
    const frame = () => {
      time += 16.7;
      const moved = gate.ticks();
      assert.equal(gate.ticks(), moved, 'one answer a frame');
      const now = queue; queue = []; now.forEach(run => run());
      if (moved) { ticked++; if (!gate.hold(7, () => { painted++; })) painted++; }
    };
    time += 10_000;
    for (let i = 0; i < 60; i++) frame();
    assert.equal(ticked, 30); assert.ok(painted >= 29 && painted <= 30, `painted ${painted}`);
    gate.touch(true); ticked = painted = 0;
    for (let i = 0; i < 60; i++) frame();
    assert.equal(ticked, 60); assert.ok(painted >= 59, `painted ${painted}`);
  }
});

test('behind the opening storybook the Garden lies still, then moves at full speed again', () => {
  const { gate, frame, painted, advance } = setup();
  for (let i = 0; i < 10; i++) frame(i);
  gate.rest('quiet');
  const before = painted.length;
  for (let i = 10; i < 70; i++) { frame(i); assert.equal(gate.ticks(), false); }
  assert.ok(painted.length - before >= 1 && painted.length - before <= 2, `painted ${painted.length - before} of 60`);
  gate.rest('frozen');
  assert.equal(painted.at(-1), 69, 'the newest state is what stays in view');
  const frozen = painted.length;
  for (let i = 70; i < 170; i++) frame(i);
  assert.equal(painted.length, frozen, 'nothing at all while the page turns');
  advance(10_000);
  gate.rest('awake');
  const after = painted.length;
  for (let i = 170; i < 200; i++) { frame(i); assert.equal(gate.ticks(), true); }
  assert.ok(painted.length - after >= 29);
});

test('a 120 Hz iPad or iPhone paints the Garden every second screen change, evenly, with the newest camera; 60 Hz is untouched', () => {
  for (const [hz, wanted] of [[120, 60], [60, 60]]) {
    let time = 10_000, camera = 0;
    const queue = [], painted = [], gate = createFrameGate(7, () => time, run => queue.push(run), true, EVEN_FRAME_MS), paint = () => painted.push({ time, camera });
    gate.touch(true);
    for (let i = 0; i < hz; i++) {
      time += 1000 / hz;
      camera++; gate.hold(7, paint); // the finger
      for (const run of queue.splice(0)) run();
      if (gate.ticks()) gate.hold(7, paint); // the Garden's clock
    }
    assert.ok(Math.abs(painted.length - wanted) <= 2, `${hz} Hz: ${painted.length}`);
    const gaps = painted.slice(2).map((frame, i) => frame.time - painted[i + 1].time);
    assert.ok(Math.max(...gaps) - Math.min(...gaps) < 1, `${hz} Hz: even`);
    assert.ok(camera - painted.at(-1).camera <= 1, 'the camera shown is the newest');
  }
});
