// Android works the waterfall's droplets out once a frame (water/waterfallSprayParticles.ts). The spray must be the one
// the per-pixel shader paints. That shader's random numbers depend on each graphics chip's sine, so both sides are given
// the same simple ones here.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const mobile = path.join(__dirname, '..'), water = path.join(mobile, 'src/components/garden/water');
test('the spray worked out per frame is the spray worked out per pixel', async () => {
  const kit = await require('canvaskit-wasm')({ wasmBinary: fs.readFileSync(path.join(mobile, 'public/canvaskit.wasm')) });
  const text = fs.readFileSync(path.join(water, 'WaterfallV2Spray.tsx'), 'utf8'), module = { exports: {} };
  const emitters = JSON.parse(text.slice(text.indexOf('SPRAY_EMITTERS = [') + 17, text.indexOf('] as const')) + ']');
  const at = text.indexOf('RuntimeEffect.Make(`') + 20, original = text.slice(at, text.indexOf('`);', at));
  const random = 'return fract(sin(n*127.1+seed*17.17)*43758.5453);';
  assert.ok(original.includes(random));
  new Function('module', 'exports', ts.transpileModule(fs.readFileSync(path.join(water, 'waterfallSprayParticles.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(module, module.exports);
  const { splashParticles, mistParticles, isBottomSplash, SPLASH_SOURCE, MIST_SOURCE } = module.exports;
  const make = source => kit.RuntimeEffect.Make(source, message => assert.fail(message));
  const pixelwise = make(original.replace(random, 'return fract(n*0.3719+seed*0.1373);')), splash = make(SPLASH_SOURCE), mist = make(MIST_SOURCE);
  const same = (n, seed) => { const v = n * 0.3719 + seed * 0.1373; return v - Math.floor(v); };
  const draw = (e, shader) => {
    const surface = kit.MakeSurface(Math.floor(e.width / 2), Math.floor(e.height / 2)), canvas = surface.getCanvas(), paint = new kit.Paint();
    canvas.scale(0.5, 0.5); canvas.translate(-e.x, -e.y); paint.setShader(shader); canvas.drawPaint(paint); surface.flush();
    const image = surface.makeImageSnapshot();
    return image.readPixels(0, 0, { width: image.width(), height: image.height(), colorType: kit.ColorType.RGBA_8888, alphaType: kit.AlphaType.Premul, colorSpace: kit.ColorSpace.SRGB });
  };
  for (const e of emitters) for (const seconds of [0.4, 7.83]) {
    const expected = draw(e, pixelwise.makeShader([seconds, 1, e.originX, e.originY, e.power, e.direction, e.seed]));
    const u = isBottomSplash(e) ? splashParticles(e, seconds, same) : mistParticles(e, seconds, same);
    const actual = draw(e, isBottomSplash(e) ? splash.makeShader([...u.origin, u.power, ...u.bursts, ...u.splits, ...u.pools]) : mist.makeShader([...u.drops, ...u.shapes]));
    let painted = 0, off = 0;
    for (let i = 3; i < expected.length; i += 4) { if (expected[i]) painted++; if (Math.abs(expected[i] - actual[i]) > 4) off++; }
    assert.ok(painted > 20, `emitter ${e.seed} paints something`);
    // A fragment's edge can round to the next pixel.
    assert.ok(off <= painted * 0.004, `emitter ${e.seed} at ${seconds}s: ${off} of ${painted} pixels differ`);
  }
});
