import { useEffect, useMemo, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { BlendColor, Canvas, FilterMode, Group, Image, ImageShader, MipmapMode, Oval, RadialGradient, Rect, Shader, Skia, useImage, vec, type SkImage, type SkRuntimeEffect } from '@shopify/react-native-skia';
import { runOnJS, useDerivedValue, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { TEA_INGREDIENTS, type TeaIngredient } from '../../services/teaRecipe';
import { BOX, CUP, CUP_TEA, FLOOR_X, FLOOR_Y, FRONT, GLASS, glassSurface, HANDS, HER, KETTLE, LAMP, LID, MOUTH, PAIL, pailMouth, POT, POT_FLOOR, POURS, poseOver, potSurface, type teaLayout, type vesselsOf } from './teaStage';
import { FIREFLIES, FIREFLY, FIREFLY_REACH, LAKE_ENDS, MOONLIGHT, NIGHT_GLOW } from './teaNight';
import { useTeaCanvasClose } from './useTeaCanvasClose';
import { CUP_WATER, GLASS_WATER, POT_WATER, STEAM, STREAM } from './teaWater';

export type TeaPhase = 'fill' | 'steep' | 'pour' | 'drink';
/** What the hand holds: nothing, something from the cabinet, the kettle, or the pot. */
export const FREE = 0, HAND = 1, WITH_KETTLE = 2, WITH_POT = 3;
/** A tap does it by itself. */
export const AUTO_KETTLE = 1, AUTO_MINE = 2, AUTO_HERS = 3, AUTO_PAIL = 4;

/** Everything on the table that moves, in the painting's pixels. The finger writes 'hold' and 'finger'; the frame does the rest. */
export function useTeaTable() {
  const hold = useSharedValue(FREE), auto = useSharedValue(0), finger = useSharedValue({ x: 0, y: 0 });
  const kettle = useSharedValue({ x: KETTLE.x as number, y: KETTLE.y as number, snap: 0 }), pot = useSharedValue({ x: POT.x as number, y: POT.y as number, snap: 0, flip: 1, cup: 0 });
  /** act: 0 held, 1 let fall into the pot, 2 tipped out over it, 3 going back to its shelf, 4 let fall into the pail, 5 tipped out over it. scoop: it was taken out of the pot, not from its shelf. */
  const hand = useSharedValue({ x: 0, y: 0, act: 0, at: 0, item: -1, told: false, scoop: false });
  const water = useSharedValue({ level: 0, steep: 0, lean: 0, swing: 0, speed: 0, sway: 0, pour: 0, mine: 0, hers: 0, minePour: 0, lid: 0, sip: 0, sipping: 0 });
  const stream = useSharedValue({ fx: 0, fy: 0, tx: 0, ty: 0, head: 0, tail: 0, kind: 0 });
  /** The lamp's light, the music box's lid, its dancer's turns, and the tall glass standing in for the cup: 0 to 1, turns counted on. */
  const toys = useSharedValue({ lamp: 0, open: 0, turn: 0, glass: 0, night: -1 }), time = useSharedValue(0);
  return useMemo(() => ({ hold, auto, finger, kettle, pot, hand, water, stream, toys, time }), [hold, auto, finger, kettle, pot, hand, water, stream, toys, time]);
}
export type TeaTable = ReturnType<typeof useTeaTable>;

const clamp = (v: number, low = 0, high = 1) => { 'worklet'; return Math.min(high, Math.max(low, v)); };
const soft = (v: number) => { 'worklet'; const t = clamp(v); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => { 'worklet'; return a + (b - a) * t; };
const near = (v: number, to: number, by: number) => { 'worklet'; return v < to ? Math.min(to, v + by) : Math.max(to, v - by); };
const KETTLE_POSE = poseOver(KETTLE, POURS.kettle.from[0], POURS.kettle.from[1]), CUP_POSE = poseOver(POT, POURS.mine.from[0], POURS.mine.from[1]), GLASS_POSE = poseOver(POT, POURS.glass.from[0], POURS.glass.from[1]), HERS_POSE = poseOver(POT, POURS.hers.from[0], POURS.hers.from[1], true);
const HAND_POSE = TEA_INGREDIENTS.map(item => { const it = HANDS[item]; return 'spout' in it ? poseOver(it, MOUTH.x + 4, MOUTH.y - 52) : { x: MOUTH.x, y: MOUTH.y - 70 }; });
const HAND_TILT = TEA_INGREDIENTS.map(item => { const it = HANDS[item]; return 'tilt' in it ? it.tilt : 0; });
type Pose = { x: number; y: number };
/** The stream's kind when the pot is emptied into the pail; from 4 on it is what the hand tips out. */
const TO_PAIL = 20;
const RAD = Math.PI / 180, FILL_S = 2.6, CUP_S = 1.9;
/** Is this thing held over the pot? */
export const overPot = (x: number, y: number, reach = 1) => { 'worklet'; return Math.abs(x - MOUTH.x - 10) < 135 * reach && y > MOUTH.y - 270 * reach && y < MOUTH.y + 130 * reach; };
/** Is what the hand holds over the pail? */
export const overPail = (x: number, y: number, pail: Pose) => { 'worklet'; return Math.abs(x - pail.x) < 120 && y > pail.y - 190 && y < pail.y + 110; };
/** Tipped over the pail, the pot stands here. */
const pailPose = (pail: Pose) => { const mouth = pailMouth(pail); return poseOver(POT, mouth.x + 6, mouth.y - 70); };
const poseOf = (cup: number, mine: Pose, pail: Pose) => { 'worklet'; return cup === 3 ? pail : cup === 2 ? HERS_POSE : mine; };
/** The cup the pot is held over: 1 the table's, 2 hers, 0 neither. */
const overCup = (x: number, y: number, reach: number, mine: Pose) => { 'worklet';
  if (Math.hypot(x - mine.x, y - mine.y) < 125 * reach || Math.hypot(x - 100 - CUP_TEA.x, y + 40 - CUP_TEA.y) < 90 * reach) return 1;
  return Math.hypot((x - HERS_POSE.x - 40) * .8, y - HERS_POSE.y) < 150 * reach ? 2 : 0; };

export interface TeaCanvasProps {
  table: TeaTable; layout: ReturnType<typeof teaLayout>; vessels: ReturnType<typeof vesselsOf>; /** What lies in each of the pot's four places. */ places: (TeaIngredient | null)[]; /** It is a drink, so the kettle asks to be poured. */ good: boolean; /** It is none: the pail asks for it. */ dark: boolean; canDump: boolean; iced: boolean; night: boolean; lampOn: boolean; boxOpen: boolean; phase: TeaPhase; pot: TeaIngredient[]; held: TeaIngredient | null; brewMs: number; steeping: boolean; still: boolean;
  made: [number, number, number]; dye: [number, number, number]; body: number; onReady: () => void; onAdded: (index: number) => void; onHandFree: () => void; onWater: () => void; onCup: (which: number) => void; onDumped: () => void;
}
const ART = {
  pot: require('@/assets/activities/tea/pot.webp'), kettle: require('@/assets/activities/tea/kettle.webp'), lid: require('@/assets/activities/tea/lid.webp'), cup: require('@/assets/activities/tea/cup.webp'),
  pail: require('@/assets/activities/tea/bin.webp'), front: require('@/assets/activities/tea/front.webp'), shadow: require('@/assets/activities/tea/shadow.webp'), rest: require('@/assets/activities/tea/her-rest.webp'), drink: require('@/assets/activities/tea/her-drink.webp'),
  restTea: require('@/assets/activities/tea/her-rest-tea.webp'), drinkTea: require('@/assets/activities/tea/her-drink-tea.webp'),
  cabinet: require('@/assets/activities/tea/cabinet.webp'), glass: require('@/assets/activities/tea/glass.webp'), lamp: require('@/assets/activities/tea/lamp.webp'), lampLit: require('@/assets/activities/tea/lamp-lit.webp'), boxShut: require('@/assets/activities/tea/box-shut.webp'), boxOpen: require('@/assets/activities/tea/box-open.webp'), dancer: require('@/assets/activities/tea/dancer.webp'),
  jarCoffee: require('@/assets/activities/tea/jar-coffee.webp'), jarLeaves: require('@/assets/activities/tea/jar-leaves.webp'), jarMatcha: require('@/assets/activities/tea/jar-matcha.webp'), jarFlowers: require('@/assets/activities/tea/jar-flowers.webp'), milk: require('@/assets/activities/tea/jar-milk.webp'), jarHoney: require('@/assets/activities/tea/jar-honey.webp'),
  jarLemon: require('@/assets/activities/tea/jar-lemon.webp'), jarOrange: require('@/assets/activities/tea/jar-orange.webp'), jarStrawberry: require('@/assets/activities/tea/jar-strawberry.webp'), jarBlueberry: require('@/assets/activities/tea/jar-blueberry.webp'), jarMint: require('@/assets/activities/tea/jar-mint.webp'), jarIce: require('@/assets/activities/tea/jar-ice.webp'),
  coffee: require('@/assets/activities/tea/held-coffee.webp'), orange: require('@/assets/activities/tea/held-orange.webp'), strawberry: require('@/assets/activities/tea/held-strawberry.webp'), blueberry: require('@/assets/activities/tea/held-blueberry.webp'), mint: require('@/assets/activities/tea/held-mint.webp'), ice: require('@/assets/activities/tea/held-ice.webp'),
  flowers: require('@/assets/activities/tea/held-flowers.webp'), matcha: require('@/assets/activities/tea/held-matcha.webp'), lemon: require('@/assets/activities/tea/held-lemon.webp'), leaves: require('@/assets/activities/tea/held-leaves.webp'), honey: require('@/assets/activities/tea/held-honey.webp'),
  wetFlowers: require('@/assets/activities/tea/wet-flowers.webp'), wetMatcha: require('@/assets/activities/tea/wet-matcha.webp'), wetLemon: require('@/assets/activities/tea/wet-lemon.webp'), wetLeaves: require('@/assets/activities/tea/wet-leaves.webp'), wetHoney: require('@/assets/activities/tea/wet-honey.webp'), wetMilk: require('@/assets/activities/tea/wet-milk.webp'),
};
export const SCENES = { tall: require('@/assets/activities/tea/tall.webp'), wide: require('@/assets/activities/tea/wide.webp') };
type Art = Record<keyof typeof ART, SkImage>;
const NAMES = Object.keys(ART) as (keyof typeof ART)[];
function useTeaArt(): Art | null {
  const images = NAMES.map(name => useImage(ART[name])); // eslint-disable-line react-hooks/rules-of-hooks -- always the same names, in the same order
  return images.every(Boolean) ? Object.fromEntries(NAMES.map((name, index) => [name, images[index]])) as Art : null;
}
let effects: Record<'pot' | 'cup' | 'glass' | 'stream' | 'steam' | 'moonlight' | 'glow' | 'firefly', SkRuntimeEffect> | null = null;
function waters() {
  if (!effects) {
    const make = (code: string) => { const effect = Skia.RuntimeEffect.Make(code); if (!effect) throw new Error('The tea water could not be made'); return effect; };
    effects = { pot: make(POT_WATER), cup: make(CUP_WATER), glass: make(GLASS_WATER), stream: make(STREAM), steam: make(STEAM), moonlight: make(MOONLIGHT), glow: make(NIGHT_GLOW), firefly: make(FIREFLY) };
  }
  return effects;
}
const SMOOTH = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear };
const Pic = ({ image, x, y, w, h, opacity, children }: { image: SkImage; x: number; y: number; w: number; h: number; opacity?: number | SharedValue<number>; children?: ReactNode }) =>
  <Image image={image} x={x} y={y} width={w} height={h} fit="fill" sampling={SMOOTH} opacity={opacity ?? 1}>{children}</Image>;

/** The whole table, painted anew each frame on one canvas, so the water can bend what lies behind it. */
export function TeaCanvas(props: TeaCanvasProps) {
  const { table, layout, vessels, places, good, dark, canDump, iced, night, lampOn, boxOpen, phase, pot: inPot, held, brewMs, steeping, still, made, dye, body, onReady, onAdded, onHandFree, onWater, onCup, onDumped } = props;
  const { view, cabinet, pail } = layout, PAIL_POSE = pailPose(pail), PAIL_MOUTH = pailMouth(pail), PAIL_HAND = TEA_INGREDIENTS.map(item => { const it = HANDS[item]; return 'spout' in it ? poseOver(it, PAIL_MOUTH.x + 4, PAIL_MOUTH.y - 56) : PAIL_MOUTH; }), MINE_POSE = iced ? GLASS_POSE : CUP_POSE;
  const art = useTeaArt(), scene = useImage(SCENES[view.art]), ready = Boolean(art && scene);
  const { hold, auto, finger, kettle, pot, hand, water, stream, toys, time } = table;
  const canFill = phase === 'fill' && inPot.length > 0, canPour = phase === 'pour', brewing = phase === 'steep' && steeping, drinking = phase === 'drink', lidded = phase !== 'fill';
  useEffect(() => { if (ready) onReady(); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const frames = useFrameCallback(frame => {
    'worklet';
    const dt = Math.min(.05, (frame.timeSincePreviousFrame ?? 16) / 1000), follow = 1 - Math.exp(-dt * 22), back = 1 - Math.exp(-dt * 8);
    time.set(time.get() + (still ? dt * .35 : dt));
    const w = { ...water.value }, s = { ...stream.value }; let running = 0;

    // the kettle
    const k = { ...kettle.value }, withK = hold.value === WITH_KETTLE, autoK = auto.value === AUTO_KETTLE;
    const kGo = canFill && w.level < 1 && (autoK || (withK && overPot(finger.value.x - 100, finger.value.y + 20, k.snap > .3 ? 1.35 : 1)));
    k.x += ((withK ? finger.value.x : autoK ? KETTLE_POSE.x : KETTLE.x) - k.x) * (withK ? follow : back); k.y += ((withK ? finger.value.y : autoK ? KETTLE_POSE.y : KETTLE.y) - k.y) * (withK ? follow : back);
    k.snap = near(k.snap, kGo ? 1 : 0, dt * 2.6); kettle.set(k);
    if (kGo && k.snap >= 1) running = 1;

    // the pot
    const p = { ...pot.value }, wasX = mix(p.x, poseOf(p.cup, MINE_POSE, PAIL_POSE).x, soft(p.snap / .6)), withP = hold.value === WITH_POT, autoP = auto.value === AUTO_MINE ? 1 : auto.value === AUTO_HERS ? 2 : auto.value === AUTO_PAIL ? 3 : 0;
    let cup = !canPour ? 0 : autoP || (withP ? overCup(finger.value.x, finger.value.y, p.snap > .3 ? 1.4 : 1, MINE_POSE) || (Math.hypot(finger.value.x - PAIL_POSE.x, finger.value.y - PAIL_POSE.y) < (p.snap > .3 ? 190 : 130) || overPail(finger.value.x, finger.value.y, pail) ? 3 : 0) : 0);
    if ((cup === 1 && w.mine >= 1) || (cup === 2 && w.hers >= 1) || (cup === 3 && (!canDump || w.level <= 0))) cup = 0;
    if (cup && p.cup !== cup && p.snap <= .02) p.cup = cup;
    const pose = poseOf(p.cup, MINE_POSE, PAIL_POSE), pGo = cup > 0 && cup === p.cup;
    p.x += ((withP ? finger.value.x : autoP ? pose.x : POT.x) - p.x) * (withP ? follow : back); p.y += ((withP ? finger.value.y : autoP ? pose.y : POT.y) - p.y) * (withP ? follow : back);
    p.snap = near(p.snap, pGo ? 1 : 0, dt * 2.4); p.flip = near(p.flip, p.cup === 2 && p.snap > .02 ? -1 : 1, dt * 9); pot.set(p);
    if (pGo && p.snap >= 1) running = p.cup === 3 ? TO_PAIL : p.cup + 1;

    // what the hand took from the cabinet
    const h = { ...hand.value };
    if (h.item >= 0) {
      const dish = vessels[h.item], over = h.act === 5 ? PAIL_HAND[h.item] : HAND_POSE[h.item]; h.at += dt;
      if (h.act === 0) { h.x += (finger.value.x - h.x) * follow; h.y += (finger.value.y - h.y) * follow; }
      else if (h.act === 1) { // let go over the pot: it falls in
        if (h.at < .22) { h.x += (over.x - h.x) * follow; h.y += (over.y - h.y) * follow; } else { const fall = (h.at - .22) / .34; h.y = mix(over.y, POT.y - POT.h / 2 + (w.level > .1 ? potSurface(w.level) : POT_FLOOR - 14), clamp(fall * fall)); if (fall >= 1) { w.sway = Math.max(w.sway, w.level > .1 ? .35 : 0); const item = h.item; h.item = -1; runOnJS(onAdded)(item); runOnJS(onHandFree)(); } }
      } else if (h.act === 4) { // into the pail
        const top = PAIL_MOUTH.y - 78;
        if (h.at < .5) { h.x += (PAIL_MOUTH.x - h.x) * back * 1.5; h.y += (top - h.y) * back * 1.5; if (Math.hypot(PAIL_MOUTH.x - h.x, top - h.y) < 12) h.at = .5; }
        else { const fall = clamp((h.at - .5) / .3); h.x = PAIL_MOUTH.x; h.y = mix(top, PAIL_MOUTH.y + 26, fall * fall); if (fall >= 1) { h.item = -1; runOnJS(onHandFree)(); } }
      } else if (h.act === 2 || h.act === 5) { // held over it and tipped out
        h.x += (over.x - h.x) * back * 1.4; h.y += (over.y - h.y) * back * 1.4; if (h.at > .55 && h.at < 1.6) running = 4 + h.item; if (h.at > 1.15 && h.act === 2 && !h.told) { h.told = true; runOnJS(onAdded)(h.item); } if (h.at > 1.75) { h.act = 3; h.at = 0; }
      } else { h.x += (dish.x - h.x) * back; h.y += (dish.y - h.y) * back; if (Math.hypot(dish.x - h.x, dish.y - h.y) < 5) { h.item = -1; runOnJS(onHandFree)(); } }
      hand.set(h);
    }

    // water on its way down: it lets go of the spout before it is all in
    const toPail = running === TO_PAIL || (running > 3 && h.act === 5);
    if (running) {
      if (s.kind !== running) { s.kind = running; s.head = 0; s.tail = 0; }
      const from = running === 1 ? POURS.kettle.from : running === 2 ? iced ? POURS.glass.from : POURS.mine.from : running === 3 ? POURS.hers.from : running === TO_PAIL ? [PAIL_MOUTH.x + 6, PAIL_MOUTH.y - 70] : toPail ? [PAIL_MOUTH.x + 4, PAIL_MOUTH.y - 56] : [MOUTH.x + 4, MOUTH.y - 52];
      s.fx = from[0]; s.fy = from[1]; s.tail = 0; s.head = Math.min(1, s.head + dt * 4.2);
      const inside = POT.y - POT.h / 2 + (w.level > .02 ? potSurface(w.level) - 6 : POT_FLOOR);
      s.tx = toPail ? PAIL_MOUTH.x : running === 2 ? CUP_TEA.x : running === 3 ? HER.cup[0] : MOUTH.x - 6; s.ty = toPail ? PAIL_MOUTH.y + 22 : running === 2 ? iced ? GLASS.y - GLASS.h / 2 + glassSurface(w.mine) + 4 : CUP_TEA.y + 8 * (1 - w.mine) : running === 3 ? HER.cup[1] : inside;
    } else if (s.head > 0) { s.tail += dt * 4.6; if (s.tail >= 1) { s.head = 0; s.tail = 0; s.kind = 0; } }
    stream.set(s);
    const landing = s.head >= 1 && running > 0;
    w.pour = near(w.pour, landing && running === 1 ? 1 : landing && running > 3 && !toPail && w.level > .02 ? .5 : 0, dt * 3); w.minePour = near(w.minePour, landing && running === 2 ? 1 : 0, dt * 3);
    if (landing && running === 1) { w.level = Math.min(1, w.level + dt / FILL_S); if (w.level >= 1) { auto.set(0); hold.set(FREE); runOnJS(onWater)(); } }
    if (landing && (running === 2 || running === 3)) {
      const step = dt / CUP_S; w.level = Math.max(.2, w.level - step * .36);
      if (running === 2) w.mine = Math.min(1, w.mine + step); else w.hers = Math.min(1, w.hers + step);
      if ((running === 2 ? w.mine : w.hers) >= 1) { auto.set(0); runOnJS(onCup)(running - 1); }
    }

    // the whole pot into the pail
    if (landing && running === TO_PAIL && w.level > 0) { w.level = Math.max(0, w.level - dt / 1.7); if (w.level <= 0) { w.steep = 0; w.mine = 0; w.hers = 0; auto.set(0); hold.set(FREE); runOnJS(onDumped)(); } }

    // the water swings after the pot, and settles
    const nowX = mix(p.x, pose.x, soft(p.snap / .6)), moved = (nowX - wasX) / Math.max(.004, dt), push = clamp((moved - w.speed) / Math.max(.004, dt), -5200, 5200); w.speed = moved;
    if (!still) {
      w.swing += (push * .0055 - w.lean * 62 - w.swing * 3.4) * dt; w.lean = clamp(w.lean + w.swing * dt, -.42, .42);
      w.sway = clamp(Math.max(w.sway - dt * .55, Math.min(.55, Math.abs(moved) / 1500), w.pour * .16), 0, .6);
    }
    if (brewing) w.steep = Math.min(1, w.steep + dt * 1000 / brewMs);
    w.lid = near(w.lid, lidded && w.level > .9 || w.lid > .5 && lidded ? 1 : 0, dt * 1.3);
    // They drink together: both cups go down while she sips, and the pot is emptied for the next one.
    if (drinking) { w.sipping += dt; const at = w.sipping; w.sip = soft((at - .8) / .45) * (1 - soft((at - 4.6) / .45)); const left = 1 - soft((at - 1.3) / 3.4); w.mine = Math.min(w.mine, left); w.hers = Math.min(w.hers, left); w.level = Math.min(w.level, Math.max(0, 1 - at / 3.6) * .3); }
    else if (phase === 'fill' && w.sipping > 0) { w.sipping = 0; w.sip = 0; w.steep = 0; w.level = 0; w.mine = 0; w.hers = 0; }
    water.set(w);
    const y = { ...toys.value }; y.lamp = near(y.lamp, lampOn ? 1 : 0, dt * 2.2); y.open = near(y.open, boxOpen ? 1 : 0, dt * 2.2); y.glass = near(y.glass, iced ? 1 : 0, dt * 2.6);
    // Opened after dark it is dark from the start; night falls slowly only while they sit there.
    y.night = y.night < 0 ? (night ? 1 : 0) : near(y.night, night ? 1 : 0, dt * .5);
    if (y.open > .5 && !still) y.turn += dt * .24; if (y.open <= 0) y.turn = 0;
    toys.set(y);
  }, false);
  useEffect(() => { frames.setActive(ready); return () => frames.setActive(false); }, [frames, ready]);

  const potMove = useDerivedValue(() => { const p = pot.value, to = poseOf(p.cup, MINE_POSE, PAIL_POSE), go = soft(p.snap / .6), flip = Math.abs(p.flip) < .1 ? .1 : p.flip;
    return [{ translateX: mix(p.x, to.x, go) }, { translateY: mix(p.y, to.y, go) }, { scaleX: flip }, { rotate: POT.tilt * RAD * soft((p.snap - .5) / .5) }, { translateX: -POT.w / 2 }, { translateY: -POT.h / 2 }]; });
  const kettleMove = useDerivedValue(() => { const k = kettle.value, go = soft(k.snap / .6);
    return [{ translateX: mix(k.x, KETTLE_POSE.x, go) }, { translateY: mix(k.y, KETTLE_POSE.y, go) }, { rotate: KETTLE.tilt * RAD * soft((k.snap - .5) / .5) + (canFill && good && !still && hold.value === FREE ? Math.sin(time.value * 9) * .022 * soft((Math.sin(time.value * 1.4) - .55) / .3) : 0) }, { translateX: -KETTLE.w / 2 }, { translateY: -KETTLE.h / 2 }]; });
  const lidMove = useDerivedValue(() => { const p = pot.value, on = soft(water.value.lid), to = poseOf(p.cup, MINE_POSE, PAIL_POSE), go = soft(p.snap / .6), turn = POT.tilt * RAD * soft((p.snap - .5) / .5), dx = 23, dy = -42, flip = Math.abs(p.flip) < .1 ? .1 : p.flip;
    const x = mix(p.x, to.x, go) + flip * (dx * Math.cos(turn) - dy * Math.sin(turn)), y = mix(p.y, to.y, go) + dx * Math.sin(turn) + dy * Math.cos(turn);
    return [{ translateX: mix(LID.x, x, on) }, { translateY: mix(LID.y, y, on) - Math.sin(on * Math.PI) * 120 }, { scaleX: on > .99 ? flip : 1 }, { rotate: turn * on }, { translateX: -LID.w / 2 }, { translateY: -LID.h / 2 }]; });
  const potShade = useDerivedValue(() => clamp(1 - Math.hypot(pot.value.x - POT.x, pot.value.y - POT.y) / 130 - pot.value.snap)), kettleShade = useDerivedValue(() => clamp(1 - Math.hypot(kettle.value.x - KETTLE.x, kettle.value.y - KETTLE.y) / 130 - kettle.value.snap)), lidShade = useDerivedValue(() => clamp(1 - water.value.lid * 5));
  const drink = useDerivedValue(() => water.value.sip), hers = useDerivedValue(() => clamp(water.value.hers * 1.6) * .92), hersUp = useDerivedValue(() => clamp(water.value.hers * 1.6) * .92 * water.value.sip);
  const rest = useDerivedValue(() => 1 - soft((water.value.sip - .5) * 2)), hersRest = useDerivedValue(() => hers.value * (1 - water.value.sip));
  const glow = useDerivedValue(() => .30 + .22 * Math.sin(time.value * 2.4));
  const cupShown = useDerivedValue(() => 1 - soft(toys.value.glass * 2)), glassShown = useDerivedValue(() => soft(toys.value.glass * 2 - 1));
  const float = useDerivedValue(() => [{ translateY: Math.sin(time.value * .9) * 4 }]);
  if (!art || !scene) return null;
  const { picture } = view, fx = waters(), rgb = Skia.Color(`rgb(${made.map(part => Math.round(part * 255)).join(',')})`);
  const behind = <ImageShader image={scene} rect={{ x: picture.x, y: picture.y, width: picture.w, height: picture.h }} fit="fill" tx="clamp" ty="clamp" sampling={SMOOTH} />;
  const next = dark && (phase === 'fill' || phase === 'pour') ? [pail.x, pail.y + 58, 118] : phase === 'fill' && good ? [KETTLE.x + 6, KETTLE.y + 78, 112] : phase === 'pour' ? [POT.x + 20, POT.y + 104, 140] : null;
  return <Surface>
    <Group transform={[{ scale: view.scale }, { translateX: -view.x }, { translateY: -view.y }]}>
      <Pic image={scene} {...picture} />
      <Pic image={art.shadow} x={pail.x - 74} y={pail.y + 26} w={206} h={74} /><Pic image={art.pail} x={pail.x - PAIL.w / 2} y={pail.y - PAIL.h / 2} w={PAIL.w} h={PAIL.h} />
      <Pic image={art.rest} {...HER.rest} opacity={rest} />
      <Pic image={art.restTea} {...HER.restTea} opacity={hersRest}><BlendColor color={rgb} mode="srcIn" /></Pic>
      <Pic image={art.drink} {...HER.drink} opacity={drink} /><Pic image={art.drinkTea} {...HER.drinkTea} opacity={hersUp}><BlendColor color={rgb} mode="srcIn" /></Pic>
      <Pic image={art.front} {...FRONT} />
      <Group transform={float}><Pic image={art.cabinet} {...cabinet} />{TEA_INGREDIENTS.map((item, index) => item === 'milk' && held === 'milk' ? null : <Pic key={item} image={art[JAR[item]]} x={vessels[index].x - vessels[index].w / 2} y={vessels[index].y - vessels[index].h / 2} w={vessels[index].w} h={vessels[index].h} />)}</Group>
      {next ? <Oval x={next[0] - next[2]} y={next[1] - next[2] * .42} width={next[2] * 2} height={next[2] * .84} opacity={glow}><RadialGradient c={vec(next[0], next[1])} r={next[2]} colors={['#FFF1B8', '#FFE08A88', '#FFE08A00']} /></Oval> : null}
      <Pic image={art.shadow} x={POT.x - 62} y={POT.y + 62} w={230} h={86} opacity={potShade} /><Pic image={art.shadow} x={KETTLE.x - 46} y={KETTLE.y + 58} w={150} h={56} opacity={kettleShade} />
      <Pic image={art.shadow} x={LID.x - 48} y={LID.y + 12} w={124} h={44} opacity={lidShade} /><Pic image={art.shadow} x={CUP.x - 74} y={CUP.y + 22} w={182} h={62} opacity={cupShown} /><Pic image={art.shadow} x={GLASS.x - 36} y={GLASS.y + 54} w={118} h={46} opacity={glassShown} />
      <Lamp art={art} table={table} /><MusicBox art={art} table={table} />

      <Group transform={kettleMove}><Pic image={art.kettle} x={0} y={0} w={KETTLE.w} h={KETTLE.h} /></Group>
      <Group opacity={cupShown} transform={[{ translateX: CUP.x - CUP.w / 2 }, { translateY: CUP.y - CUP.h / 2 }]}><Pic image={art.cup} x={0} y={0} w={CUP.w} h={CUP.h} /><CupTea table={table} effect={fx.cup} made={made} body={body} foam={foamOf(inPot)} /></Group>
      <Group opacity={glassShown} transform={[{ translateX: GLASS.x - GLASS.w / 2 }, { translateY: GLASS.y - GLASS.h / 2 }]}><Pic image={art.glass} x={0} y={0} w={GLASS.w} h={GLASS.h} />
        <GlassTea table={table} effect={fx.glass} made={made} body={body} foam={foamOf(inPot)} ice={art.ice}>{behind}</GlassTea><Pic image={art.glass} x={0} y={0} w={GLASS.w} h={GLASS.h} opacity={.5} /></Group>
      <Stream table={table} effect={fx.stream} made={made} body={body} front={false}>{behind}</Stream>
      <Group transform={potMove}>
        <Pic image={art.pot} x={0} y={0} w={POT.w} h={POT.h} />
        <Group>{places.map((item, slot) => item && <Settled key={item} art={art} item={item} slot={slot} table={table} dry />)}</Group>
        <PotTea table={table} effect={fx.pot} made={made} dye={dye} body={body} milk={inPot.includes('milk')} foam={foamOf(inPot)} mine={MINE_POSE} pail={PAIL_POSE}>{behind}</PotTea>
        <Group>{places.map((item, slot) => item && <Settled key={item} art={art} item={item} slot={slot} table={table} dry={false} />)}</Group>
      </Group>
      <Stream table={table} effect={fx.stream} made={made} body={body} front>{behind}</Stream>
      <Group transform={potMove}><Pic image={art.pot} x={0} y={0} w={POT.w} h={POT.h} opacity={.42} /></Group>
      <Group transform={lidMove}><Pic image={art.lid} x={0} y={0} w={LID.w} h={LID.h} /></Group>
      {iced ? null : <><Steam table={table} effect={fx.steam} from="pot" /><Steam table={table} effect={fx.steam} from="mine" /><Steam table={table} effect={fx.steam} from="hers" /><Steam table={table} effect={fx.steam} from="kettle" /></>}
      {held ? <Held art={art} item={held} table={table} /> : null}
      {night ? <Night table={table} view={view} cabinet={cabinet} light={fx.moonlight} glow={fx.glow} fly={fx.firefly} still={still}>{behind}</Night> : null}
    </Group>
  </Surface>;
}
/** Mounted only once every picture is in, so it is there from its first moment until it closes. */
function Surface({ children }: { children: ReactNode }) {
  const canvas = useTeaCanvasClose();
  return <Canvas ref={canvas} style={StyleSheet.absoluteFill} pointerEvents="none">{children}</Canvas>;
}
/** After dark: the light the whole table lies in, then what shines by itself. Not drawn at all by day. */
function Night({ table, view, cabinet, light, glow, fly, still, children }: { table: TeaTable; view: ReturnType<typeof teaLayout>['view']; cabinet: ReturnType<typeof teaLayout>['cabinet']; light: SkRuntimeEffect; glow: SkRuntimeEffect; fly: SkRuntimeEffect; still: boolean; children: ReactNode }) {
  const { width, height } = useWindowDimensions(), box = { x: view.x, y: view.y, width: width / view.scale, height: height / view.scale };
  const lit = useDerivedValue(() => { const y = table.toys.value; return { t: table.time.value, night: Math.max(0, y.night), lamp: soft(y.lamp), box: soft(y.open), bud: [LAMP.x + (LAMP.bud[0] - .5) * LAMP.w, LAMP.y + (LAMP.bud[1] - .5) * LAMP.h + 14], stand: BOX.stand, her: [HER.rest.x + 210, HER.rest.y + 250], cabinet: [cabinet.x, cabinet.y, cabinet.w, cabinet.h] }; });
  const shine = useDerivedValue(() => ({ t: table.time.value, night: Math.max(0, table.toys.value.night), moon: [560, 330], cabinet: [cabinet.x, cabinet.y, cabinet.w, cabinet.h], her: [HER.rest.x + 235, HER.rest.y + 300] }));
  return <><Rect {...box} blendMode="multiply"><Shader source={light} uniforms={lit} /></Rect><Rect {...box} height={Math.max(0, Math.min(box.height, LAKE_ENDS - box.y))} blendMode="plus"><Shader source={glow} uniforms={shine}>{children}</Shader></Rect>
    {FIREFLIES.map((_, index) => <Firefly key={index} index={index} table={table} effect={fly} still={still} />)}</>;
}
function Firefly({ index, table, effect, still }: { index: number; table: TeaTable; effect: SkRuntimeEffect; still: boolean }) {
  const { x, y, goX, goY, fromX, fromY, wink, winkFrom } = FIREFLIES[index];
  const move = useDerivedValue(() => { const go = still ? 0 : table.time.value; return [{ translateX: x + Math.sin(go * goX + fromX) * 70 }, { translateY: y + Math.sin(go * goY + fromY) * 46 }]; });
  const uniforms = useDerivedValue(() => ({ wink: Math.max(0, table.toys.value.night) * (.35 + .65 * Math.pow(.5 + .5 * Math.sin(table.time.value * wink + winkFrom), 2)) }));
  return <Group transform={move}><Rect x={-FIREFLY_REACH} y={-FIREFLY_REACH} width={FIREFLY_REACH * 2} height={FIREFLY_REACH * 2} blendMode="plus"><Shader source={effect} uniforms={uniforms} /></Rect></Group>;
}
const foamOf = (pot: readonly TeaIngredient[]) => (pot.includes('matcha') ? .75 : pot.includes('milk') ? .35 : 0);
const JAR = { coffee: 'jarCoffee', leaves: 'jarLeaves', matcha: 'jarMatcha', flowers: 'jarFlowers', milk: 'milk', honey: 'jarHoney', lemon: 'jarLemon', orange: 'jarOrange', strawberry: 'jarStrawberry', blueberry: 'jarBlueberry', mint: 'jarMint', ice: 'jarIce' } as const;
const WET = { coffee: 'coffee', flowers: 'wetFlowers', matcha: 'wetMatcha', lemon: 'wetLemon', leaves: 'wetLeaves', honey: 'wetHoney', milk: 'wetMilk', orange: 'orange', strawberry: 'strawberry', blueberry: 'blueberry', mint: 'mint', ice: 'ice' } as const;

function Held({ art, item, table }: { art: Art; item: TeaIngredient; table: TeaTable }) {
  const size = HANDS[item], index = TEA_INGREDIENTS.indexOf(item);
  const move = useDerivedValue(() => { const h = table.hand.value, up = h.act === 3 ? 1 - .3 * soft(h.at / .5) : .7 + .58 * soft(h.at / .2), small = h.act === 1 ? mix(up, .62, soft((h.at - .2) / .3)) : h.act === 4 ? mix(up, .55, soft((h.at - .45) / .3)) : up, tipped = h.act === 2 || h.act === 5, tilt = tipped ? HAND_TILT[index] * soft((h.at - .2) / .3) * (1 - soft((h.at - 1.5) / .25)) : 0;
    return [{ translateX: h.x }, { translateY: h.y }, { rotate: tilt * RAD }, { scale: tipped ? 1 : small }, { translateX: -size.w / 2 }, { translateY: -size.h / 2 }]; });
  const opacity = useDerivedValue(() => { const h = table.hand.value; return h.act === 4 ? 1 - soft((h.at - .68) / .12) : 1; });
  return <Group transform={move} opacity={opacity}><Pic image={art[item]} x={0} y={0} w={size.w} h={size.h} /></Group>;
}

const FLOAT_X = [-32, 33, -6, 14], FLOAT_Y = [-5, 0, 12, -14];
/** What lies in the pot: on its floor while it is dry, afloat once the water is in. Powder, honey and milk become the water. */
function Settled({ art, item, slot, table, dry }: { art: Art; item: TeaIngredient; slot: number; table: TeaTable; dry: boolean }) {
  const solid = !(item === 'matcha' || item === 'honey' || item === 'milk'), image = dry && solid ? art[item] : art[WET[item]], size = HANDS[item], own = WET[item] === item, w = dry ? solid ? 60 : 84 : item === 'lemon' ? 62 : item === 'ice' || item === 'orange' ? 54 : own ? 50 : 80, h = solid && (dry || own) ? w * size.h / size.w : w * (dry ? .5 : .82);
  const move = useDerivedValue(() => { const now = table.water.value, up = soft((now.level - .08) / .3), t = table.time.value, bob = Math.sin(t * 1.5 + slot * 2.1), x = 152 + mix(FLOOR_X[slot], FLOAT_X[slot] + Math.sin(t * .31 + slot * 2) * 7, up) * (now.level < .5 ? .85 : 1);
    const lean = Math.tan(clamp(now.lean - POT.tilt * RAD * soft((table.pot.value.snap - .5) / .5), -.75, .75));
    return [{ translateX: x }, { translateY: mix(POT_FLOOR - h * .28 + FLOOR_Y[slot], potSurface(now.level) + FLOAT_Y[slot] + lean * (x - 152) + bob * (1.2 + now.sway * 6), up) }, { rotate: up * (Math.sin(t * .23 + slot) * .22) }, { scaleY: mix(1, .74, up) }]; });
  const opacity = useDerivedValue(() => { const now = table.water.value, up = soft((now.level - .06) / .22); if (now.steep > .4 && dry) return 0; const last = soft(now.level / .16); return dry ? 1 - up : solid ? last * up * (item === 'leaves' ? 1 - .35 * now.steep : item === 'coffee' ? 1 - soft(now.steep * 1.6) : item === 'ice' ? .9 : .96) : 0; });
  return <Group transform={move} opacity={opacity}>{dry && item === 'milk' ? <Oval x={-46} y={-15} width={92} height={32}><RadialGradient c={vec(-6, -2)} r={48} colors={['#FFFEFA', '#FBF3E2', '#E9DCC2']} /></Oval> : null}<Pic image={image} x={-w / 2} y={-h / 2} w={w} h={h} /></Group>;
}

interface WaterProps { table: TeaTable; effect: SkRuntimeEffect; made: [number, number, number]; body: number; children?: ReactNode }
function PotTea({ table, effect, made, dye, body, milk, foam, mine: MINE_POSE, pail: PAIL_POSE, children }: WaterProps & { dye: [number, number, number]; milk: boolean; foam: number; mine: Pose; pail: Pose }) {
  const uniforms = useDerivedValue(() => { const p = table.pot.value, w = table.water.value, to = poseOf(p.cup, MINE_POSE, PAIL_POSE), go = soft(p.snap / .6), turn = POT.tilt * RAD * soft((p.snap - .5) / .5), flip = p.flip < 0 ? -1 : 1;
    return { at: [mix(p.x, to.x, go) - POT.w / 2, mix(p.y, to.y, go) - POT.h / 2], turn, flip, t: table.time.value, level: w.level, steep: w.steep, lean: flip * w.lean - turn, sway: w.sway, pour: w.pour, fall: [0, -.12], dye, made, body, milk: milk ? 1 : 0, foam: foam * w.steep }; });
  return <Rect x={62} y={112} width={182} height={150}><Shader source={effect} uniforms={uniforms}>{children}</Shader></Rect>;
}
function CupTea({ table, effect, made, body, foam }: WaterProps & { foam: number }) {
  const uniforms = useDerivedValue(() => { const w = table.water.value; return { t: table.time.value, level: w.mine, pour: w.minePour, fall: [.05, 0], made, body, foam }; });
  return <Rect x={22} y={0} width={116} height={64}><Shader source={effect} uniforms={uniforms} /></Rect>;
}
/** The cold drink in the glass, with ice at the top of it. */
function GlassTea({ table, effect, made, body, foam, ice, children }: WaterProps & { foam: number; ice: SkImage }) {
  const uniforms = useDerivedValue(() => { const w = table.water.value; return { at: [GLASS.x - GLASS.w / 2, GLASS.y - GLASS.h / 2], t: table.time.value, level: w.mine, pour: w.minePour, made, body, foam }; });
  const iceIn = useDerivedValue(() => clamp(table.water.value.mine * 4) * .92), up = useDerivedValue(() => [{ translateX: GLASS.w / 2 }, { translateY: glassSurface(table.water.value.mine) + 5 + Math.sin(table.time.value * 1.7) * .8 }, { rotate: Math.sin(table.time.value * .6) * .05 }]);
  return <><Rect x={0} y={0} width={GLASS.w} height={GLASS.h}><Shader source={effect} uniforms={uniforms}>{children}</Shader></Rect><Group transform={up} opacity={iceIn}><Pic image={ice} x={-25} y={-22} w={50} h={43} /></Group></>;
}
function Lamp({ art, table }: { art: Art; table: TeaTable }) {
  const lit = useDerivedValue(() => soft(table.toys.value.lamp)), light = useDerivedValue(() => soft(table.toys.value.lamp) * (.86 + .08 * Math.sin(table.time.value * 2.1) + .05 * Math.sin(table.time.value * 5.3)));
  const x = LAMP.x - LAMP.w / 2, y = LAMP.y - LAMP.h / 2, bx = x + LAMP.bud[0] * LAMP.w, by = y + LAMP.bud[1] * LAMP.h + 14, floor = y + LAMP.h - 12;
  return <><Pic image={art.shadow} x={x + 4} y={floor - 26} w={150} h={52} />
    <Oval x={bx - 150} y={floor - 66} width={300} height={132} opacity={light}><RadialGradient c={vec(bx, floor)} r={150} colors={['#FFDC94AA', '#FFCF7A44', '#FFCF7A00']} /></Oval>
    <Pic image={art.lamp} x={x} y={y} w={LAMP.w} h={LAMP.h} /><Pic image={art.lampLit} x={x} y={y} w={LAMP.w} h={LAMP.h} opacity={lit} />
    <Oval x={bx - 105} y={by - 105} width={210} height={210} opacity={light}><RadialGradient c={vec(bx, by)} r={105} colors={['#FFF0C2B0', '#FFDD9050', '#FFD88000']} /></Oval></>;
}
/** The dancer is seen from eight sides; one view melts into the next as she turns. */
function MusicBox({ art, table }: { art: Art; table: TeaTable }) {
  const shut = useDerivedValue(() => 1 - soft(table.toys.value.open * 2.2)), open = useDerivedValue(() => soft(table.toys.value.open * 2.2)), { w, h, views } = BOX.dancer;
  const rise = useDerivedValue(() => { const up = soft((table.toys.value.open - .35) / .65); return [{ translateX: BOX.stand[0] }, { translateY: BOX.stand[1] }, { scale: Math.max(.01, up) }]; });
  const now = useDerivedValue(() => [{ translateX: -(Math.floor(table.toys.value.turn * views) % views) * w - w / 2 }]), next = useDerivedValue(() => [{ translateX: -(Math.floor(table.toys.value.turn * views + 1) % views) * w - w / 2 }]);
  const coming = useDerivedValue(() => soft((table.toys.value.turn * views % 1 - .62) / .38)), clip = { x: -w / 2, y: -h, width: w, height: h };
  return <><Pic image={art.shadow} x={BOX.shut.x - 6} y={BOX.shut.y + BOX.shut.h - 40} w={176} h={62} />
    <Pic image={art.boxShut} {...BOX.shut} opacity={shut} /><Pic image={art.boxOpen} {...BOX.open} opacity={open} />
    <Group transform={rise} opacity={open}><Group clip={clip}><Group transform={now}><Pic image={art.dancer} x={0} y={-h} w={w * views} h={h} /></Group><Group transform={next}><Pic image={art.dancer} x={0} y={-h} w={w * views} h={h} opacity={coming} /></Group></Group></Group></>;
}
const CLEAR = [.86, .95, .95];
function Stream({ table, effect, made, body, front, children }: WaterProps & { front: boolean }) {
  // Into the pot it is drawn between the pot's back and front; into a cup, behind the pot that pours it.
  const show = useDerivedValue(() => { const kind = table.stream.value.kind; return table.stream.value.head > 0 && (kind === 1 || (kind > 3 && kind < TO_PAIL)) === front ? 1 : 0; });
  const move = useDerivedValue(() => [{ translateX: Math.min(table.stream.value.fx, table.stream.value.tx) - 60 }, { translateY: table.stream.value.fy - 4 }]);
  const uniforms = useDerivedValue(() => { const s = table.stream.value, item = TEA_INGREDIENTS[s.kind - 4], powder = item === 'matcha';
    return { at: [Math.min(s.fx, s.tx) - 60, s.fy - 4], t: table.time.value, from: [s.fx, s.fy], to: [s.tx, s.ty], head: s.head, tail: s.tail, powder: powder ? 1 : 0, wide: s.kind === 1 ? 19 : powder ? 20 : item === 'honey' ? 7 : item === 'milk' ? 13 : 12,
      tint: s.kind === 1 ? CLEAR : powder ? [.46, .62, .16] : item === 'honey' ? [.93, .60, .10] : item === 'milk' ? [.99, .965, .92] : made, body: s.kind === 1 ? 0 : item === 'milk' || powder ? 1 : item === 'honey' ? .35 : body > .9 ? 1 : 0 }; });
  return <Group transform={move} opacity={show}><Rect x={0} y={0} width={150} height={260}><Shader source={effect} uniforms={uniforms}>{children}</Shader></Rect></Group>;
}
function Steam({ table, effect, from }: { table: TeaTable; effect: SkRuntimeEffect; from: 'pot' | 'mine' | 'hers' | 'kettle' }) {
  const w = from === 'pot' ? 170 : from === 'mine' ? 110 : from === 'kettle' ? 96 : 64, h = from === 'pot' ? 200 : from === 'mine' ? 130 : from === 'kettle' ? 150 : 84;
  const move = useDerivedValue(() => { const p = table.pot.value, sip = table.water.value.sip; if (from === 'kettle') return [{ translateX: table.kettle.value.x - KETTLE.w * .47 - w / 2 }, { translateY: table.kettle.value.y - KETTLE.h * .06 - h }];
    return from === 'pot' ? [{ translateX: p.x + 23 - w / 2 }, { translateY: p.y - 40 - h }] : from === 'mine' ? [{ translateX: CUP_TEA.x - w / 2 }, { translateY: CUP_TEA.y - h + 8 }] : [{ translateX: HER.cup[0] - w / 2 + sip * 26 }, { translateY: HER.cup[1] - h - sip * 34 }]; });
  const uniforms = useDerivedValue(() => { const now = table.water.value; return { size: [w, h], t: table.time.value + (from === 'mine' ? 7 : from === 'hers' ? 13 : from === 'kettle' ? 21 : 0), heat: from === 'kettle' ? 1.5 * (1 - table.kettle.value.snap) : from === 'pot' ? clamp(now.level * 1.4) * (1 - .55 * now.lid) * (1 - table.pot.value.snap) : from === 'mine' ? now.mine * .9 : now.hers * .55 }; });
  return <Group transform={move}><Rect x={0} y={0} width={w} height={h}><Shader source={effect} uniforms={uniforms} /></Rect></Group>;
}
