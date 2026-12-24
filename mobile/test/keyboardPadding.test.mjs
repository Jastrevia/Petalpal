import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const src = new URL('../src/', import.meta.url).pathname;

test('no page leaves a field under the keyboard on Android', () => {
  let found = 0;
  for (const name of readdirSync(src, { recursive: true }).filter(file => /\.tsx$/.test(file) && !/-test\.tsx$/.test(file))) {
    for (const [, behavior] of readFileSync(join(src, name), 'utf8').matchAll(/<KeyboardAvoidingView[^>]*?behavior=\{([^}]*)\}/g)) {
      found++;
      assert.ok(behavior === 'KEYBOARD_BEHAVIOR' || /'height'/.test(behavior), `${name}: ${behavior}`);
    }
  }
  assert.ok(found >= 6, `${found} pages`);
  assert.match(readFileSync(join(src, 'components/keyboardPadding.ts'), 'utf8'), /'web' \? undefined : 'padding'/);
});
