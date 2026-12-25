import assert from 'node:assert/strict';
import test from 'node:test';
import { configureGardenRootValues, isPlain, readUnknown } from '../src/components/garden/rendering/gardenCanvasValues.ts';

const shared = (initial, log) => {
  let value = initial;
  return Object.defineProperties({ _isReanimatedSharedValue: true }, { value: { configurable: true, enumerable: true, get() { log.push(initial); return value; }, set(next) { value = next; } } });
};

test('A new picture reads all its moving values in one go, and they read for themselves again afterwards', async () => {
  const alone = [], together = [], drawn = [];
  const a = shared(1, alone), b = shared([{ scale: 2 }], alone), c = shared(3, alone);
  let fails = false;
  class Container {
    root = [{ props: { transform: b, color: 'red', none: null }, children: [{ props: { opacity: a }, children: [] }, { props: { opacity: a, r: c }, children: [] }] }];
    redraw() { drawn.push([a.value, b.value, c.value]); if (fails) throw new Error('drawing'); }
  }
  const prototype = { render() { this.container.redraw(); return Promise.resolve(true); } };
  const readAll = values => { together.push(values.length); return values.map(value => value === a ? 10 : value === b ? [{ scale: 20 }] : 30); };
  configureGardenRootValues(prototype, readAll); configureGardenRootValues(prototype, readAll);
  const root = Object.assign(Object.create(prototype), { container: new Container() });
  assert.equal(await root.render(), true); await root.render();
  assert.deepEqual(together, [3], 'one trip for the first picture, each value once; the next is recorded with what that one had');
  assert.deepEqual(drawn[1], drawn[0]);
  assert.deepEqual(drawn[0], [10, [{ scale: 20 }], 30]);
  assert.deepEqual(alone, [], 'nothing was fetched on its own');
  assert.equal(a.value, 1); a.value = 4; assert.equal(a.value, 4);
  fails = true;
  assert.throws(() => root.render(), /drawing/);
  assert.equal(c.value, 3, 'given back even when drawing fails');
});

test('Only plain values are recorded again as they were: a picture or an image is asked for each time', () => {
  const picture = { __typename__: 'Picture' }, list = [{ __typename__: 'RSXform' }];
  assert.deepEqual([1, 'red', [{ translateX: 1 }], { x: 1, y: 2 }, list].map(isPlain), [true, true, true, true, true]);
  assert.deepEqual([picture, [picture], { image: picture }, null, undefined, []].map(isPlain), [false, false, false, false, false, false]);
  const moving = { value: 0 }, shown = { value: 0 }, added = { value: 0 }, asked = [];
  const readAll = values => { asked.push([...values]); return values.map(value => (value === shown ? picture : 5)); };
  assert.deepEqual(readUnknown([moving, shown], readAll), [5, picture]);
  assert.deepEqual(readUnknown([shown, moving, added], readAll), [picture, 5, 5]);
  assert.deepEqual(asked, [[moving, shown], [shown, added]]);
});
