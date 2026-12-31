import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

// iPhones and iPads turn our shaders into Metal, a kind of C++, with the names inside functions kept as they are. A name that
// Metal keeps for itself does not compile there, though browsers and Android take it: the water in the teapot was
// called `thread` in one place, so on an iPad there was no water, and it was tried again in every frame (30 a second, 2026-12-31).
// Each was tried with Apple's own compiler; `sample`, `texture`, `read` and the like are fine.
const METAL = new Set(`thread threadgroup threadgroup_imageblock device constant kernel vertex fragment ray_data coherent
  alignas alignof and and_eq asm auto bitand bitor case catch char char16_t char32_t class compl const_cast constexpr decltype default delete double dynamic_cast enum
  explicit export extern friend goto inline long mutable namespace new noexcept not not_eq nullptr operator or or_eq private protected public register reinterpret_cast
  signed sizeof static static_assert static_cast struct switch template this thread_local throw try typedef typeid typename union unsigned using virtual
  volatile wchar_t xor xor_eq INFINITY NAN MAXFLOAT HUGE_VALF`.split(/\s+/));

const sources = readdirSync(new URL('../src/', import.meta.url), { recursive: true }).filter(name => /\.tsx?$/.test(name))
  .map(name => [name, readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8')])
  .filter(([, text]) => /RuntimeEffect|half4 main|\bfloat[234]?\s+\w+\s*\([^)]*float/.test(text));
const TYPE = '(?:float|half|int|bool|float[234]|half[234]|int[234]|float[234]x[234]|half[234]x[234]|shader|colorFilter|blender)';

/** Every name a shader's text declares: `float a = f(b, c), d` declares a and d. Functions are left out: Skia adds to their names. */
export function declared(text) {
  const names = new Set();
  for (const block of text.matchAll(/`(?:[^`\\]|\\.)*`/g)) {
    const code = block[0].replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    if (!/\bfloat|\bhalf/.test(code)) continue;
    for (const found of code.matchAll(new RegExp(`\\b${TYPE}\\s+(\\w+)`, 'g'))) {
      if (!/^\s*\(/.test(code.slice(found.index + found[0].length))) names.add(found[1]);
      // The rest of one declaration, commas outside brackets.
      let depth = 0;
      for (let at = found.index + found[0].length; at < code.length; at++) {
        const sign = code[at];
        if ('([{'.includes(sign)) depth++;
        else if (')]}'.includes(sign)) { if (--depth < 0) break; } else if (sign === ';' && depth === 0) break;
        else if (sign === ',' && depth === 0) { const next = /^,\s*(\w+)/.exec(code.slice(at)); if (next) names.add(next[1]); }
      }
    }
  }
  return names;
}

test('no shader uses a name that Metal keeps for itself, or it is not drawn on an iPhone or iPad', () => {
  assert.ok(sources.length > 15, `${sources.length} files with shaders`);
  const wrong = sources.flatMap(([name, text]) => [...declared(text)].filter(word => METAL.has(word)).map(word => `${name}: ${word}`));
  assert.deepEqual(wrong, []);
});

test('the check sees names after a comma and inside a call, and not words in comments', () => {
  const seen = declared('`float vertex(float2 q) { return 1.0; } half4 main(float2 p, float device) { float a = f(b, c), thread = 1.0; // float kernel\n for (int new = 0;;) {} }`');
  assert.deepEqual(['p', 'device', 'a', 'thread', 'new'].filter(word => !seen.has(word)), []);
  assert.ok(!seen.has('kernel') && !seen.has('c') && !seen.has('vertex'));
});

test('the Treehouse painting, shown through many windows, is decoded once and off the main thread on iOS', () => {
  const art = readFileSync(new URL('../src/components/bookhouse/TreehouseArt.tsx', import.meta.url), 'utf8');
  assert.match(art, /Platform\.OS === 'ios'\s+\? <ExpoImage source=\{interior\} contentFit="fill" allowDownscaling=\{false\}/);
  // The plain <Image> of it: elsewhere than iOS, and blurred.
  assert.equal(art.split('<Image source={interior}').length - 1, 2);
});
