import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
function load(path, modules = {}) {
  const js = ts.transpileModule(read(path), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  new Function('module', 'exports', 'require', js)(module, module.exports, name => modules[name] ?? createRequire(import.meta.url)(name));
  return module.exports;
}
const stageOn = OS => load('../src/components/opening/openingStage.ts', { react: { useSyncExternalStore: () => null }, 'react-native': { Platform: { OS } } });

test('the storybook covers a phone start, opens once, and never comes back', () => {
  const book = stageOn('android');
  assert.equal(book.openingStage(), 'closed');
  book.openBook(); assert.equal(book.openingStage(), 'opening');
  book.leaveBook(); assert.equal(book.openingStage(), 'opening', 'an opening book is not interrupted');
  book.bookGone(); book.openBook(); book.leaveBook();
  assert.equal(book.openingStage(), 'gone');
});

test('something that needs the visitor puts the book away without opening it', () => {
  const book = stageOn('ios');
  book.leaveBook(); book.openBook();
  assert.equal(book.openingStage(), 'leaving');
});

test('the web has its own first screen, so nothing there waits for a book', () => {
  assert.equal(stageOn('web').openingStage(), 'gone');
});

test('the page ends past every edge of every screen, and nothing jumps on the way', () => {
  const { bookPlace, opened, fullPage } = load('../src/components/opening/bookMotion.ts');
  for (const [w, h] of [[360, 800], [800, 360], [393, 852], [320, 568], [820, 1180], [1180, 820], [1366, 1024], [700, 720]]) {
    const { size, x, y } = bookPlace(w, h);
    assert.ok(x - size / 2 > 0 && y - size / 2 > 0 && y + size / 2 < h, `the closed book fits ${w}×${h}`);
    const half = size / 2 * opened(1, w, h).scale;
    assert.ok(x - half <= 0 && x + half >= w && y - half <= 0 && y + half >= h, `the page covers ${w}×${h}`);
    let last = opened(0, w, h);
    assert.equal(last.scale, 1); assert.equal(Math.abs(last.turn), 0); assert.equal(last.page, 1);
    for (let i = 1; i <= 100; i++) {
      const now = opened(i / 100, w, h);
      assert.ok(now.scale >= last.scale && now.scale - last.scale < fullPage(w, h) * 0.05, `steady growth at ${i}`);
      assert.ok(now.turn <= last.turn && last.turn - now.turn < 6, `steady turn at ${i}`);
      last = now;
    }
    assert.equal(last.page, 0, 'the paper edge is gone at the end');
  }
});

test('the tour waits until the book has gone, and a slow or blocked start is never stuck behind it', () => {
  const loading = read('../src/components/garden/loading/GardenLoadingOverlay.tsx');
  assert.match(loading, /const inView = uncovered && book === 'gone';\n\s*useEffect\(\(\) => \{ if \(inView\) store\.publishUncovered\(\);/);
  const book = read('../src/components/opening/StorybookOpening.tsx');
  assert.match(book, /setTimeout\(leaveBook, LONGEST_MS\)/);
  for (const file of ['AuthGate', 'AppConfigGate']) assert.match(read(`../src/components/${file}.tsx`), /leaveBook\(\)/, file);
});

test('the page waits for a calm moment, never for ever, and a late frame slows it instead of skipping ahead', () => {
  const { turnOn } = load('../src/components/opening/bookMotion.ts');
  const start = { at: 0, waited: 0, smooth: 0 };
  const run = (frames, now = start) => frames.reduce((state, ms) => turnOn(state, ms), now);
  const smooth = count => Array(count).fill(16.7);
  assert.equal(run(smooth(30)).at, 0, 'the closed cover is seen first');
  assert.ok(run(smooth(60)).at > 0);
  assert.equal(run([...smooth(20), 880, ...smooth(5), 920]).at, 0, 'not while the Garden is still being put together');
  assert.ok(run([...smooth(20), 880, ...smooth(5), 920, ...smooth(15)]).at > 0);
  assert.ok(run(Array(80).fill(45)).at > 0, 'a slow phone opens it too');
  const half = { at: 0.5, waited: 0, smooth: 0 };
  assert.ok(turnOn(half, 900).at < 0.53);
  assert.equal(run(smooth(200)).at, 1);
});

test('petals come out of the book, move without a jerk and are gone before the Garden is reached', () => {
  const { petalFlight } = load('../src/components/opening/bookMotion.ts');
  for (let petal = 0; petal < 18; petal++) {
    assert.equal(petalFlight(petal, 0, 460).shown, 0);
    assert.equal(petalFlight(petal, 1, 460).shown, 0);
    let last = petalFlight(petal, 0, 460);
    for (let i = 1; i <= 100; i++) {
      const now = petalFlight(petal, i / 100, 460);
      assert.ok(Math.hypot(now.x - last.x, now.y - last.y) < 25, `petal ${petal} at ${i}`);
      last = now;
    }
  }
});
