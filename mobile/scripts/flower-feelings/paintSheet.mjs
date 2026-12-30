// Paints assets/garden/flower-feelings/sheet.webp: every small thing the flowers' feelings are made of, on one sheet, so the
// Garden draws them all at once (FlowerFeelings.tsx). Run in mobile/: node scripts/flower-feelings/paintSheet.mjs
// (needs cwebp). The cells are listed in src/components/garden/planting/feelingSheet.json, read by both.
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..'), require = createRequire(path.join(root, 'package.json'));
const { size: [W, H], cells } = JSON.parse(fs.readFileSync(path.join(root, 'src/components/garden/planting/feelingSheet.json'), 'utf8'));
const kit = await require('canvaskit-wasm/bin/canvaskit.js')({ locateFile: file => path.join(path.dirname(require.resolve('canvaskit-wasm/bin/canvaskit.js')), file) });
const SCALE = 4, TAU = Math.PI * 2;
const canvas = kit.MakeCanvas(W * SCALE, H * SCALE), c = canvas.getContext('2d');
c.scale(SCALE, SCALE);
const rnd = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const rgba = (rgb, a) => `rgba(${rgb},${a})`;
// This canvas places a gradient by the canvas's scale and then scales it once more, so it is asked for it unscaled.
const stops = (gradient, list) => {
  const shade = Object.keys(gradient).find(key => typeof gradient[key] === 'function' && gradient[key].length === 1);
  if (shade && !gradient.fixed) { const make = gradient[shade]; gradient[shade] = () => make.call(gradient, [1, 0, 0, 0, 1, 0, 0, 0, 1]); gradient.fixed = true; }
  for (const [at, color] of list) gradient.addColorStop(at, color);
  return gradient;
};
/** Paint one cell with 0,0 in its middle, and nothing outside it. */
function cell(name, paint) {
  const [x, y, w, h] = cells[name];
  c.save(); c.beginPath(); c.rect(x + .5, y + .5, w - 1, h - 1); c.clip(); c.translate(x + w / 2, y + h / 2); paint(w, h); c.restore();
}
const glow = (r, list) => { c.fillStyle = stops(c.createRadialGradient(0, 0, 0, 0, 0, r), list); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); };
const mote = rgb => () => glow(30, [[0, 'rgba(255,255,248,1)'], [.2, 'rgba(255,250,225,1)'], [.33, rgba(rgb, .92)], [.56, rgba(rgb, .36)], [1, rgba(rgb, 0)]]);
for (const [name, rgb] of Object.entries({ gold: '255,206,110', dust: '248,214,140', ember: '255,120,62' })) cell(name, mote(rgb));
cell('flake', () => glow(29, [[0, 'rgba(255,255,255,1)'], [.35, 'rgba(246,250,255,.86)'], [1, 'rgba(230,240,255,0)']]));
cell('halo', () => glow(62, [[0, 'rgba(255,246,214,.62)'], [.35, 'rgba(244,238,216,.26)'], [1, 'rgba(226,232,246,0)']]));
function star(r) {
  glow(r * .56, [[0, 'rgba(255,240,190,.92)'], [1, 'rgba(255,226,150,0)']]);
  for (const angle of [0, Math.PI / 2]) {
    c.save(); c.rotate(angle);
    c.fillStyle = stops(c.createLinearGradient(-r, 0, r, 0), [[0, 'rgba(255,250,225,0)'], [.5, '#fffdf2'], [1, 'rgba(255,250,225,0)']]);
    const k = r / 46;
    c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(-4 * k, -k, 0, -3.6 * k); c.quadraticCurveTo(4 * k, -k, r, 0);
    c.quadraticCurveTo(4 * k, k, 0, 3.6 * k); c.quadraticCurveTo(-4 * k, k, -r, 0); c.fill(); c.restore();
  }
}
cell('star', () => star(30));
cell('moon', () => {
  c.rotate(-.42); c.scale(.96, .96);
  // The crescent as one outline: the full disc's edge, then back along the shadow's.
  const R = 60, dx = 25, dy = -6.5, r = 51.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  const m = Math.acos((R * R + d * d - r * r) / (2 * R * d)), n = Math.acos((r * r + d * d - R * R) / (2 * r * d));
  const outline = () => { c.beginPath(); c.arc(0, 0, R, a + m, a - m + TAU); c.arc(dx, dy, r, a + Math.PI + n, a + Math.PI - n, true); c.closePath(); };
  outline(); c.fillStyle = stops(c.createLinearGradient(-60, -40, 20, 60), [[0, '#FFFDF2'], [.5, '#F7EBC9'], [1, '#E3CFA0']]); c.fill();
  c.save(); outline(); c.clip();
  for (let j = 0; j < 26; j++) {
    const at = 1.7 + rnd(j) * 2.9, q = 42 + rnd(j + 50) * 16;
    c.fillStyle = j % 2 ? 'rgba(255,255,250,.22)' : 'rgba(205,190,160,.2)';
    c.beginPath(); c.arc(Math.cos(at) * q, Math.sin(at) * q, 3 + rnd(j + 9) * 7, 0, TAU); c.fill();
  }
  c.restore();
});
for (const [name, light, middle, deep] of [['petal', '#FBE3E2', '#EDA9AF', '#CF7F8B'], ['pale', '#FFFFFF', '#DCE6F6', '#A9BBDC']]) cell(name, () => {
  c.fillStyle = stops(c.createLinearGradient(0, -22, 0, 22), [[0, light], [.6, middle], [1, deep]]);
  c.scale(1.35, 1.35); c.beginPath(); c.moveTo(0, 18); c.bezierCurveTo(-15, 8, -13, -15, -2, -17); c.lineTo(0, -13); c.lineTo(2, -17); c.bezierCurveTo(13, -15, 15, 8, 0, 18); c.fill();
  c.strokeStyle = 'rgba(255,250,248,.55)'; c.lineWidth = .8; c.beginPath(); c.moveTo(0, 15); c.quadraticCurveTo(-1, 0, 0, -11); c.stroke();
});
// A short length of glowing thread; laid end to end they make one line.
cell('thread', (w) => { for (const [line, a] of [[13, .10], [8, .22], [4.4, .95]]) { c.strokeStyle = `rgba(255,214,150,${a})`; c.lineWidth = line; c.lineCap = 'round'; c.beginPath(); c.moveTo(-w / 2 + 10, 0); c.lineTo(w / 2 - 10, 0); c.stroke(); } });
// A puff of grey dust.
cell('smut', () => { for (const [x, y, r] of [[-9, 3, 17], [8, -4, 19], [2, 9, 14], [-3, -9, 13]]) { c.save(); c.translate(x, y); glow(r, [[0, 'rgba(104,98,112,.62)'], [.5, 'rgba(112,106,118,.34)'], [1, 'rgba(120,114,126,0)']]); c.restore(); } });
cell('bubble', () => {
  c.scale(.72, .72);
  c.fillStyle = stops(c.createRadialGradient(-6, -8, 6, 0, 0, 42), [[0, 'rgba(255,255,255,.05)'], [.68, 'rgba(215,240,250,.16)'], [.84, 'rgba(246,190,222,.55)'], [.93, 'rgba(170,226,240,.78)'], [1, 'rgba(255,244,200,.12)']]);
  c.beginPath(); c.arc(0, 0, 42, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.88)'; c.lineCap = 'round'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 31, 3.5, 4.4); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.82)'; c.beginPath(); c.arc(18, 20, 3.4, 0, TAU); c.fill();
});
cell('bow', (w, h) => {
  ['236,140,140', '244,186,124', '246,226,146', '168,214,160', '146,196,226', '180,166,222'].forEach((rgb, j) => {
    const r = 116 - j * 5.2;
    // Taller than wide, so it stands over the flower.
    c.save(); c.translate(0, h / 2 - 2); c.scale(1, 1.55); c.strokeStyle = rgba(rgb, .3);
    for (const line of [7.4, 5, 2.8]) { c.lineWidth = line; c.beginPath(); c.arc(0, 0, r, Math.PI, TAU); c.stroke(); }
    c.restore();
  });
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = stops(c.createLinearGradient(0, -h / 2, 0, h / 2), [[0, '#000'], [.55, 'rgba(0,0,0,.88)'], [.98, 'rgba(0,0,0,0)']]); c.fillRect(-w / 2, -h / 2, w, h);
  c.globalCompositeOperation = 'source-over';
});
cell('fog', () => { c.scale(1, .47); glow(62, [[0, 'rgba(226,236,240,.62)'], [.5, 'rgba(226,236,240,.25)'], [1, 'rgba(226,236,240,0)']]); });
cell('shade', () => { c.scale(1, .74); glow(62, [[0, 'rgba(48,38,104,.84)'], [.5, 'rgba(56,48,118,.46)'], [1, 'rgba(64,58,130,0)']]); });
// A small paper sky lantern, lit from below.
cell('lantern', () => {
  c.save(); c.translate(0, 4); glow(31, [[0, 'rgba(255,190,96,.55)'], [1, 'rgba(255,180,90,0)']]); c.restore();
  c.beginPath(); c.moveTo(-12, 19); c.bezierCurveTo(-17, 6, -18, -10, -12, -18); c.quadraticCurveTo(0, -25, 12, -18); c.bezierCurveTo(18, -10, 17, 6, 12, 19); c.closePath();
  c.fillStyle = stops(c.createLinearGradient(0, -22, 0, 20), [[0, '#E9925A'], [.45, '#F9BE74'], [.8, '#FFE7A8'], [1, '#FFF8DC']]); c.fill();
  c.strokeStyle = 'rgba(190,96,48,.35)'; c.lineWidth = .9;
  for (const q of [-.5, 0, .5]) { c.beginPath(); c.moveTo(q * 18, -20 + Math.abs(q) * 3); c.quadraticCurveTo(q * 34, -2, q * 22, 19); c.stroke(); }
  c.strokeStyle = 'rgba(150,84,44,.8)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-12, 19.4); c.quadraticCurveTo(0, 21.6, 12, 19.4); c.stroke();
});
cell('feather', (w) => {
  // Lying along x, quill to the right; soft barbs, one side fuller.
  const spine = p => [-w / 2 + 16 + p * (w - 21), Math.sin(p * 2.6) * -7 + 4];
  c.lineCap = 'round';
  for (const side of [-1, 1]) for (let j = 0; j < 74; j++) {
    const p = .02 + j / 74 * .8, [x, y] = spine(p), long = Math.sin(Math.PI * Math.min(1, (p + .1) / .98)) ** .7 * (side < 0 ? 15 : 11) * (.93 + rnd(j + side) * .1);
    c.strokeStyle = j % 3 ? 'rgba(238,243,252,.62)' : 'rgba(176,194,226,.55)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - long * .35, y + side * long * .7, x - long * .95, y + side * long); c.stroke();
  }
  c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 1.5; c.beginPath(); for (let j = 0; j <= 30; j++) { const [x, y] = spine(j / 30); j ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
});
// A clear veil: hardly there in the middle, a thin shine at the rim.
cell('dome', () => {
  glow(85, [[0, 'rgba(200,240,236,.03)'], [.72, 'rgba(196,238,236,.12)'], [.86, 'rgba(190,236,238,.34)'], [.94, 'rgba(240,252,248,.85)'], [.965, 'rgba(255,240,206,.7)'], [1, 'rgba(255,240,206,0)']]);
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineCap = 'round'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 70, 3.6, 4.5); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 70, .0, .32); c.stroke();
  // It melts into the grass.
  c.globalCompositeOperation = 'destination-in'; c.fillStyle = stops(c.createLinearGradient(0, 0, 0, 80), [[.25, '#000'], [.82, 'rgba(0,0,0,0)']]); c.fillRect(-88, -88, 176, 176); c.globalCompositeOperation = 'source-over';
});
// The sun of joy is a watercolour (sun.png, black taken out), in its own warm light.
const sun = canvas.decodeImage(fs.readFileSync(new URL('sun.png', import.meta.url)));
cell('sun', () => { glow(87, [[0, 'rgba(255,196,96,.7)'], [.45, 'rgba(255,190,92,.42)'], [.7, 'rgba(255,186,96,.15)'], [1, 'rgba(255,184,100,0)']]); c.drawImage(sun, -76, -76, 152, 152); });
const burst = (rgb, other) => () => {
  for (let j = 0; j < 14; j++) {
    const a = j * TAU / 14 + .2, r = j % 2 ? 54 : 41;
    c.save(); c.translate(Math.cos(a) * r, Math.sin(a) * r);
    const tint = j % 2 ? rgb : other; glow(8.5, [[0, 'rgba(255,255,244,1)'], [.24, 'rgba(255,248,222,1)'], [.42, rgba(tint, .85)], [1, rgba(tint, 0)]]); c.restore();
    c.strokeStyle = rgba(tint, .3); c.lineWidth = 1; c.lineCap = 'round'; c.beginPath(); c.moveTo(Math.cos(a) * r * .55, Math.sin(a) * r * .55); c.lineTo(Math.cos(a) * r * .9, Math.sin(a) * r * .9); c.stroke();
  }
};
cell('burstGold', burst('255,206,110', '255,232,170')); cell('burstEmber', burst('255,128,70', '255,196,110'));
for (const [name, top, bottom] of [['auroraGreen', '120,226,190', '132,196,236'], ['auroraBlue', '132,196,236', '190,158,232'], ['auroraViolet', '190,158,232', '240,168,206']]) cell(name, (w, h) => {
  c.fillStyle = stops(c.createLinearGradient(0, -h / 2, 0, h / 2), [[.02, rgba(top, 0)], [.22, rgba(top, .85)], [.5, rgba(bottom, .42)], [.97, rgba(bottom, 0)]]); c.fillRect(-w / 2, -h / 2, w, h);
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = stops(c.createLinearGradient(-w / 2, 0, w / 2, 0), [[.02, 'rgba(0,0,0,0)'], [.25, 'rgba(0,0,0,.45)'], [.5, '#000'], [.75, 'rgba(0,0,0,.45)'], [.98, 'rgba(0,0,0,0)']]); c.fillRect(-w / 2, -h / 2, w, h);
  c.globalCompositeOperation = 'source-over';
});
cell('meteor', (w) => {
  const head = -w / 2 + 15;
  c.fillStyle = stops(c.createLinearGradient(head, 0, w / 2, 0), [[0, 'rgba(255,250,222,.95)'], [.3, 'rgba(255,236,186,.5)'], [1, 'rgba(255,226,160,0)']]);
  c.beginPath(); c.moveTo(head, -2.1); c.quadraticCurveTo(0, -1.6, w / 2 - 2, 0); c.quadraticCurveTo(0, 1.6, head, 2.1); c.closePath(); c.fill();
  c.translate(head, 0); star(14);
});
cell('rain', (w, h) => { c.strokeStyle = stops(c.createLinearGradient(0, -h / 2, 0, h / 2), [[.05, 'rgba(196,224,244,0)'], [.45, 'rgba(214,234,248,.9)'], [.93, 'rgba(246,252,255,1)']]); c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -h / 2 + 4); c.lineTo(0, h / 2 - 5); c.stroke(); });
cell('ring', () => { c.scale(1, .34); for (const [r, a] of [[28, .85], [20, .3]]) { c.strokeStyle = `rgba(232,245,250,${a})`; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); } });

const image = canvas.toDataURL('image/png'), work = fs.mkdtempSync(path.join(os.tmpdir(), 'feelings-')), png = path.join(work, 'sheet.png');
fs.writeFileSync(png, Buffer.from(image.split(',')[1], 'base64'));
const out = path.join(root, 'assets/garden/flower-feelings/sheet.webp');
execFileSync('cwebp', ['-quiet', '-q', '92', '-alpha_q', '100', '-m', '6', '-resize', String(W * 2), String(H * 2), png, '-o', out]);
fs.rmSync(work, { recursive: true });
console.log(path.relative(root, out), W * 2, H * 2, fs.statSync(out).size);
process.exit(0);
