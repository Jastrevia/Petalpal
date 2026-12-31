// The Garden's water field, split in two so a phone does not work out the same thing sixty times a second.
//
// Most of the field never changes: how deep the water is, its colour there, where the mineral shelves show
// through. RESTING is that part, word for word as it was; it is drawn once into three small textures
// (waterFieldBake.ts). moving() is what the waves change: it reads those textures and moves the painted bed.
// WHOLE does both in every pixel of every frame, as before; it stands in until the textures are ready.
import { WATER_WAVE_SKSL } from './waterWaveShader';

const NOISE = `// Stable world-space variation separates mineral shelves from calm open pools.
float floorHash(float2 p) {
  float3 q=fract(float3(p.x,p.y,p.x)*0.1031);
  q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float floorNoise(float2 p) {
  float2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(floorHash(i),floorHash(i+float2(1,0)),f.x),
    mix(floorHash(i+float2(0,1)),floorHash(i+1.0),f.x),f.y);
}
float cove(float2 p,float2 center,float2 radius) {
  float2 q=(p-center)/radius;return exp(-dot(q,q)*2.0);
}
float bankDistance(float2 p,float2 a,float2 b) {
  float2 ab=b-a;
  return length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.0,1.0));
}
`;
const COLOUR = `
float3 linearize(float3 c) {
  return mix(c/12.92,pow((c+0.055)/1.055,float3(2.4)),step(float3(0.04045),c));
}
float3 encode(float3 c) {
  return mix(c*12.92,1.055*pow(max(c,float3(0)),float3(1.0/2.4))-0.055,step(float3(0.0031308),c));
}
`;
const RAIN = `
// Rain arrives in slow sweeping bands (curtains); RainLayer uses the same formula for its drops,
// so heavier falling rain and denser rings on the water pass over the Garden together.
float rainGust(float2 p,float t) {
  return clamp(0.5+0.35*sin((p.x*0.82+p.y*0.57)*0.0021-t*0.42)+
    0.2*sin((p.y*0.9-p.x*0.4)*0.0047+t*0.27),0.12,1.0);
}
// Raindrops striking the surface: one ring per cell at most, re-seeded every cycle, each with its
// own size and speed, squashed for the Garden's three-quarter view. Returns a sampling offset (xy)
// and a crest amount (z). The rings bend the painted floor seen through the water, so they belong
// to the surface instead of sitting on it.
float3 rainRipples(float2 p,float t) {
  float2 q=p*float2(1.0,1.26)/30.0;
  float2 cell=floor(q);
  float2 offset=float2(0);
  float crest=0.0;
  float density=0.3+0.55*rainGust(p,t);
  for(int j=-1;j<=1;j++) {
    for(int i=-1;i<=1;i++) {
      float2 c=cell+float2(float(i),float(j));
      float h=wwHash(c*1.37+11.0);
      float h2=wwHash(c*2.11+3.7);
      float cycle=t*(0.75+h2*0.65)+h*7.0;
      float n=floor(cycle);
      float life=fract(cycle);
      float seed=wwHash(c+float2(5.3,9.1)+n*0.731);
      float alive=step(seed,density);
      float2 center=c+0.5+(float2(wwHash(c+n*1.913),wwHash(c.yx+n*0.557))-0.5)*0.9;
      float reach=mix(0.45,1.3,wwHash(c*0.71+n*2.37));
      float2 d=q-center;
      float r=length(d);
      float x=(r-life*reach)*10.5;
      float env=exp(-x*x*0.3)*pow(1.0-life,1.4)*alive*mix(0.55,1.0,reach-0.45);
      float wave=sin(x*1.7);
      offset+=d/max(r,0.001)*wave*env;
      crest+=max(wave,0.0)*env;
    }
  }
  return float3(offset,crest);
}
`;
const BED = `
float3 softFloor(float2 q,float radius) {
  return (mineralFloor.eval(q).rgb*2.0+
    mineralFloor.eval(q+float2(radius,radius*0.63)).rgb+
    mineralFloor.eval(q-float2(radius*0.71,radius)).rgb)*0.25;
}
`;
const RESTING = `
  float2 outside=max(max(-p,p-float2(2400,1800)),float2(0));
  float distance=shoreDistance.eval(clamp(p,float2(0),float2(2400,1800))).r*320.0+length(outside);
  // Existing coves retain their positions. Shelf reach varies by mineral bed,
  // so detailed shallows taper into channels without an island-wide edge ring.
  float priority=max(max(cove(p,float2(340,1480),float2(280,185)),
    cove(p,float2(2090,230),float2(220,170))),
    max(cove(p,float2(1680,1640),float2(260,180)),
    max(cove(p,float2(1640,1090),float2(220,290)),
        cove(p,float2(1040,250),float2(190,170)))));
  float2 drift=float2(floorNoise(p/370.0+7.1),floorNoise(p/310.0+23.4))-0.5;
  float deposits=floorNoise(p/210.0+drift*0.85)*0.72+
    floorNoise(p/83.0+11.7)*0.28;
  float bedPatch=smoothstep(0.25,0.72,deposits);
  // Submerged extensions of the existing terrain, including the negative-y
  // water exposed by the portrait camera. These are broken mineral shelves,
  // not new land or a dilated bright shoreline ring.
  float upperLeft=max(cove(p,float2(330,-70),float2(340,245)),
    max(cove(p,float2(680,-220),float2(285,205)),
        cove(p,float2(835,65),float2(180,255))));
  float upperRight=max(cove(p,float2(1240,-5),float2(210,230)),
    max(cove(p,float2(1510,-165),float2(330,220)),
    max(cove(p,float2(1870,-30),float2(305,245)),
        cove(p,float2(2210,240),float2(245,300)))));
  float bridgeShelf=cove(p,float2(1700,355),float2(150,210));
  float upperBed=max(max(upperLeft,upperRight),bridgeShelf);
  upperBed*=mix(0.55,1.0,bedPatch);
  float opticalDepth=distance/(1.0+priority*0.30);
  // Keep the detailed bed close to irregular banks. The broader transition is
  // midwater, not a second crisp mineral shelf spanning the open pools.
  float shelf=max(exp(-pow(opticalDepth/mix(66.0,144.0,bedPatch),1.65)),upperBed*0.91);
  float midwater=max(1.0-smoothstep(92.0,275.0,opticalDepth),sqrt(upperBed)*0.90);
  float visibleDepth=min(opticalDepth,mix(255.0,38.0,upperBed));

  // Clear, broad blue-green depth transitions. There is no pale surface wash;
  // the quiet pools carry much less fine detail than the submerged shelves.
  float poolTone=floorNoise(p/650.0+float2(29.3,7.8));
  float3 water=mix(float3(0.275,0.590,0.650),float3(0.390,0.730,0.770),poolTone);
  // Mid-scale translucent planes are visible even in quiet pools. They carry
  // the reference's layered aqua, without surface lines or white mist.
  float plane=floorNoise(p/145.0+drift*1.1);
  float broadPlane=floorNoise(p/310.0+float2(41.3,9.2));
  water+=float3(0.070,0.087,0.075)*(plane-0.5);
  water=mix(water,float3(0.380,0.745,0.775),
    smoothstep(0.49,0.80,broadPlane)*0.20+upperBed*0.10);
  float channel=max(cove(p,float2(1720,745),float2(300,210)),
    max(cove(p,float2(1570,1210),float2(235,300)),
    max(cove(p,float2(1450,1620),float2(350,190)),
        cove(p,float2(650,1420),float2(370,220)))));
  water=mix(water,float3(0.315,0.655,0.710),
    channel*smoothstep(28.0,175.0,distance)*0.28);

  // Only the receiving pool: a continuous aqua basin replaces the dark,
  // cloudy floor response. The actual bank distance keeps its edges shallow;
  // the deeper outflow eases downstream without a painted shadow footprint.
  float2 receiving=(p-float2(1025,285))/float2(205,185);
  float receivingPool=1.0-smoothstep(0.48,1.20,length(receiving));
  float poolShallow=1.0-smoothstep(24.0,125.0,distance);
  // Shallows follow the two uneven rock shoulders and turn southwest at the
  // lower bank. Keep the center open instead of tracing a closed basin ring.
  float bankToe=min(bankDistance(p,float2(980,155),float2(950,305)),
    min(bankDistance(p,float2(1120,160),float2(1110,290)),
        bankDistance(p,float2(1110,290),float2(995,365))));
  float basinShelf=exp(-pow(bankToe/(32.0+bedPatch*15.0),2.0))*receivingPool;
  poolShallow=max(poolShallow,basinShelf*0.88);
  float outflowDepth=cove(p,float2(1040,240),float2(150,195))*(1.0-poolShallow);
  float3 clearPool=mix(float3(0.465,0.745,0.765),float3(0.355,0.650,0.705),outflowDepth);
  clearPool+=(floorNoise(p/195.0+float2(6.2,17.4))-0.5)*0.018;
  // A little aerated aqua light carries beyond the falling sheet. It colors
  // the water beneath the mineral bed, so the clear floor remains readable.
  float impactLight=cove(p,float2(1040,235),float2(130,180))*
    smoothstep(8.0,48.0,distance)*0.20;
  clearPool=mix(clearPool,float3(0.660,0.865,0.835),impactLight);
  water=mix(water,clearPool,receivingPool);

`;
const MOVING = `
  float refractionMask=openWater.eval(p).r*smoothstep(14.0,62.0,distance);
  float2 refracted=p+waterRefraction(p,seconds)*refractionMask;
  float rainMask=rain>0.0?openWater.eval(p).r*smoothstep(6.0,30.0,distance):0.0;
  float3 drops=rainMask>0.0?rainRipples(p,seconds):float3(0);
  refracted+=drops.xy*7.0*rain*rainMask;
  // Wind: gusts darken the water in moving patches of fine, wind-driven ripples ("cat's paws") that
  // travel downwind; the same gust bands bend the flowers and lift the leaves on land.
  float ruffle=0.0,ruffleWave=0.0;
  if(wind>0.0) {
    float2 heading=float2(0.97,0.24);
    float along=dot(p,heading),across=dot(p,float2(-heading.y,heading.x));
    float gust=clamp(0.5+0.34*sin(along*0.0024-seconds*0.9)+0.18*sin((p.y*0.8-p.x*0.35)*0.005+seconds*0.53),0.0,1.0);
    float patches=floorNoise((p-heading*seconds*(30.0+90.0*wind))/170.0+float2(3.7,1.9));
    ruffle=smoothstep(0.45,0.85,gust*0.65+patches*0.55)*wind*openWater.eval(p).r*smoothstep(10.0,40.0,distance);
    ruffleWave=sin(along*0.21-seconds*(4.0+5.0*wind)+floorNoise(p/16.0)*5.0)*(0.6+0.4*sin(across*0.08+floorNoise(p/41.0)*3.0));
    refracted+=heading*ruffleWave*4.0*ruffle;
  }
  float2 q=float2(refracted.x*0.932-refracted.y*0.362,refracted.x*0.362+refracted.y*0.932)*0.64+drift*80.0;
  // One coherent painted bed: overlapping two displaced textures had softened
  // distinct mineral edges into clouds. Only deeper water softens this sample.
  float3 detail=softFloor(q+float2(183,97),mix(0.16,2.1,smoothstep(80.0,255.0,visibleDepth)));
  float luminance=dot(detail,float3(0.2126,0.7152,0.0722));
  float face=smoothstep(0.53,0.79,luminance);
  float warmDeposit=smoothstep(0.46,0.73,floorNoise(p/155.0+float2(8.7,24.1)));
  // Recover limestone, pale tan and olive mineral color from the existing
  // painted faces. Cool interstices stay aqua rather than becoming brown mud.
  float3 coolMineral=mix(float3(0.230,0.530,0.580),float3(0.645,0.840,0.805),face);
  float3 warmMineral=mix(float3(0.420,0.510,0.415),float3(0.915,0.855,0.685),face);
  float mineralWarmth=warmDeposit*0.90*smoothstep(0.68,0.94,face)*mix(0.12,1.0,shelf);
  float3 mineral=mix(coolMineral,warmMineral,mineralWarmth);
  float crevice=1.0-smoothstep(0.46,0.61,luminance);
  mineral=mix(mineral,float3(0.285,0.555,0.565),crevice*0.36);
  // Reuse the same mineral faces, with luminous aqua interstices. Preserve
  // sparse warm shallow hints without darkening the entire pool into a cloud.
  float3 poolMineral=mix(float3(0.410,0.665,0.685),float3(0.705,0.835,0.790),face);
  poolMineral=mix(poolMineral,warmMineral,mineralWarmth*poolShallow*0.55);
  mineral=mix(mineral,poolMineral,receivingPool);
  // Warm faces retain their color at the surface; depth progressively filters
  // them toward blue-green. This is bottom transmission, never a white veil.
  float depthTint=mix(0.04,0.24,smoothstep(40.0,350.0,visibleDepth));
  float3 submerged=mix(mineral,water,depthTint);
  // Three continuous visibility zones: clear rich shelves, quieter midwater,
  // then almost texture-free pools. Rare low-contrast mineral hints interrupt
  // the broad aqua depth field without revealing a tiled floor everywhere.
  float openHint=0.10+smoothstep(0.40,0.76,deposits)*0.10;
  float middleHint=0.25+bedPatch*0.18;
  float transmission=mix(openHint,middleHint,midwater);
  transmission=mix(transmission,0.58+pow(bedPatch,1.35)*0.39,shelf);
  float poolTransmission=mix(0.16,0.48+bedPatch*0.12,poolShallow);
  transmission=mix(transmission,poolTransmission,receivingPool);
  float3 rgb=mix(water,submerged,transmission);
  // A few light-facing mineral edges catch pale aqua light. Interrupt them by
  // deposit, not wave cells: no continuous white caustic network or surface film.
  float neighbor=dot(mineralFloor.eval(q+float2(181,95)).rgb,float3(0.2126,0.7152,0.0722));
  float edge=smoothstep(0.035,0.13,neighbor-luminance)*smoothstep(0.60,0.78,luminance);
  float glint=edge*smoothstep(0.50,0.76,floorNoise(p/97.0+19.7))*shelf;
  rgb=mix(rgb,float3(0.78,0.90,0.86),glint*0.18*(1.0-rain*0.8));
  // Rain: a broken surface reflects the grey sky and hides some of the floor; ring crests catch it.
  rgb=mix(rgb,float3(0.36,0.47,0.51),0.24*rain);
  rgb+=float3(0.60,0.68,0.70)*min(drops.z,1.0)*0.26*rain*rainMask;
  // A ruffled patch shows less floor and more broken sky: darker, with small bright crests.
  rgb=mix(rgb,float3(0.27,0.43,0.49),ruffle*0.26);
  rgb+=float3(0.55,0.64,0.66)*max(ruffleWave,0.0)*ruffle*0.14;
  // Lightning flares on the open water, which mirrors the sky.
  rgb+=float3(0.55,0.62,0.72)*flash*0.32*openWater.eval(p).r;
  if(displayP3>0.5) {
    float3 c=linearize(rgb);
    rgb=encode(float3(dot(c,float3(0.822593,0.177534,0)),
      dot(c,float3(0.033200,0.966784,0)),dot(c,float3(0.017085,0.072396,0.910302))));
  }
  return half4(rgb,1);
}
`;
const ROUGH = `
  float rainMask=rain>0.0?openWater.eval(p).r*smoothstep(6.0,30.0,distance):0.0;
  float3 drops=rainMask>0.0?rainRipples(p,seconds):float3(0);
  refracted+=drops.xy*7.0*rain*rainMask;
  // Wind: gusts darken the water in moving patches of fine, wind-driven ripples ("cat's paws") that
  // travel downwind; the same gust bands bend the flowers and lift the leaves on land.
  float ruffle=0.0,ruffleWave=0.0;
  if(wind>0.0) {
    float2 heading=float2(0.97,0.24);
    float along=dot(p,heading),across=dot(p,float2(-heading.y,heading.x));
    float gust=clamp(0.5+0.34*sin(along*0.0024-seconds*0.9)+0.18*sin((p.y*0.8-p.x*0.35)*0.005+seconds*0.53),0.0,1.0);
    float patches=floorNoise((p-heading*seconds*(30.0+90.0*wind))/170.0+float2(3.7,1.9));
    ruffle=smoothstep(0.45,0.85,gust*0.65+patches*0.55)*wind*openWater.eval(p).r*smoothstep(10.0,40.0,distance);
    ruffleWave=sin(along*0.21-seconds*(4.0+5.0*wind)+floorNoise(p/16.0)*5.0)*(0.6+0.4*sin(across*0.08+floorNoise(p/41.0)*3.0));
    refracted+=heading*ruffleWave*4.0*ruffle;
  }
`;

export const WHOLE_WATER_FIELD = `
uniform shader mineralFloor;
uniform shader shoreDistance;
uniform shader openWater;
uniform float displayP3;
uniform float seconds;
uniform float rain;
uniform float wind;
uniform float flash;
${WATER_WAVE_SKSL}${RAIN}${COLOUR}${NOISE}${BED}
half4 main(float2 p) {
${RESTING}${MOVING}`;

// What the resting part comes to, in the pages below. Each is an opaque colour, so nothing is lost to alpha.
// 0: the water's colour. 1: how much of the bed shows, how soft it is, how warm its stones are.
// 2: where light edges may glint, how far the waves bend the bed, how shallow the waterfall's pool is.
export const WATER_FIELD_PAGES = 3;
// The Garden's whole map with a margin: the camera never shows water beyond it (gardenWorldBounds.ts).
export const RESTING_WATER_BOUNDS = { x: -60, y: -372, width: 2520, height: 2244 };
// Pixels per world unit. The field is smooth: at a half, no colour differs from the whole shader by more than 2/255.
export const RESTING_WATER_SCALE = 0.5;
export const RESTING_WATER_FIELD = `
uniform shader shoreDistance;
uniform shader openWater;
uniform float page;
${NOISE}
half4 main(float2 p) {
${RESTING}
  if(page<0.5) return half4(half3(clamp(water,0.0,1.0)),1);
  if(page<1.5) {
    float depthTint=mix(0.04,0.24,smoothstep(40.0,350.0,visibleDepth));
    float openHint=0.10+smoothstep(0.40,0.76,deposits)*0.10;
    float transmission=mix(openHint,0.25+bedPatch*0.18,midwater);
    transmission=mix(transmission,0.58+pow(bedPatch,1.35)*0.39,shelf);
    transmission=mix(transmission,mix(0.16,0.48+bedPatch*0.12,poolShallow),receivingPool);
    float warmDeposit=smoothstep(0.46,0.73,floorNoise(p/155.0+float2(8.7,24.1)));
    return half4(transmission*(1.0-depthTint),smoothstep(80.0,255.0,visibleDepth),
      warmDeposit*mix(0.12,1.0,shelf),1);
  }
  return half4(smoothstep(0.50,0.76,floorNoise(p/97.0+19.7))*shelf,
    openWater.eval(p).r*smoothstep(14.0,62.0,distance),clamp(poolShallow,0.0,1.0),1);
}`;

// The same picture as WHOLE_WATER_FIELD from those pages (displayP3 is only for the web, which keeps the whole one).
// In calm weather the rain and wind code is left out altogether.
export const movingWaterField = ({ weather, stones }: { weather: boolean; stones: boolean }) => `
uniform shader mineralFloor;
uniform shader colourPage;
uniform shader bedPage;
uniform shader wavePage;
uniform shader shoreDistance;
uniform shader openWater;${stones ? `
uniform shader stones;` : ''}
uniform float seconds;${weather ? `
uniform float rain;
uniform float wind;
uniform float flash;` : ''}
${WATER_WAVE_SKSL}${weather ? RAIN : ''}${NOISE}${BED}
half4 main(float2 p) {
  float3 water=colourPage.eval(p).rgb,bed=bedPage.eval(p).rgb,wave=wavePage.eval(p).rgb;
  float2 drift=float2(floorNoise(p/370.0+7.1),floorNoise(p/310.0+23.4))-0.5;
  float2 receiving=(p-float2(1025,285))/float2(205,185);
  float receivingPool=1.0-smoothstep(0.48,1.20,length(receiving));
  float poolShallow=wave.b;
  float2 bend=waterRefraction(p,seconds),refracted=p+bend*wave.g;${stones ? `
  // Beyond the painted map the bed counts as ever deeper water, but the stones there keep the map edge's depth.
  float2 outside=max(-p,p-float2(2400,1800));
  half4 stone=stones.eval(max(outside.x,outside.y)>0.0?
    p+bend*openWater.eval(p).r*smoothstep(14.0,62.0,shoreDistance.eval(p).r*320.0):refracted);` : ''}
${weather ? '  float distance=shoreDistance.eval(clamp(p,float2(0),float2(2400,1800))).r*320.0+length(max(max(-p,p-float2(2400,1800)),float2(0)));\n' + ROUGH : ''}
  float2 q=float2(refracted.x*0.932-refracted.y*0.362,refracted.x*0.362+refracted.y*0.932)*0.64+drift*80.0;
  float3 detail=softFloor(q+float2(183,97),mix(0.16,2.1,bed.g));
  float luminance=dot(detail,float3(0.2126,0.7152,0.0722));
  float face=smoothstep(0.53,0.79,luminance);
  float3 coolMineral=mix(float3(0.230,0.530,0.580),float3(0.645,0.840,0.805),face);
  float3 warmMineral=mix(float3(0.420,0.510,0.415),float3(0.915,0.855,0.685),face);
  float mineralWarmth=bed.b*0.90*smoothstep(0.68,0.94,face);
  float3 mineral=mix(coolMineral,warmMineral,mineralWarmth);
  mineral=mix(mineral,float3(0.285,0.555,0.565),(1.0-smoothstep(0.46,0.61,luminance))*0.36);
  if(receivingPool>0.0) {
    float3 poolMineral=mix(float3(0.410,0.665,0.685),float3(0.705,0.835,0.790),face);
    mineral=mix(mineral,mix(poolMineral,warmMineral,mineralWarmth*poolShallow*0.55),receivingPool);
  }
  float3 rgb=mix(water,mineral,bed.r);
  if(wave.r>0.0) {
    float neighbor=dot(mineralFloor.eval(q+float2(181,95)).rgb,float3(0.2126,0.7152,0.0722));
    float edge=smoothstep(0.035,0.13,neighbor-luminance)*smoothstep(0.60,0.78,luminance);
    rgb=mix(rgb,float3(0.78,0.90,0.86),edge*wave.r*0.18${weather ? '*(1.0-rain*0.8)' : ''});
  }${weather ? `
  rgb=mix(rgb,float3(0.36,0.47,0.51),0.24*rain);
  rgb+=float3(0.60,0.68,0.70)*min(drops.z,1.0)*0.26*rain*rainMask;
  rgb=mix(rgb,float3(0.27,0.43,0.49),ruffle*0.26);
  rgb+=float3(0.55,0.64,0.66)*max(ruffleWave,0.0)*ruffle*0.14;
  if(flash>0.0) rgb+=float3(0.55,0.62,0.72)*flash*0.32*openWater.eval(p).r;` : ''}
  ${stones ? '// The submerged stones (GardenSubmergedRocks) lie over the bed and bend with it.\n  return half4(stone.rgb+half3(clamp(rgb,0.0,1.0))*(1.0-stone.a),1);' : 'return half4(half3(rgb),1);'}
}`;
