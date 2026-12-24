import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../src/services/googleRoute.ts', import.meta.url), 'utf8');
const module = { exports: {} };
new Function('require', 'module', 'exports', ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(
  () => ({}), module, module.exports);
const { createGoogleRoute, relayPath } = module.exports;

const URL_ = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=k';
const init = { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Client-Version': 'v' }, body: '{}' };
function setup({ google = true, relay = 200, saved = null }) {
  const calls = [], kept = { value: saved }, net = { google, relay };
  const route = createGoogleRoute({
    server: () => 'https://server.test',
    store: { getItem: async () => kept.value, setItem: async (_key, value) => { kept.value = value; } },
    send: async (url, options) => {
      calls.push([options.method, url, options]);
      if (url.startsWith('https://server.test')) return new Response('{}', { status: net.relay });
      if (!net.google) throw new TypeError('Network request failed');
      return new Response('{}', { status: 200 });
    },
  });
  const go = () => route(URL_, relayPath(URL_), init);
  const posts = () => calls.filter(([method]) => method === 'POST').map(([, url]) => new URL(url).host);
  return { go, posts, calls, kept, net };
}

test('only Firebase\'s two addresses are looked at', () => {
  assert.equal(relayPath(URL_), '/auth/firebase/identity/v1/accounts:signInWithCustomToken?key=k');
  assert.equal(relayPath('https://securetoken.googleapis.com/v1/token?key=k'), '/auth/firebase/token/v1/token?key=k');
  assert.equal(relayPath('https://identitytoolkit.googleapis.com.evil.test/v1'), null);
  assert.equal(relayPath('https://petalpal-v2.onrender.com/users'), null);
});

test('where Google answers, sign-in never touches our server', async () => {
  const s = setup({});
  await s.go(); await s.go();
  assert.deepEqual(s.posts(), ['identitytoolkit.googleapis.com', 'identitytoolkit.googleapis.com']);
});

test('where Google is blocked, sign-in goes through our server, with no wasted try, and is remembered', async () => {
  const s = setup({ google: false });
  assert.equal((await s.go()).status, 200);
  assert.deepEqual(s.posts(), ['server.test']);
  assert.equal(s.kept.value, 'relay');
  assert.deepEqual(s.calls.at(-1)[2].headers, { 'Content-Type': 'application/json' });
});

test('losing Google midway changes over, and coming back to it is noticed at the next start', async () => {
  const s = setup({});
  await s.go(); s.net.google = false;
  assert.equal((await s.go()).status, 200);
  assert.equal(s.posts().at(-1), 'server.test');
  const back = setup({ saved: 'relay' });
  await back.go(); await new Promise(resolve => setTimeout(resolve, 5));
  await back.go();
  assert.equal(back.posts().at(-1), 'identitytoolkit.googleapis.com');
});

test('a server without the relay yet leaves the old way, and its error', async () => {
  const s = setup({ google: false, relay: 404 });
  await assert.rejects(s.go(), /Network request failed/);
});
