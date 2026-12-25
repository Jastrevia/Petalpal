import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';

// The patched web player (patches/@shopify+react-native-skia) copies a paint only when something changes it, applies
// opacity without a copy, and makes a blur, filter or picture shader once when nothing in it is animated. That must
// never show: every scene here is also replayed with nothing shared and nothing kept, and compared pixel by pixel.
const require = createRequire(import.meta.url), ts = require('typescript');
const lib = path.join(path.dirname(fs.realpathSync(require.resolve('@shopify/react-native-skia/package.json'))), 'lib/module');
const kit = await require('canvaskit-wasm/bin/full/canvaskit.js')({ locateFile: file => path.join(path.dirname(require.resolve('canvaskit-wasm/bin/full/canvaskit.js')), file) });
const modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file).exports;
  const module = { exports: {} }; modules.set(file, module);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, allowJs: true } }).outputText;
  new Function('require', 'module', 'exports', code)(id => {
    if (!id.startsWith('.')) return id === 'react-native' ? { Platform: { OS: 'web' } } : require(id);
    const at = path.resolve(path.dirname(file), id);
    return load([`${at}.web.js`, `${at}.js`, `${at}/index.web.js`, `${at}/index.js`].find(name => fs.existsSync(name)));
  }, module, module.exports);
  return module.exports;
}
const Skia = load(`${lib}/skia/web/JsiSkia.js`).JsiSkApi(kit), { replay } = load(`${lib}/sksg/Recorder/Player.js`);
const { createDrawingContext } = load(`${lib}/sksg/Recorder/DrawingContext.js`), { CommandType: C } = load(`${lib}/sksg/Recorder/Core.js`);
const { NodeType } = load(`${lib}/dom/types/index.js`);

const SIZE = 120;
function pixels(commands, pool, plain) {
  const recorder = Skia.PictureRecorder(), context = createDrawingContext(Skia, pool, recorder.beginRecording());
  if (plain) {
    const { savePaint } = context;
    context.savePaint = () => { savePaint(); context.ownPaint(); };
    commands = commands.map(({ made: _made, ...command }) => command);
  }
  replay(context, commands);
  const picture = recorder.finishRecordingAsPicture(), surface = kit.MakeSurface(SIZE, SIZE), canvas = surface.getCanvas();
  canvas.clear(kit.TRANSPARENT); canvas.drawPicture(picture.ref);
  const image = surface.makeImageSnapshot(), info = { ...image.getImageInfo(), colorSpace: kit.ColorSpace.SRGB };
  const read = Buffer.from(image.readPixels(0, 0, info));
  image.delete(); surface.delete(); picture.ref.delete();
  return read;
}

test('sharing paints and keeping what is not animated never changes a picture', () => {
  let seed = 7;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const pick = list => list[Math.floor(random() * list.length)];
  const box = () => ({ x: random() * 80, y: random() * 80, width: 10 + random() * 60, height: 10 + random() * 60 });
  const art = kit.MakeSurface(40, 30), brush = new kit.Paint(); art.getCanvas().clear(kit.Color(20, 120, 200, .7));
  brush.setColor(kit.Color(250, 200, 20, 1)); art.getCanvas().drawCircle(15, 15, 10, brush);
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(art.makeImageSnapshot().encodeToBytes()));
  // Some props move: their value is read at every replay.
  const moving = command => {
    const key = pick(Object.keys(command.props));
    if (random() > .35 || !key || ['image', 'tx', 'ty', 'fit'].includes(key)) return command;
    const { [key]: value, ...props } = command.props;
    return { ...command, props, animatedProps: { [key]: { value } } };
  };
  const paint = () => ({ ...(random() < .5 && { opacity: random() }), ...(random() < .4 && { color: pick(['red', '#40a0ffcc', 'rgba(10,200,90,0.4)', 'black']) }),
    ...(random() < .2 && { blendMode: pick(['multiply', 'screen', 'plus', 'dstIn']) }), ...(random() < .2 && { style: 'stroke', strokeWidth: 1 + random() * 6 }) });
  let kept = 0;
  for (let round = 0; round < 60; round++) {
    const scene = [];
    const draw = () => scene.push(moving(pick([
      () => ({ type: C.DrawCircle, props: { cx: random() * 100, cy: random() * 100, r: 4 + random() * 30 } }),
      () => ({ type: C.DrawRect, props: box() }), () => ({ type: C.DrawOval, props: box() }),
      () => ({ type: C.DrawImage, props: { image, ...box(), fit: 'fill' } }),
    ])()));
    const group = depth => {
      const props = paint(), changes = Object.keys(props).length > 0;
      scene.push({ type: C.SaveCTM, props: { transform: [{ translateX: random() * 20 }, { rotate: random() }] } });
      if (changes) {
        scene.push(moving({ type: C.SavePaint, props, standalone: false }));
        if (random() < .3) scene.push(moving({ type: C.PushBlurMaskFilter, props: { blur: 1 + random() * 5, style: 'normal', respectCTM: true } }));
        if (random() < .3) scene.push(moving({ type: C.PushColorFilter, colorFilterType: NodeType.MatrixColorFilter, props: { matrix: [random(), 0, 0, 0, .1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0] } }));
        if (random() < .3) scene.push(moving({ type: C.PushShader, shaderType: NodeType.ImageShader, children: 0, props: { image, tx: 'repeat', ty: 'clamp', fit: 'fill', rect: box() } }));
        scene.push({ type: C.MaterializePaint, props: {} });
      }
      if (random() < .15) scene.push({ type: C.SavePaint, props: { ...paint(), color: 'red' }, standalone: true }, { type: C.RestorePaintDeclaration, props: {} });
      for (let i = 0; i < 1 + Math.floor(random() * 3); i++) { if (depth < 4 && random() < .5) group(depth + 1); else draw(); }
      if (changes) scene.push({ type: C.RestorePaint, props: {} });
      scene.push({ type: C.RestoreCTM, props: {} });
    };
    for (let i = 0; i < 4; i++) group(0);
    const pool = [], plain = pixels(scene, [], true);
    for (let frame = 0; frame < 3; frame++) assert.ok(pixels(scene, pool, false).equals(plain), `scene ${round}, frame ${frame}`);
    kept += scene.filter(command => command.made).length;
  }
  assert.ok(kept > 20, 'blurs, filters and picture shaders were kept between frames');
});
