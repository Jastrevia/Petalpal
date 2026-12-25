import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import fs from 'node:fs';
import http from 'node:http';
import test from 'node:test';
import { loadPlantingModules } from './loadPlantingModules.mjs';

const load = loadPlantingModules(undefined, undefined, undefined, true, { runtimeGlobals: { clearTimeout, AbortController } });
const { downloadSteadily, configureSteadyDownloads } = load('../rendering/steadyDownload');
const { createGardenLoadStore } = load('../loading/gardenReadiness');
const read = path => fs.readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const picture = Buffer.from(Array.from({ length: 200_000 }, (_, i) => i % 251));
const quick = { firstWaitMs: 5 };

// A server whose first answers are the given ones; after them it sends the whole picture.
async function serving(answers, run) {
  let asked = 0;
  const server = http.createServer((_, response) => {
    const answer = answers[asked++];
    if (answer) return answer(response);
    response.writeHead(200, { 'Content-Length': picture.length }); response.end(picture);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try { await run(`http://127.0.0.1:${server.address().port}/island.webp`, () => asked); }
  finally { server.closeAllConnections(); server.close(); }
}
const half = response => { response.writeHead(200, { 'Content-Length': picture.length }); response.write(picture.subarray(0, 50_000)); };
const cut = response => { half(response); setTimeout(() => response.destroy(), 10); };
const status = code => response => { response.writeHead(code); response.end('no'); };

test('a picture whose connection drops half way is downloaded again, whole', () =>
  serving([cut, status(503), cut], async (uri, asked) => {
    assert.ok(Buffer.from(await downloadSteadily(uri, quick)).equals(picture));
    assert.equal(asked(), 4);
  }));

test('a download that stops moving is given up and tried again', () =>
  serving([half], async (uri, asked) => {
    assert.ok(Buffer.from(await downloadSteadily(uri, { ...quick, stillMs: 80 })).equals(picture));
    assert.equal(asked(), 2);
  }));

test('a picture that is not there is asked for once, and tries run out', async () => {
  await serving([status(404)], async (uri, asked) => { await assert.rejects(downloadSteadily(uri, quick), /404/); assert.equal(asked(), 1); });
  await serving([cut, cut, cut], async (uri, asked) => { await assert.rejects(downloadSteadily(uri, { ...quick, tries: 3 })); assert.equal(asked(), 3); });
});

test('Skia gets the same bytes, and empty data (its onError) for a picture that cannot be had', async () => {
  const factory = { fromBytes: data => ({ size: data.byteLength }) };
  configureSteadyDownloads(factory);
  await serving([], async uri => assert.equal((await factory.fromURI(uri)).size, picture.length));
  await serving([status(404)], async uri => assert.equal((await factory.fromURI(uri)).size, 0));
  assert.match(fs.readFileSync(new URL('../bootstrap.web.js', import.meta.url), 'utf8'), /configureSteadyDownloads\(JsiSkDataFactory\.prototype\)/);
});

test('the first-time tour waits until the loading screen has gone', () => {
  const store = createGardenLoadStore();
  store.publishWater('ready'); store.publishLandsLoaded(7, 7); store.publishWarmed();
  assert.equal(store.getState().uncovered, false);
  store.publishUncovered();
  assert.equal(store.getState().uncovered, true);
  // Leaving the lands (another screen closing) never takes the tour away again.
  store.publishLandsLoaded(0, 7);
  assert.equal(store.getState().uncovered, true);
  assert.match(read('components/garden/GardenScene.tsx'), /<WhenGardenShown store=\{loadStore\}>\{\(\) => renderOverlay\(cameraApi\)\}/);
  assert.match(read('components/garden/loading/GardenLoadingOverlay.tsx'), /uncovered \? children\(\) : null/);
});
