const { withAndroidManifest } = require('expo/config-plugins');

// Android stores hide an app from devices that lack a "required" feature, and asking for the microphone or a location
// makes that hardware required by default, as a touchscreen always is. All three are extras here: writing replaces the
// voice, the weather can be off, and a mouse works. So computers, Chromebooks and tablets without them can install PetalPal.
const FEATURES = ['android.hardware.microphone', 'android.hardware.location', 'android.hardware.location.network',
  'android.hardware.location.gps', 'android.hardware.touchscreen'];

function markOptional(manifest) {
  const listed = (manifest['uses-feature'] ?? []).filter(item => !FEATURES.includes(item.$?.['android:name']));
  manifest['uses-feature'] = [...listed, ...FEATURES.map(name => ({ $: { 'android:name': name, 'android:required': 'false' } }))];
  return manifest;
}

module.exports = config => withAndroidManifest(config, next => { markOptional(next.modResults.manifest); return next; });
module.exports.markOptional = markOptional;
