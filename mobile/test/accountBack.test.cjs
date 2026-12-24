// Android's back key on the account pages goes where the page's own way back goes, and never leaves the app from them.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const auth = path.join(__dirname, '../src/components/auth');
function setup(OS) {
  const pressed = [], effects = [], module = { exports: {} };
  const react = { useRef: current => ({ current }), useEffect: run => { effects.push(run); } };
  const native = { Platform: { OS }, BackHandler: { addEventListener: (name, run) => { assert.equal(name, 'hardwareBackPress'); pressed.push(run); return { remove: () => pressed.splice(pressed.indexOf(run), 1) }; } } };
  new Function('module', 'exports', 'require', ts.transpileModule(fs.readFileSync(path.join(auth, 'accountBack.ts'), 'utf8'), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(module, module.exports, name => name === 'react' ? react : native);
  return { ...module.exports, pressed, effects };
}
test('each account page leads back one step', () => {
  const { accountBackTarget } = setup('android');
  assert.deepEqual(['welcome', 'register', 'forgotPassword', 'forgotName', 'signIn'].map(accountBackTarget), ['register', 'signIn', 'signIn', 'signIn', 'garden']);
});
test('the key is taken only on Android and only while there is somewhere to go back to', () => {
  for (const [OS, handler, taken] of [['android', () => {}, 1], ['android', null, 0], ['ios', () => {}, 0], ['web', () => {}, 0]]) {
    const { useAndroidBack, pressed, effects } = setup(OS);
    useAndroidBack(handler);
    const stop = effects.map(run => run());
    assert.equal(pressed.length, taken, `${OS} ${handler ? 'with' : 'without'} a way back`);
    if (taken) { assert.equal(pressed[0](), true, 'Android must not also leave the app'); stop.at(-1)(); assert.equal(pressed.length, 0); }
  }
});

test('the privacy list on the sign-in page is readable and the back key folds it first', () => {
  const read = file => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'src/components/features', file), 'utf8');
  const links = read('PrivacyAndSupport.tsx').split('export function PrivacyLinks')[1];
  assert.match(links, /<PaperTheme><PrivacyAndSupport\/><\/PaperTheme>/);
  assert.match(links, /useAndroidBack\(expanded\?/);
  assert.match(read('PanelTheme.tsx'), /const paper = \{[^}]*PANEL_THEMES\.light/);
});
