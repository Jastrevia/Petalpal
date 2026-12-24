// Android draws the resting part of the water once and only the waves each frame (water/waterFieldShaders.ts).
// What it shows must be the picture every other platform works out whole, stones included.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const mobile = path.join(__dirname, '..'), water = path.join(mobile, 'src/components/garden/water');
const load = file => {
  const module = { exports: {} };
  new Function('module', 'exports', 'require', ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(module, module.exports, name => load(path.join(path.dirname(file), `${name}.ts`)));
  return module.exports;
};
const WORLD = { x: 0, y: 0, width: 2400, height: 1800 };

test('the split water field paints the same picture as the whole one', async () => {
  const kit = await require('canvaskit-wasm')({ wasmBinary: fs.readFileSync(path.join(mobile, 'public/canvaskit.wasm')) });
  const field = load(path.join(water, 'waterFieldShaders.ts')), { WATER_WAVE_SKSL } = load(path.join(water, 'waterWaveShader.ts'));
  const rocks = fs.readFileSync(path.join(water, 'GardenSubmergedRocks.tsx'), 'utf8');
  const stoneSource = rocks.slice(rocks.indexOf('RuntimeEffect.Make(`') + 20, rocks.indexOf('`);', rocks.indexOf('RuntimeEffect.Make(`'))).replace('${WATER_WAVE_SKSL}', WATER_WAVE_SKSL);
  const ripples = load(path.join(water, 'surfaceRippleShaders.ts'));
  const stoneBounds = { x: -300, y: -652, width: 3000, height: 2752 };
  assert.ok(rocks.includes('STONE_BOUNDS = { x:-300, y:-652, width:3000, height:2752 }'));
  const make = source => { const effect = kit.RuntimeEffect.Make(source, message => assert.fail(message)); assert.ok(effect); return effect; };
  const whole = make(field.WHOLE_WATER_FIELD), stonesOver = make(stoneSource), resting = make(field.RESTING_WATER_FIELD);
  const wholeRipples = make(ripples.WHOLE_RIPPLES), restingRipples = make(ripples.RESTING_RIPPLES), movingRipples = make(ripples.MOVING_RIPPLES);
  const moving = (weather, stones) => make(field.movingWaterField({ weather: weather === 'rough', stones }));
  const world = (image, rect, tile) => image.makeShaderOptions(tile, tile, kit.FilterMode.Linear, kit.MipmapMode.None,
    [rect.width / image.width(), 0, rect.x, 0, rect.height / image.height(), rect.y, 0, 0, 1]);
  const asset = (name, tile) => world(kit.MakeImageFromEncoded(fs.readFileSync(path.join(water, 'assets', name))), WORLD, tile);
  const floor = asset('ornamental-water-floor.webp', kit.TileMode.Mirror), shore = asset('garden-shore-distance.webp', kit.TileMode.Clamp),
    wet = asset('water-surface-mask.webp', kit.TileMode.Clamp);
  const draw = (width, height, camera, shaders, over = kit.BlendMode.SrcOver) => {
    const surface = kit.MakeSurface(width, height), canvas = surface.getCanvas();
    camera(canvas);
    shaders.forEach((shader, index) => {
      const paint = new kit.Paint();
      paint.setShader(shader); paint.setBlendMode(index ? over : kit.BlendMode.Src);
      canvas.drawPaint(paint); paint.delete();
    });
    surface.flush();
    return surface.makeImageSnapshot();
  };
  // Stand-in stones: hard-edged, see-through discs all over, so a stone in the wrong place shows at once.
  const disc = kit.MakeSurface(750, 688), pen = new kit.Paint(); pen.setAntiAlias(true);
  let seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 5000; i++) { pen.setColor(kit.Color4f(random(), random(), random(), random() * 0.9)); disc.getCanvas().drawCircle(random() * 750, random() * 688, 1 + random() * 5, pen); }
  disc.flush();
  const stones = world(disc.makeImageSnapshot(), stoneBounds, kit.TileMode.Decal);
  const pixels = image => image.readPixels(0, 0, { width: image.width(), height: image.height(), colorType: kit.ColorType.RGBA_8888, alphaType: kit.AlphaType.Unpremul, colorSpace: kit.ColorSpace.SRGB });

  const scale = field.RESTING_WATER_SCALE, bounds = field.RESTING_WATER_BOUNDS, size = 72, zoom = 0.9, span = size / zoom;
  const places = [ // the waterfall's pool, a cove, open water, above the map, past its right edge
    [980, 150], [300, 1420], [1700, 720], [1300, -200], [2340, 400]];
  for (const [x, y] of places) {
    // Only the piece of each page this view needs, on the page's own pixel grid.
    const from = (at, start) => start + Math.floor((at - 8 - start) * scale) / scale, piece = { x: from(x, bounds.x), y: from(y, bounds.y), width: span + 24, height: span + 24 };
    piece.width = Math.ceil(piece.width * scale) / scale; piece.height = Math.ceil(piece.height * scale) / scale;
    const ahead = (effect, count, maps) => Array.from({ length: count }, (_, page) => world(draw(piece.width * scale, piece.height * scale,
      canvas => { canvas.scale(scale, scale); canvas.translate(-piece.x, -piece.y); }, [effect.makeShaderWithChildren([page], maps)]), piece, kit.TileMode.Clamp));
    const compare = (name, first, second) => {
      const expected = pixels(first), actual = pixels(second);
      let most = 0;
      for (let i = 0; i < expected.length; i++) most = Math.max(most, Math.abs(expected[i] - actual[i]));
      assert.ok(most <= 3, `${name} at ${x},${y} differs by ${most} of 255`);
    };
    const camera = canvas => { canvas.scale(zoom, zoom); canvas.translate(-x, -y); }, seconds = 37.3;
    const pages = ahead(resting, field.WATER_FIELD_PAGES, [shore, wet]), ripplePages = ahead(restingRipples, ripples.RIPPLE_PAGES, [wet, shore]);
    // Over water as the Garden lays them (a soft light), at the strongest they are ever drawn.
    const over = shader => draw(size, size, camera, [whole.makeShaderWithChildren([0, seconds, 0, 0, 0], [floor, shore, wet]), shader], kit.BlendMode.SoftLight);
    compare('ripples', over(wholeRipples.makeShaderWithChildren([seconds, 1.5, 2400, 1800, 1], [wet, shore])), over(movingRipples.makeShaderWithChildren([seconds, 1.5], ripplePages)));
    for (const [weather, rain, wind, flash] of [['calm', 0, 0, 0], ['rough', 0.8, 0.6, 0.4]]) {
      // On a phone the stones are missing (makeFloor); the picture must match with and without them.
      for (const stony of [true, false]) {
        compare(`${weather} water ${stony ? 'with' : 'without'} stones`,
          draw(size, size, camera, [whole.makeShaderWithChildren([0, seconds, rain, wind, flash], [floor, shore, wet]), ...(stony ? [stonesOver.makeShaderWithChildren([seconds], [stones, shore, wet])] : [])]),
          draw(size, size, camera, [moving(weather, stony).makeShaderWithChildren(weather === 'calm' ? [seconds] : [seconds, rain, wind, flash], [floor, ...pages, shore, wet, ...(stony ? [stones] : [])])]));
      }
    }
  }
});

test('the resting pages cover everything the camera can show', () => {
  const { GARDEN_WORLD_BOUNDS: garden } = load(path.join(mobile, 'src/components/garden/rendering/gardenWorldBounds.ts'));
  const { RESTING_WATER_BOUNDS: page } = load(path.join(water, 'waterFieldShaders.ts'));
  assert.ok(page.x <= garden.x && page.y <= garden.y && page.x + page.width >= garden.x + garden.width && page.y + page.height >= garden.y + garden.height);
});
