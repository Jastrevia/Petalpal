import assert from 'node:assert/strict';
import test from 'node:test';
import { loadPlantingModules } from './loadPlantingModules.mjs';

test('Moments name the bond level they wait for, and only while the level holds them back', () => {
  const { momentsOpenAt } = loadPlantingModules(undefined, undefined, undefined, true, { './api': {} })('../../../services/fairyCloseness');
  assert.equal(momentsOpenAt({ level: 1, bondRewards: { momentsLevel: 3 } }), 3);
  assert.equal(momentsOpenAt({ level: 2 }), 3, 'an older server does not say the level');
  assert.equal(momentsOpenAt({ level: 3, bondRewards: { momentsLevel: 3 } }), null);
  assert.equal(momentsOpenAt(null), null, 'closeness is off');
});
