import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
const src = new URL('../src/', import.meta.url).pathname;
const compiled = ts.transpileModule(readFileSync(join(src, 'components/inlineSvg.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const load = os => { const exports = {}; new Function('exports', 'require', compiled)(exports, () => ({ Platform: { OS: os } })); return exports.inlineSvg; };

test('Android gets inline drawings in the only form it can open; the others keep theirs', () => {
  const drawing = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M1 1" stroke="#5C4630"/></svg>';
  const [head, body] = load('android')(drawing).split(',');
  assert.equal(head, 'data:image/svg+xml;base64');
  assert.equal(atob(body), drawing);
  for (const os of ['ios', 'web']) assert.equal(load(os)(drawing), `data:image/svg+xml;utf8,${encodeURIComponent(drawing)}`);
});

test('drawings in the treehouse go through it, and are plain ASCII', () => {
  const folder = join(src, 'components/bookhouse');
  for (const name of readdirSync(folder).filter(file => /\.tsx?$/.test(file))) {
    const code = readFileSync(join(folder, name), 'utf8');
    assert.doesNotMatch(code, /data:image\/svg/, name);
    for (const [drawing] of code.matchAll(/<svg[\s\S]*?<\/svg>/g)) assert.match(drawing, /^[\x00-\x7F]*$/, name);
  }
});
