// .easignore leaves unused pictures out of the EAS upload. A picture the phone apps load must never be on that list,
// or the cloud build stops with "Unable to resolve module".
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const mobile = fileURLToPath(new URL('..', import.meta.url));
const ignored = fs.readFileSync(path.join(mobile, '../.easignore'), 'utf8').split('\n')
  .filter(line => /^\/mobile\/(?:assets|src)\//.test(line)).map(line => line.slice('/mobile/'.length));
const isIgnored = file => ignored.some(entry => (entry.endsWith('/') ? file.startsWith(entry) : file === entry));

function sources(dir) {
  return fs.readdirSync(path.join(mobile, dir), { withFileTypes: true }).flatMap(entry => {
    const file = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return sources(file);
    return /\.(?:ts|tsx|js|jsx)$/.test(entry.name) && !/\.web\.\w+$/.test(entry.name) ? [file] : [];
  });
}

test('no picture the phone apps load is left out of the EAS upload', () => {
  assert.ok(ignored.length > 100, 'the list is read');
  const missing = [];
  for (const file of [...sources('src'), 'app.json', 'app.config.js']) {
    const text = fs.readFileSync(path.join(mobile, file), 'utf8');
    for (const [, ref] of text.matchAll(/['"`]((?:@\/assets|\.{1,2})\/[^'"`$\n]*\.(?:png|webp|jpe?g|mp4|ttf|otf))['"`]/g)) {
      const target = ref.startsWith('@/') ? ref.slice(2) : path.posix.normalize(path.posix.join(path.posix.dirname(file), ref));
      if (isIgnored(target)) missing.push(`${file} -> ${target}`);
    }
  }
  assert.deepEqual(missing, []);
});
