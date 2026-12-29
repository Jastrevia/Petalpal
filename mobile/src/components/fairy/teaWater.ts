// The water of the tea game, worked out for every frame (Skia shaders, as the Garden's water). It bends the painting that
// lies behind it, takes colour by how deep it is (as real tea does), sways when the pot is moved, stays level when the pot
// is tipped, and its colour comes out in wisps while the tea steeps.
// Lengths are pixels of the painted pot (250 × 266) and cup (165 × 131); teaStage.ts places them. 'scene' is the painting in
// its own pixels: a piece says where it stands there ('at', and 'turn' in radians about its middle).
const BASE = `
float sq(float x) { return x * x; }
float hash(float2 p) { p = fract(p * float2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise(float2 p) { float2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1, 0)), f.x), mix(hash(i + float2(0, 1)), hash(i + float2(1, 1)), f.x), f.y); }
float fbm(float2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = float2(0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y) * 2.03 + 7.1; a *= 0.5; } return v; }
// A liquid's skin: q is the place on it (its rim is at length 1). Rings run out from where the water falls in.
float skin(float2 q, float t, float2 drop, float pour, float sway) {
  float r = length(q - drop);
  return pour * (sin(r * 22.0 - t * 14.0) * exp(-r * 2.4) * 0.5 + (noise(q * 7.0 + t * 3.0) - 0.5) * exp(-r * 1.8) * 0.8)
    + (noise(q * 2.6 + float2(t * 0.35, -t * 0.22)) - 0.5) * (0.20 + sway * 1.8);
}
float2 skinLean(float2 q, float t, float2 drop, float pour, float sway) {
  float e = 0.04, h = skin(q, t, drop, pour, sway);
  return float2(skin(q + float2(e, 0), t, drop, pour, sway) - h, skin(q + float2(0, e), t, drop, pour, sway) - h) / e;
}
// Froth: round bubbles of many sizes, packed close; where 'near' is low only a few are left.
float froth(float2 p, float near) {
  float light = 0.0; if (near < 0.03) return 0.0;
  for (int k = 0; k < 2; k++) {
    float2 i = floor(p), f = fract(p); float best = 9.0, own = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float2 g = float2(float(x), float(y)); float2 id = i + g; float2 o = g + 0.5 + 0.42 * (float2(hash(id), hash(id + 5.3)) - 0.5) - f; float d = length(o); if (d < best) { best = d; own = hash(id + 9.1); } }
    float r = 0.22 + 0.26 * own; light += step(1.0 - near, own * 0.98) * smoothstep(r, r - 0.14, best) * (0.45 + 0.55 * smoothstep(r - 0.24, r - 0.04, best)) * (0.62 - 0.14 * float(k)); p = p * 1.9 + 13.7;
  }
  return clamp(light, 0.0, 1.0);
}
float3 through(float3 tea, float depth) { return pow(max(tea, float3(0.012)), float3(depth)); }
`;

/** In the glass pot. steep: how far the colour has come out; lean: the water's slope seen from the pot, in radians. */
export const POT_WATER = `
uniform shader scene;
uniform float2 at; uniform float turn; uniform float flip; uniform float t; uniform float level; uniform float steep; uniform float lean; uniform float sway; uniform float pour; uniform float2 fall;
uniform float3 dye; uniform float3 made; uniform float body; uniform float milk; uniform float foam;
${BASE}
float3 behind(float2 p) { float2 v = p - float2(125.0, 133.0); return scene.eval(at + float2(125.0, 133.0) + float2(flip * (v.x * cos(turn) - v.y * sin(turn)), v.x * sin(turn) + v.y * cos(turn))).rgb; }
half4 main(float2 p) {
  float2 mid = float2(152.0, 194.0), r = float2(87.0, 63.0); float d = length((p - mid) / r), glass = smoothstep(1.0, 0.97, d);
  if (glass <= 0.0 || level <= 0.004) return half4(0);
  float cy = mix(250.0, 172.0, level), across = sqrt(max(0.02, 1.0 - sq((cy - mid.y) / r.y))), x = p.x - mid.x;
  float top = cy + tan(clamp(lean, -0.75, 0.75)) * x + sin(x * 0.055 + t * 6.0) * sway * 5.0 + sin(x * 0.11 - t * 8.0) * sway * 2.0;
  float rx = r.x * across * 0.985, ry = rx * 0.42 * cos(lean); float2 s = float2(x / rx, (p.y - top) / ry); float e = length(s);
  float onTop = smoothstep(1.0 + 0.6 / ry, 1.0 - 0.9 / ry, e), under = smoothstep(-0.6, 0.6, p.y - top), here = max(onTop, under); if (here <= 0.0) return half4(0);
  float thick = sqrt(max(0.0, 1.0 - d * d)), deep = clamp((p.y - top) / 70.0, 0.0, 1.0), opaque = smoothstep(0.86, 0.95, body);
  float2 u = (p - mid) / 86.0;
  // colour leaving the leaves: threads that sink, curl and thin out until the whole pot has taken it
  float2 w = float2(fbm(u * 1.8 + float2(0.0, -t * 0.10)), fbm(u * 1.8 + float2(5.2, t * 0.07 + 1.3))) - 0.5;
  float thread = fbm(float2(u.x * 4.2, u.y * 1.9 - t * 0.16) + 2.4 * w), pool = fbm(u * 1.7 + 1.6 * w.yx + float2(t * 0.04, -t * 0.06));
  float out_ = steep * 1.5 + 0.20 * (0.5 - deep) * (1.0 - steep), dyed = clamp(smoothstep(0.62 - out_ * 0.62, 1.02 - out_ * 0.55, thread * 0.62 + pool * 0.52), 0.0, 1.0) * smoothstep(0.0, 0.10, steep);
  dyed = mix(dyed, 1.0, smoothstep(0.62, 1.0, steep));
  float3 tea = mix(dye, made, smoothstep(0.35, 0.9, steep));
  float cloud = milk * (1.0 - smoothstep(0.55, 1.0, steep)) * smoothstep(0.34, 0.66, fbm(u * 2.0 + 3.0 * w + float2(-t * 0.05, t * 0.07)));
  float bub = 0.0; float3 c;
  // seen through the glass
  float2 bend = (p - mid) * (-0.34 * thick) + 9.0 * w * thick; float3 low = behind(p + bend);
  float web = pow(1.0 - abs(2.0 * fbm(u * 3.0 + w * 1.6 + float2(t * 0.12, -t * 0.08)) - 1.0), 6.0), sun = exp(-(sq((p.x - 196.0) / 42.0) + sq((p.y - 226.0) / 21.0)));
  float3 side = low * float3(0.86, 0.95, 0.94) + float3(0.02, 0.035, 0.035); side += (0.10 + 0.55 * sun) * web * (1.0 - dyed * 0.5);
  float3 steeped = low * through(tea, 0.55 + 1.35 * thick + 0.5 * deep) * 1.25 + tea * (0.10 + 0.20 * thick) + tea * sun * (0.35 + 0.75 * web);
  steeped = mix(steeped, tea * (1.04 - 0.22 * deep - 0.10 * u.x) , opaque); side = mix(side, steeped, dyed);
  side = mix(side, float3(0.97, 0.945, 0.90) * (1.0 - 0.10 * deep), cloud * 0.93);
  side *= 1.0 - 0.26 * smoothstep(0.72, 1.0, d) * (1.0 - 0.6 * sun); side *= 1.0 - 0.22 * exp(-sq((e - 1.0) / 0.09));
  float near = pour * exp(-sq((x / rx - fall.x) * 2.2)) * (1.0 - deep * 0.75) * 0.55; bub = froth(float2(p.x * 0.10, p.y * 0.10 + t * 1.5), near); side = mix(side, float3(1.0), bub * 0.45);
  // its surface, from above
  float2 k = skinLean(s, t, fall, pour, sway); float3 floor_ = behind(p + float2(k.x, k.y * 0.6) * 4.5 + float2(0.0, 7.0));
  float depth = 0.55 + 1.15 * level * sqrt(max(0.0, 1.0 - e * e * 0.9)); float3 up = floor_ * float3(0.88, 0.96, 0.95) + 0.02;
  up += web * 0.13 * (1.0 - dyed); float3 upTea = floor_ * through(tea, depth * 1.35) * 1.25 + tea * 0.20; upTea = mix(upTea, tea * (1.10 - 0.10 * s.x), opaque); up = mix(up, upTea, dyed);
  up = mix(up, float3(0.985, 0.96, 0.915), cloud * 0.93);
  // the bright sky, and dark leaves, lying on it
  float2 m = s * float2(1.3, 1.9) + k * 0.10; float sky = smoothstep(0.40, 0.66, fbm(m + float2(2.0 + t * 0.015, 3.0))); float mirror = 0.09 + 0.36 * sq(clamp(0.5 - 0.5 * s.y, 0.0, 1.0));
  up = mix(up, mix(float3(0.42, 0.55, 0.42), float3(0.97, 0.99, 0.95), sky), mirror * (0.45 + 0.55 * sky));
  float shine = clamp(0.5 - k.x * 0.17 - k.y * 0.21, 0.0, 1.0); up += pow(shine, 6.0) * (0.5 + 0.3 * pour) * smoothstep(0.52, 0.86, shine + 0.10 * pour);
  up += exp(-sq((e - 0.955) / 0.022)) * (0.14 + 0.30 * smoothstep(-0.1, 0.9, s.y)); up *= 1.0 - 0.30 * exp(-sq((e - 1.0) / 0.018));
  float film = max(pour * 0.8 * exp(-length(s - fall) * 2.4), foam * smoothstep(0.45, 1.05, e + 0.45 * (fbm(s * 2.6 + 4.0) - 0.4))); bub = froth(s * float2(10.0, 7.0) + 40.0, film); up = mix(up, mix(float3(1.0, 0.99, 0.96), tea * 0.55 + 0.45, 0.35), bub * 0.72);
  c = mix(side, up, onTop); c = clamp(c, 0.0, 1.0); float a = glass * here; return half4(half3(c * a), a);
}`;

/** The tea in the white cup, seen from above: the cup's ivory shows through it. */
export const CUP_WATER = `
uniform float t; uniform float level; uniform float pour; uniform float2 fall; uniform float3 made; uniform float body; uniform float foam;
${BASE}
half4 main(float2 p) {
  if (level <= 0.01) return half4(0); float inside = smoothstep(1.0, 0.96, length((p - float2(79.5, 29.0)) / float2(53.0, 24.5)));
  float rx = mix(26.0, 48.0, pow(level, 0.7)), cy = mix(45.0, 33.5, level); float2 s = float2((p.x - 79.5) / rx, (p.y - cy) / (rx * 0.42)); float e = length(s);
  float a = smoothstep(1.0, 0.965, e) * inside; if (a <= 0.0) return half4(0);
  float2 k = skinLean(s, t, fall, pour, 0.0); float opaque = smoothstep(0.86, 0.95, body), depth = (0.35 + 1.5 * level) * sqrt(max(0.0, 1.0 - e * e * 0.96));
  float web = pow(1.0 - abs(2.0 * fbm(s * 2.0 + float2(t * 0.10, -t * 0.07) + k * 0.06) - 1.0), 7.0);
  float3 ivory = float3(0.97, 0.94, 0.87) * (1.0 - 0.34 * smoothstep(0.15, 1.05, dot(s, float2(-0.75, -0.66)))) + web * 0.30 * smoothstep(-0.6, 0.7, s.x + s.y);
  float3 c = ivory * through(made, 0.30 + depth * 0.95); c = mix(c, made * (1.10 - 0.24 * smoothstep(0.1, 1.05, dot(s, float2(-0.75, -0.66)))), opaque);
  float2 m = s * float2(1.3, 1.8) + k * 0.12; float sky = smoothstep(0.44, 0.68, fbm(m + float2(1.7, t * 0.02))); c = mix(c, float3(0.97, 0.99, 0.96), sky * (0.10 + 0.26 * sq(clamp(0.5 - 0.5 * s.y, 0.0, 1.0))));
  float shine = clamp(0.5 - k.x * 0.17 - k.y * 0.21, 0.0, 1.0); c += pow(shine, 6.0) * (0.45 + 0.3 * pour) * smoothstep(0.52, 0.86, shine + 0.10 * pour);
  c += exp(-sq((e - 0.93) / 0.03)) * 0.20 * smoothstep(-0.4, 0.9, s.y + s.x * 0.4); c *= 1.0 - 0.22 * exp(-sq((e - 0.99) / 0.03));
  float film = max(pour * 0.75 * exp(-length(s - fall) * 2.2), foam * smoothstep(0.5, 1.05, e + 0.5 * (fbm(s * 2.4 + 4.0) - 0.4))); c = mix(c, mix(float3(1.0, 0.99, 0.96), made * 0.55 + 0.45, 0.35), froth(s * float2(8.0, 5.4) + 40.0, film) * 0.7);
  return half4(half3(clamp(c, 0.0, 1.0) * a), a);
}`;

/** A cold drink in the tall glass (92 × 167), seen from the side and a little from above. */
export const GLASS_WATER = `
uniform shader scene;
uniform float2 at; uniform float t; uniform float level; uniform float pour; uniform float3 made; uniform float body; uniform float foam;
${BASE}
float wall(float y) { return mix(40.0, 30.0, clamp((y - 18.0) / 122.0, 0.0, 1.0)); }
half4 main(float2 p) {
  if (level <= 0.01) return half4(0); float x = p.x - 46.0, top = 136.0 - 98.0 * level, half_ = wall(p.y), rx = wall(top) * 0.97, ry = rx * 0.34;
  float2 s = float2(x / rx, (p.y - top) / ry); float e = length(s), n = x / half_, onTop = smoothstep(1.03, 0.97, e);
  float low = 137.0 + 9.0 * sqrt(max(0.0, 1.0 - n * n)), side = smoothstep(1.0, 0.965, abs(n)) * smoothstep(-0.6, 0.6, p.y - top) * smoothstep(low + 0.7, low - 0.7, p.y), a = max(onTop, side); if (a <= 0.0) return half4(0);
  float opaque = smoothstep(0.86, 0.95, body), thick = sqrt(max(0.0, 1.0 - n * n)), deep = clamp((p.y - top) / 100.0, 0.0, 1.0); float2 w = float2(fbm(p * 0.045 + float2(0.0, -t * 0.10)), fbm(p * 0.045 + float2(5.0, t * 0.08))) - 0.5;
  float3 far = scene.eval(at + p + float2(-n * 26.0 * thick, 0.0) + w * 16.0).rgb, tea = made * (1.0 + 0.10 * w.x);
  float web = pow(1.0 - abs(2.0 * fbm(p * 0.05 + w * 1.5 + float2(t * 0.10, -t * 0.08)) - 1.0), 6.0), sun = exp(-(sq((n - 0.45) / 0.34) + sq((deep - 0.72) / 0.30)));
  float3 c = far * through(tea, 0.35 + 1.05 * thick) * 1.22 + tea * (0.16 + 0.22 * thick) + tea * sun * (0.30 + 0.7 * web); c = mix(c, tea * (1.06 - 0.16 * deep - 0.12 * n), opaque); c *= 1.0 - 0.28 * smoothstep(0.70, 1.0, abs(n)); c *= 1.0 - 0.16 * exp(-sq((e - 1.0) / 0.10));
  float rise = froth(float2(p.x * 0.16, p.y * 0.16 + t * 1.3), pour * 0.5 * (1.0 - deep)); c = mix(c, float3(1.0), rise * 0.4);
  float2 k = skinLean(s, t, float2(0.05, 0.0), pour, 0.0); float3 up = scene.eval(at + p + k * 4.0 + float2(0.0, 6.0)).rgb * through(tea, 1.1) * 1.2 + tea * 0.26; up = mix(up, tea * (1.12 - 0.08 * s.x), opaque);
  float sky = smoothstep(0.42, 0.68, fbm(s * float2(1.3, 1.8) + k * 0.1 + float2(4.0, t * 0.02))); up = mix(up, float3(0.97, 0.99, 0.96), sky * (0.10 + 0.24 * sq(clamp(0.5 - 0.5 * s.y, 0.0, 1.0))));
  up += exp(-sq((e - 0.94) / 0.035)) * 0.26 * smoothstep(-0.3, 0.9, s.y); float film = max(pour * 0.8 * exp(-length(s) * 2.2), foam * smoothstep(0.35, 1.05, e + 0.5 * (fbm(s * 2.4 + 4.0) - 0.4))); up = mix(up, mix(float3(1.0, 0.99, 0.96), made * 0.55 + 0.45, 0.35), froth(s * float2(7.0, 3.6) + 40.0, film) * 0.72);
  c = clamp(mix(c, up, onTop), 0.0, 1.0); return half4(half3(c * a), a);
}`;

/** Water falling from a spout, 'from' to 'to', all in the painting's pixels ('at' is the canvas's corner); seen between 'tail' and 'head' (0 at the spout, 1 below). */
export const STREAM = `
uniform shader scene;
uniform float2 at; uniform float t; uniform float2 from; uniform float2 to; uniform float head; uniform float tail; uniform float wide; uniform float3 tint; uniform float body; uniform float powder;
${BASE}
half4 main(float2 xy) {
  float2 p = xy + at; float drop = max(1.0, to.y - from.y), v = (p.y - from.y) / drop; float3 c = float3(0); float a = 0.0;
  if (powder > 0.5) { // matcha: fine grains, and the dust around them
    if (v < 0.0 || v > 1.0 || v > head || v < tail) return half4(0);
    float x = (p.x - mix(from.x, to.x, sqrt(v))) / (wide * (0.7 + 0.8 * v)), fallen = v * drop / wide * 1.3 - t * 11.0;
    float grain = smoothstep(0.50, 0.72, noise(float2(x * 7.0, fallen * 3.2)) * 0.6 + noise(float2(x * 17.0, fallen * 8.0)) * 0.5), dust = fbm(float2(x * 1.6, fallen * 0.5)) * 0.42;
    a = clamp(grain * 0.95 + dust, 0.0, 1.0) * smoothstep(1.0, 0.35, abs(x)); c = tint * (0.82 + 0.45 * noise(float2(x * 9.0, fallen * 5.0)));
    return half4(half3(c * a), a);
  }
  if (v > -0.02 && v < 1.01) {
    float f = sqrt(clamp(v, 0.0, 1.0)), run = v * drop / wide - t * 17.0 * (0.7 + 0.5 * v);
    float mid = mix(from.x, to.x, f) + (noise(float2(run * 0.16, 1.0)) - 0.5) * wide * 0.50 * v;
    float half_ = wide * mix(0.52, 0.30, f) * (0.80 + 0.42 * noise(float2(run * 0.22, 5.0)) + 0.10 * sin(run * 1.1));
    // a sheet as it leaves, a rope lower down, beads at both ends
    float ends = smoothstep(head + 0.02, head - 0.10, v) * smoothstep(tail - 0.02, tail + 0.12, v); half_ *= mix(0.35 + 0.65 * step(0.45, noise(float2(run * 0.22, 9.0))), 1.0, ends) * step(tail - 0.06, v) * step(v, head + 0.05);
    float n = (p.x - mid) / max(0.01, half_), in_ = smoothstep(1.0, 1.0 - 1.2 / max(1.3, half_), abs(n)); 
    float lens = sqrt(max(0.0, 1.0 - n * n)), twist = noise(float2(n * 1.6 + run * 0.20, run * 0.34)), fine = noise(float2(n * 3.4 - run * 0.25, run * 0.75));
    float3 far = scene.eval(p + float2(-n * wide * 1.5 + (twist - 0.5) * wide * 1.6, (twist - 0.5) * wide * 1.4)).rgb;
    c = mix(far * through(tint, 0.35 + 0.85 * lens) * 1.12 + tint * 0.12, tint * (0.86 + 0.18 * lens - 0.10 * n), body);
    c *= 1.0 - 0.42 * smoothstep(0.55, 1.0, abs(n)) * (1.0 - body * 0.55); // its edges turn the light away
    c += exp(-sq((n + 0.40 + (twist - 0.5) * 0.5) / 0.15)) * (0.35 + 0.65 * fine) * 0.85 + smoothstep(0.66, 0.84, fine) * 0.32 * lens + exp(-sq((n - 0.52) / 0.10)) * 0.22 * twist;
    a = in_ * 0.98;
  }
  // drops thrown up where it lands
  if (head > 0.97 && tail < 0.9) for (int i = 0; i < 7; i++) {
    float life = fract(t * 1.7 + float(i) * 0.143), turn = floor(t * 1.7 + float(i) * 0.143) + float(i) * 17.0;
    float2 there = to + float2((hash(float2(turn, 1.0)) - 0.5) * wide * 6.0 * life, (-4.2 * life * (0.6 + 0.6 * hash(float2(turn, 2.0))) + 5.0 * life * life) * wide * 1.4);
    float size = wide * 0.17 * (0.5 + hash(float2(turn, 3.0))) * (1.0 - life * 0.6), d = length(p - there), drop_ = smoothstep(size, size * 0.6, d);
    c = mix(c, mix(scene.eval(p + (p - there) * -3.0).rgb * tint * 1.1, tint, body) + 0.75 * smoothstep(size * 0.55, 0.0, length(p - there + size * 0.35)), drop_); a = max(a, drop_ * 0.92);
  }
  c = clamp(c, 0.0, 1.0); return half4(half3(c * a), a);
}`;

/** Steam, thinning as it rises. */
export const STEAM = `
uniform float2 size; uniform float t; uniform float heat;
${BASE}
half4 main(float2 xy) {
  float2 q = xy / size; float up = 1.0 - q.y; float2 u = float2((q.x - 0.5) * (1.7 - up * 0.7), q.y * 1.7 + t * 0.22);
  float bend = (fbm(u * 1.6 + 3.0) - 0.5) * 1.1 * up; float n = fbm(float2((u.x + bend) * 3.2, u.y * 1.5) + 0.8 * fbm(u * 2.4 - t * 0.05));
  float a = smoothstep(0.46, 0.86, n) * smoothstep(0.5, 0.12, abs(q.x - 0.5 + bend * 0.16)) * smoothstep(0.0, 0.16, up) * smoothstep(1.0, 0.35, up) * heat * 0.62;
  return half4(half3(a), a);
}`;
