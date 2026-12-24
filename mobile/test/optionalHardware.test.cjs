const assert = require('node:assert/strict');
const test = require('node:test');
const { markOptional } = require('../plugins/withOptionalHardware.js');

test('Android devices without a microphone, a position or a touchscreen can install the app', () => {
  const manifest = markOptional(markOptional({ 'uses-feature': [{ $: { 'android:name': 'android.hardware.microphone', 'android:required': 'true' } },
    { $: { 'android:name': 'android.hardware.other' } }] }));
  const by = Object.fromEntries(manifest['uses-feature'].map(item => [item.$['android:name'], item.$['android:required']]));
  assert.equal(manifest['uses-feature'].length, 6);
  for (const name of ['microphone', 'location', 'location.network', 'location.gps', 'touchscreen']) assert.equal(by[`android.hardware.${name}`], 'false');
  assert.ok('android.hardware.other' in by);
});
