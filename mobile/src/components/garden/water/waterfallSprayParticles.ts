// The spray's shader (WaterfallV2Spray.tsx) works out where every droplet is again in every pixel. Android phones work
// the droplets out once a frame here and the pixels only look at the ones near them. Same droplets, same paths.
type Emitter = { originX: number; originY: number; power: number; direction: number; seed: number };
const fract = (v: number) => { 'worklet'; return v - Math.floor(v); };
const smooth = (a: number, b: number, v: number) => { 'worklet'; const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => { 'worklet'; return a + (b - a) * t; };
export const sprayRandom = (n: number, seed: number) => { 'worklet'; return fract(Math.sin(n * 127.1 + seed * 17.17) * 43758.5453); };

export const isBottomSplash = (e: Emitter) => { 'worklet'; return e.originY > 1400; };
export function splashParticles(e: Emitter, seconds: number, random: (n: number, seed: number) => number) {
  'worklet';
  const bursts: number[] = [], splits: number[] = [], pools: number[] = [], rand = (n: number) => random(n, e.seed);
  for (let n = 0; n < 9; n++) {
    const duration = 1.35 + 0.42 * rand(n + 8), clock = seconds / duration + rand(n + 19), cycle = Math.floor(clock), age = clock - cycle, t = age * duration;
    const r = rand(n + cycle * 31 + 103), side = e.direction === 0 ? (r < 0.5 ? -1 : 1) : e.direction;
    const vx = side * (62 + 70 * rand(n + cycle * 17 + 47)) * e.power, vy = -(155 + 90 * rand(n + cycle * 13 + 61)) * e.power;
    const x = e.originX + (r - 0.5) * 100 * e.power + vx * t, y = e.originY + rand(n + 33) * 12 + vy * t + 0.5 * 380 * e.power * t * t;
    const detach = Math.max(t - 0.24, 0), split = smooth(0.16, 0.4, t), life = smooth(0, 0.07, age) * (1 - smooth(0.48, 0.96, age));
    const radius = (7 + 5 * rand(n + 81)) * Math.sqrt(e.power);
    bursts.push(x, y, radius, life * (1 - split) * 0.72);
    splits.push((25 + 18 * r) * detach * e.power, -24 * detach * e.power, radius * mix(0.68, 0.22, smooth(0.2, 1.1, t)), split * life * 0.66);
  }
  for (let n = 0; n < 7; n++) {
    const clock = seconds / (1.8 + 0.65 * rand(n + 141)) + rand(n + 153), age = fract(clock), r = rand(n + Math.floor(clock) * 23 + 163);
    const side = e.direction === 0 ? (r < 0.5 ? -1 : 1) : e.direction;
    pools.push(e.originX + side * (18 + age * 150) * e.power, e.originY + 20 + age * 105 * e.power, mix(12, 3, age) * Math.sqrt(e.power),
      smooth(0, 0.12, age) * (1 - smooth(0.25, 1, age)) * 0.45);
  }
  return { origin: [e.originX, e.originY], power: e.power, bursts, splits, pools };
}
export function mistParticles(e: Emitter, seconds: number, random: (n: number, seed: number) => number) {
  'worklet';
  const drops: number[] = [], shapes: number[] = [], rand = (n: number) => random(n, e.seed);
  for (let n = 0; n < 22; n++) {
    const r = rand(n + 1), duration = 0.83 + 0.48 * rand(n + 8), age = fract(seconds / duration + rand(n + 19)), t = age * duration;
    const side = e.direction === 0 ? (r < 0.5 ? -1 : 1) : e.direction, gravity = 340 * e.power;
    const vx = side * (55 + 110 * rand(n + 41)) * e.power, vy = -(85 + 155 * rand(n + 59)) * e.power;
    const x = e.originX + (r - 0.5) * 110 * e.power + vx * t, y = e.originY + (rand(n + 77) - 0.5) * 15 + vy * t + 0.5 * gravity * t * t;
    const tx = vx + 0.001, ty = vy + gravity * t + 0.001, length = Math.hypot(tx, ty);
    drops.push(x, y, tx / length, ty / length);
    shapes.push(1.7 + 2.6 * rand(n + 93), smooth(0, 0.1, age) * (1 - smooth(0.48, 1, age)) * (0.34 + 0.28 * r));
  }
  return { drops, shapes };
}

export const SPLASH_SOURCE = `
uniform float2 origin;
uniform float power;
uniform float4 bursts[9];
uniform float4 splits[9];
uniform float4 pools[7];
float fragment(float2 q) {
  return (1.0-smoothstep(0.26,1.0,length(q)))*0.65+
    (1.0-smoothstep(0.18,0.75,length(q-float2(0.45,-0.28))))*0.35;
}
half4 main(float2 p) {
  float boundary=(1.0-smoothstep(155.0*power,230.0*power,abs(p.x-origin.x)))*
    (1.0-smoothstep(120.0,170.0,p.y-origin.y));
  if(boundary<=0.0) return half4(0);
  float coverage=0.0;
  for(int i=0;i<9;i++) {
    float4 b=bursts[i],s=splits[i];
    float2 d=p-b.xy;
    // Nothing of this burst reaches further than its pieces have flown, plus one piece.
    if(abs(d.x)>s.x+1.4*b.z || abs(d.y)>abs(s.y)+1.8*b.z) continue;
    coverage+=fragment(d/float2(b.z,b.z*1.25))*b.w;
    if(s.w>0.0) for(int k=0;k<3;k++) {
      float child=float(k)-1.0;
      coverage+=fragment((d-float2(child*s.x,abs(child)*s.y))/float2(s.z,s.z*1.20))*s.w;
    }
  }
  for(int j=0;j<7;j++) {
    float4 c=pools[j];
    float2 q=(p-c.xy)/float2(c.z*1.5,c.z*0.55);
    if(abs(q.x)>1.4 || abs(q.y)>1.4) continue;
    coverage+=fragment(q)*(0.60+0.40*sin(q.x*3.0+q.y*4.0)*sin(q.y*3.0))*c.w;
  }
  float a=min(coverage,0.78)*boundary;
  return half4(half3(0.949,0.984,0.984)*a,a);
}
`;
export const MIST_SOURCE = `
uniform float4 drops[22];
uniform float2 shapes[22];
half4 main(float2 p) {
  float coverage=0.0;
  for(int i=0;i<22;i++) {
    float4 d=drops[i]; float radius=shapes[i].x;
    float2 delta=p-d.xy;
    if(abs(delta.x)>2.9*radius || abs(delta.y)>2.9*radius) continue;
    float2 q=float2(dot(delta,float2(d.w,-d.z))/radius,dot(delta,d.zw)/(radius*1.55));
    coverage+=((1.0-smoothstep(0.22,1.0,length(q)))*0.78+
      (1.0-smoothstep(0.15,0.8,length(q-float2(0.32,0.65))))*0.22)*shapes[i].y;
  }
  float a=min(coverage,0.68);
  return half4(half3(0.949,0.984,0.984)*a,a);
}
`;
