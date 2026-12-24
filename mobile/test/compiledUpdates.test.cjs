const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const babel = require('@babel/core');

// The React Compiler (1.0.0) rewrites `imported.value++` inside a component as `imported.value = imported.value + 1`, sharing one
// syntax node; Metro then resolves the import in only one of the two, and the other reads the wrong object (`undefined`).
// On the web it left the Garden without islands (2026-12-21 release). Such an update belongs in a plain function outside.
const root = path.join(__dirname, '..', 'src');
const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(path.join(dir, entry.name))
  : /\.tsx?$/.test(entry.name) ? [path.join(dir, entry.name)] : []);
const compile = (source, filename) => babel.transformSync(source, { filename, babelrc: false, configFile: false,
  parserOpts: { plugins: ['typescript', 'jsx'] }, plugins: [[require.resolve('babel-plugin-react-compiler'), {}]] }).code;
test('no compiled component updates an imported counter', () => {
  const found = [];
  for (const file of files(root)) {
    const source = fs.readFileSync(file, 'utf8');
    const imported = [...source.matchAll(/import\s+(?!type)([^;]*?)\s+from\s/g)].flatMap(match => match[1].match(/[A-Za-z_$][\w$]*/g) ?? []);
    const updates = [...source.matchAll(/([A-Za-z_$][\w$]*)(?:\.[\w$]+)+\s*(?:\+\+|--|[-+*/]=)/g)].filter(match => imported.includes(match[1]));
    if (!updates.length) continue;
    const code = compile(source, file);
    for (const update of updates) {
      const name = update[0].replace(/\s*(\+\+|--|[-+*/]=)$/, '').replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
      if (new RegExp(`${name} = `).test(code)) found.push(`${path.relative(root, file)}: ${update[0]}`);
    }
  }
  assert.deepEqual(found, []);
});
