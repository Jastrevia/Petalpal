import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), ts = require('typescript');
const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const load = OS => { const module = { exports: {} };
  new Function('module', 'exports', 'require', ts.transpileModule(read('src/components/bookhouse/finishPicture.ts'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(module, module.exports, () => ({ Platform: { OS } }));
  return module.exports.finishPicture; };
const paint = () => { const log = [];
  const copy = { name: 'copy', dispose: () => log.push('copy let go') };
  const snapshot = { name: 'snapshot', makeNonTextureImage: () => { log.push('copied'); return copy; }, dispose: () => log.push('snapshot let go') };
  return { log, snapshot, copy, surface: { flush: () => log.push('flush'), makeImageSnapshot: () => { log.push('snapshot'); return snapshot; }, dispose: () => log.push('surface let go') } }; };
test('a painted page keeps its picture and nothing else', () => {
  const web = paint(); assert.equal(load('web')(web.surface), web.snapshot);
  assert.deepEqual(web.log, ['flush', 'snapshot', 'surface let go']);
  const phone = paint(); assert.equal(load('ios')(phone.surface), phone.copy);
  assert.deepEqual(phone.log, ['flush', 'snapshot', 'copied', 'snapshot let go', 'surface let go']);
});
test('every page and cover of the books is finished this way', () => {
  for (const file of ['src/components/bookhouse/book3d/pages.ts', 'src/components/bookhouse/PavilionBook.tsx']) {
    const source = read(file); assert.doesNotMatch(source, /makeImageSnapshot/); assert.equal(source.split('finishPicture(surface)').length - 1, 2);
  }
  assert.match(read('bootstrap.web.js'), /\[JsiSkSurface\.prototype, \['makeImageSnapshot'\]\]/);
});
