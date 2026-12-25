import assert from 'node:assert/strict';
import test from 'node:test';
import { configureGardenRootRelease, keepGardenImage, ownGardenCanvas } from '../src/components/garden/rendering/gardenImageRelease.ts';

const picture = (log, name) => ({ __typename__: 'Image', dispose() { log.push(name); } });

test('A closed Garden lets go of each picture it drew once, and of no one else\'s', async context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const emptied = [], freed = [], land = picture(freed, 'land'), water = picture(freed, 'water'), shared = picture(freed, 'shared');
  keepGardenImage(shared);
  const nodes = [{ props: { image: land }, children: [{ props: { image: water } }, { props: { image: land } }, { props: { image: shared } }, { props: {} }, { props: { image: { value: 1 } } }] }];
  const prototype = { unmount() { this.container.root = []; return Promise.resolve(true); } };
  configureGardenRootRelease(prototype); configureGardenRootRelease(prototype);
  const canvas = nativeId => Object.assign(Object.create(prototype), { container: { nativeId, root: nodes, letGo() { emptied.push(nativeId); } } });
  ownGardenCanvas(7);
  assert.equal(await canvas(8).unmount(), true);
  context.mock.timers.tick(5000);
  assert.deepEqual(freed, [], 'a canvas that is not a Garden keeps its pictures'); assert.deepEqual(emptied, []);
  assert.equal(await canvas(7).unmount(), true);
  assert.deepEqual(freed, [], 'the last frames may still name them'); assert.deepEqual(emptied, []);
  context.mock.timers.tick(5000);
  assert.deepEqual(freed, ['land', 'water']);
  assert.deepEqual(emptied, [7], 'its last frame and drawing list go too: they hold the snapshots');
});
