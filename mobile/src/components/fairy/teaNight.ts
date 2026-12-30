// The tea table after dark (owner, 2026-12-29), at the same hours as the Garden. Nothing is painted twice: the day's painting is
// lit again. MOONLIGHT is a map of light the whole scene is multiplied by, dim and blue, with warm pools round the lamp and the
// cabinet and a soft one round the Fairy; NIGHT_GLOW, the moon on the lake, and the fireflies are added on top. Each is drawn only
// where it shines: worked out for every pixel of the screen, the two of them took half of the graphics time of a frame.
// Positions are the painting's own pixels. `lamp`, `box` and `night` go from 0 to 1.
const POOL = `
float pool(float2 p, float2 at, float2 size) { float2 d = (p - at) / size; return 1.0 / (1.0 + dot(d, d) * dot(d, d)); }
`;
export const MOONLIGHT = `
uniform float t; uniform float night; uniform float lamp; uniform float box; uniform float2 bud; uniform float2 stand; uniform float2 her; uniform float4 cabinet;
${POOL}
half4 main(float2 p) {
  float3 light = float3(0.19, 0.27, 0.54);
  light += float3(0.11, 0.17, 0.26) * pool(p, float2(560.0, 330.0), float2(620.0, 330.0));
  float3 warm = float3(1.0, 0.66, 0.36);
  light += float3(0.74, 0.50, 0.26) * pool(p, cabinet.xy + cabinet.zw * float2(0.5, 0.40), cabinet.zw * float2(0.47, 0.42));
  light += float3(0.34, 0.27, 0.36) * pool(p, her, float2(230.0, 300.0));
  float flame = lamp * (0.94 + 0.04 * sin(t * 2.1) + 0.02 * sin(t * 5.3));
  light += warm * flame * (0.62 * pool(p, bud + float2(120.0, 60.0), float2(560.0, 330.0)) + 0.42 * pool(p, bud, float2(170.0, 170.0)));
  light += float3(0.22, 0.24, 0.42) * box * pool(p, stand - float2(0.0, 50.0), float2(130.0, 130.0));
  return half4(half3(mix(float3(1.0), min(light, float3(1.12, 1.04, 0.98)), night)), 1.0);
}`;
export const NIGHT_GLOW = `
uniform shader scene; uniform float t; uniform float night; uniform float2 moon; uniform float4 cabinet; uniform float2 her;
half4 main(float2 p) {
  float3 day = float3(scene.eval(p).rgb);
  // Only the lake is this blue-green: the moon lies on its light strokes, broken up by the ripples.
  float water = smoothstep(0.10, 0.26, min(day.g, day.b) - day.r) * smoothstep(0.30, 0.60, day.b);
  // Not over what stands in front of it.
  float2 c = (p - cabinet.xy) / cabinet.zw, h = (p - her) / float2(190.0, 330.0);
  water *= 1.0 - smoothstep(0.02, 0.07, c.x) * smoothstep(0.98, 0.93, c.x) * smoothstep(-0.02, 0.04, c.y) * smoothstep(1.02, 0.94, c.y);
  water *= smoothstep(0.85, 1.15, length(h));
  float bright = smoothstep(0.50, 0.86, dot(day, float3(0.2, 0.5, 0.3)));
  float path = exp(-pow((p.x - moon.x) / (90.0 + abs(p.y - moon.y) * 0.35), 2.0));
  float ripple = 0.6 + 0.4 * sin(p.y * 0.21 + sin(p.x * 0.045 + t * 0.7) * 2.2 + t * 1.3);
  float3 sum = float3(0.80, 0.86, 1.0) * water * (path * (0.16 + 0.62 * bright) * ripple + 0.10 * bright);
  return half4(half3(min(sum * night, float3(1.0))), 0.0);
}`;
/** Below this line of the painting there is no lake, in either painting. */
export const LAKE_ENDS = 640;
/** One firefly, in a square of FIREFLY_REACH to each side: past it, its light is less than half a step of a screen's colour. */
export const FIREFLY = `
uniform float wink;
half4 main(float2 p) { float d = length(p); return half4(half3(min(float3(1.0, 0.86, 0.42) * wink * (exp(-d * d / 26.0) + 0.42 * exp(-d / 20.0)), float3(1.0))), 0.0); }`;
export const FIREFLY_REACH = 112;
const part = (value: number) => value - Math.floor(value);
export const FIREFLIES = Array.from({ length: 11 }, (_, n) => {
  const a = part(Math.sin(n * 12.9898 + 4.1) * 43758.5453), b = part(Math.sin(n * 78.233 + 1.7) * 12543.1234);
  return { x: 40 + 1020 * part(n * .618 + a * .1), y: 150 + 1090 * b, goX: .21 + a * .16, goY: .17 + b * .15, fromX: n * 2.1, fromY: n, wink: .7 + a * .6, winkFrom: n * 1.9 };
});
