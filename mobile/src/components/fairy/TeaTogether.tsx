import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { runOnJS, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MODAL_ORIENTATIONS } from '../../constants/orientation';
import { useAuth } from '../../services/auth';
import { finishTea, startTea, type TeaDrink, type TeaSession } from '../../services/eventReply';
import { useFairyName, withFairyName } from '../../services/fairyName';
import { useAppLocale } from '../../services/locale';
import { useTeaBook } from '../../services/teaBook';
import { almost, drinkIn, drinkOf, ingredientName, isDark, isIced, POT_HOLDS, TEA_INGREDIENTS, teaBody, teaColour, teaName, type TeaIngredient } from '../../services/teaRecipe';
import { cupName, recipeOf, TEA_RECIPES, type TeaRecipe } from '../../services/teaRecipes';
import { usePauseGardenWhile } from '../garden/gardenOverlayPause';
import { AUTO_HERS, AUTO_KETTLE, AUTO_MINE, AUTO_PAIL, FREE, HAND, overPail, overPot, SCENES, TeaCanvas, useTeaTable, WITH_KETTLE, WITH_POT, type TeaPhase } from './TeaCanvas';
import { RecipePicture, TeaRecipeBook } from './TeaRecipeBook';
import { BOX, CUP, HANDS, HER, KETTLE, LAMP, PAIL, placeAt, POT, teaLayout, vesselsOf } from './teaStage';
import { useMusicBox } from './useMusicBox';
import { useTeaNight } from './useTeaNight';
import { TEAS_A_DAY, useTeaDay } from '../../services/teaDay';

const BOOK = require('@/assets/activities/tea/book.webp');
const COPY = {
  en: { title: 'Tea with {fairy}', start: 'What would you like today? Take anything from the cabinet and drop it in the pot.', startNight: 'The moon is on the lake. What shall we make tonight? Take anything from the cabinet.', more: 'That smells lovely. Something else, or shall we pour the hot water?', enough: 'The pot is full. Pour the hot water from the little green kettle.', early: 'Put something in the pot first.', half: 'A little more water.', first: 'That smells lovely. Something else? Whatever you don’t want can go in the little wooden pail.',
    nearly: (add: string, name: string) => `A little ${add} would make it ${name}.`, dark: 'Hmm… I don’t think anyone drinks these together. Drag what you don’t want into the wooden pail, or it will turn into a mystery brew.',
    darkSteep: 'The colour is… getting harder to explain.', darkMade: 'A mystery brew. Shall we really drink it? You can also tip the pot into the pail. If we drink it, our Bond goes down by 1.', dumped: 'All gone. Never mind, let’s make a new pot.', out: (name: string) => `Take the ${name} out`, dump: 'Empty the pot into the pail',
    moreIced: 'A cold one! Something else, or shall we pour the water?', enoughIced: 'The pot is full. Pour the water from the little green kettle.', onlyIce: 'Only ice so far. Add something you like.',
    brewing: 'The water is just right. Let it steep a little while; there is no hurry.', steeping: 'Look, the colour is slowly coming out.', chilling: 'Listen to the ice. Let it all cool down together.', pour: 'It smells ready. Will you pour us each a cup?', mine: 'And one for you, on the table.', hers: 'And one for me, please.',
    dish: (name: string) => `Put ${name} in the pot`, kettle: 'Pour in the water', pot: 'Pour the drink', hersCup: 'Pour {fairy} a cup', mineCup: 'Pour yourself a cup', lamp: 'The little lamp', box: 'The music box',
    sip: { 'flower-tea': 'It tastes a little like the meadow after rain. Hold your cup a while, it warms your hands too.', 'black-tea': 'We don’t have to talk. Drinking it together is nice.', 'milk-tea': 'Soft and round. The kind of cup for the end of a long day.',
      matcha: 'A little bitter first, and something green and quiet after.', coffee: 'So this is what grown-up mornings taste like. I like the smell best.', latte: 'I have a little foam on my nose, don’t I? Don’t laugh.', milk: 'So gentle. I could fall asleep right here.', lemonade: 'Oh, that wakes me up! Bright, like the lake in the morning.', juice: 'It tastes like sunshine that was kept in a fruit.', 'dark-brew': 'Ahem… I’m all right. I finished it with you. Shall we try something else next time?' } satisfies Record<TeaDrink, string>,
    made: (name: string) => name, found: 'A new recipe!', bond: (n: number) => `Our Bond ${n > 0 ? '+' : '−'}${Math.abs(n)}`, today: (n: number, all: number) => ` · ${n} of ${all} today`, full: 'That was our three cups for today. The cabinet is resting now; come and have tea with me again tomorrow.', again: 'For another pot, just take what you like.', book: 'Recipes', leave: 'Close' },
  'zh-Hans': { title: '和小花仙 {fairy} 泡茶', start: '今天想喝点什么？橱窗里喜欢的，都可以拖进壶里。', startNight: '月亮落在湖里了。今晚想喝点什么？橱窗里的都可以拖进壶里。', more: '好香。还要再放一点，还是倒上热水？', enough: '壶里满满的了，用青瓷小壶倒热水吧。', early: '先往壶里放一点喜欢的吧。', half: '再倒一点水。', first: '好香。还要再放一点吗？放错了，就拖到地上的小木桶里。',
    nearly: (add: string, name: string) => `再加一点${add}，就是${name}啦。`, dark: '嗯……这几样放在一起，好像没人这么喝。不要的拖进小木桶吧，不然会变成黑暗料理哦。',
    darkSteep: '这个颜色……越来越看不懂了。', darkMade: '黑暗料理泡好了……真的要喝吗？整壶倒进小木桶也可以。喝下去的话，亲密度会减 1。', dumped: '倒掉啦。没关系，我们重新泡一壶。', out: (name: string) => `把${name}拿出来`, dump: '整壶倒进小木桶',
    moreIced: '今天喝冰的呀。还要再放一点，还是倒上水？', enoughIced: '壶里满满的了，用青瓷小壶倒水吧。', onlyIce: '只有冰块呢，再放一点喜欢的吧。',
    brewing: '水温刚刚好。让它慢慢泡一会儿，不着急。', steeping: '你看，颜色一点一点出来了。', chilling: '听，冰块叮叮当当的。等它们一起凉下来。', pour: '闻起来好了，给我们各倒一杯吧。', mine: '桌上那杯是你的，也倒满吧。', hers: '也给我倒一杯吧。',
    dish: (name: string) => `把${name}放进壶里`, kettle: '倒水', pot: '倒出来', hersCup: '给小花仙 {fairy} 倒一杯', mineCup: '给自己倒一杯', lamp: '小台灯', box: '八音盒',
    sip: { 'flower-tea': '有一点雨后草地的味道。杯子先捧一会儿吧，手也会跟着暖起来。', 'black-tea': '不说话也没关系，这样一起喝着就很好。', 'milk-tea': '软软的，圆圆的。忙了一天，就该喝这一杯。',
      matcha: '先有一点苦，后面是安安静静的绿色味道。', coffee: '原来大人的早晨是这个味道。我最喜欢闻它。', latte: '我鼻尖上是不是沾到奶泡了？不许笑。', milk: '好温柔的味道，我都想在这儿睡着了。', lemonade: '哇，一下子就醒了！亮亮的，像早晨的湖面。', juice: '像把一小块阳光喝进去了。', 'dark-brew': '咳、咳……没事，我陪你喝完了。下次我们换个搭配，好不好？' } satisfies Record<TeaDrink, string>,
    made: (name: string) => name, found: '解锁新食谱！', bond: (n: number) => `亲密度 ${n > 0 ? '+' : '−'}${Math.abs(n)}`, today: (n: number, all: number) => ` · 今天 ${n}/${all}`, full: '今天的三杯都喝完啦。橱窗先歇一歇，明天再来找我喝茶吧。', again: '想再做一壶，直接拿喜欢的就好。', book: '图鉴', leave: '关闭' },
};
const DRINK_MS = 5600;
const BREW_MS = 8600; // a little over the server's shortest brew (TEA_RULES.minBrewMs)
const TIPPED = TEA_INGREDIENTS.map(item => 'spout' in HANDS[item]);

// The tea table (owner, 2026-12-28/29): one painted scene with real water in it. Take something from the floating cabinet and
// let it fall into the glass pot, hold the kettle over it, let it steep, then hold the pot over each cup. A tap does the same as the
// drag, so it also works with a screen reader. What is not wanted goes from the pot into the pail on the ground, and so does a whole
// pot; what is no drink (teaRecipe.ts) is a dark brew, and drinking it costs a Bond point (owner, 2026-12-31). Three teas a day (services/teaDay.ts): after the
// third she says so and nothing more can be made until tomorrow; the lamp, the music box and the recipe book still answer.
export function TeaTogether({ onClose }: { onClose: () => void }) {
  const locale = useAppLocale(), copy = withFairyName(COPY[locale], useFairyName());
  const { width: w, height: h } = useWindowDimensions(), insets = useSafeAreaInsets(), { left, top, right } = insets, still = useReducedMotion();
  const layout = teaLayout(w, h, { left, top, right }), vessels = vesselsOf(layout.cabinet), { view } = layout;
  const { made: known, add } = useTeaBook(useAuth().identity?.uid), music = useMusicBox(), night = useTeaNight(), day = useTeaDay(useAuth().identity?.uid), [lampOn, setLampOn] = useState(night), [bookOpen, setBookOpen] = useState(false);
  const table = useTeaTable();
  const [ready, setReady] = useState(false), [phase, setPhase] = useState<TeaPhase>('fill'), [places, setPlaces] = useState<(TeaIngredient | null)[]>([]), [held, setHeld] = useState<TeaIngredient | null>(null), [dumped, setDumped] = useState(false);
  // Each thing keeps its place in the pot when another is taken out.
  const pot = useMemo(() => places.filter((item): item is TeaIngredient => item !== null), [places]);
  const [early, setEarly] = useState(false), [half, setHalf] = useState(false), [steeping, setSteeping] = useState(false), [halfway, setHalfway] = useState(false), [filled, setFilled] = useState<number[]>([]);
  /** The tea just drunk: her words about it stay until something new is put in the pot. */
  const [last, setLast] = useState<{ drink: TeaDrink; name: string; gain: string; recipe: TeaRecipe | null; found: boolean } | null>(null);
  const session = useRef<TeaSession | 'full' | null>(null), mounted = useRef(true), dragged = useSharedValue(-1);
  usePauseGardenWhile(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (phase !== 'steep') return;
    let live = true;
    const waiting: ReturnType<typeof setTimeout>[] = [];
    // The steeping is counted from the server's answer, so pouring is never too early for it.
    void startTea(drinkOf(pot)).then(started => {
      if (!live) return;
      session.current = started; setSteeping(true);
      waiting.push(setTimeout(() => setHalfway(true), BREW_MS / 2), setTimeout(() => setPhase('pour'), BREW_MS));
    });
    return () => { live = false; waiting.forEach(clearTimeout); };
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  function fresh() { setPlaces([]); setFilled([]); setSteeping(false); setHalfway(false); setHalf(false); setEarly(false); setPhase('fill'); }
  // Nothing to press and nothing closes: once they have drunk it, the table is ready for the next pot.
  useEffect(() => {
    if (phase !== 'drink') return;
    const next = setTimeout(() => { fresh(); }, DRINK_MS);
    return () => clearTimeout(next);
  }, [phase]);

  const made = useMemo(() => teaColour(pot), [pot]), dye = useMemo(() => { const clear = pot.filter(item => item !== 'milk'); return teaColour(clear.length ? clear : pot); }, [pot]);
  // What was tapped while the hand was still busy waits its turn.
  const [queue, setQueue] = useState<number[]>([]), coming = [...pot, ...(held && !pot.includes(held) ? [held] : []), ...queue.map(index => TEA_INGREDIENTS[index])];
  const resting = day.full && phase === 'fill' && !pot.length, free = TEA_INGREDIENTS.map(item => phase === 'fill' && !day.full && coming.length < POT_HOLDS && !coming.includes(item)), iced = isIced(pot), drinkable = pot.some(item => item !== 'ice'), good = drinkIn(pot) !== null, way = almost(pot), dark = isDark(pot) && !way, canFill = phase === 'fill' && drinkable && coming.length === pot.length;
  const added = (index: number) => { const item = TEA_INGREDIENTS[index]; setEarly(false); setLast(null); setDumped(false); setPlaces(now => { if (now.includes(item)) return now; const free = now.indexOf(null); return free < 0 ? [...now, item] : now.map((had, at) => (at === free ? item : had)); }); };
  function cupFull(which: number) {
    const cups = filled.includes(which) ? filled : [...filled, which];
    setFilled(cups);
    if (cups.length < 2) return;
    table.hold.set(FREE); setPhase('drink');
    const done = session.current, recipe = recipeOf(pot), drunk = { drink: drinkOf(pot), name: cupName(pot, locale), gain: '', recipe, found: Boolean(recipe && add(recipe.id)) };
    session.current = null; setLast(drunk);
    if (!done) day.had();
    else if (done === 'full') day.had({ count: TEAS_A_DAY, limit: TEAS_A_DAY });
    else void finishTea(done.id).then(({ awarded, today }) => { day.had(today); if (mounted.current && awarded) setLast(now => now && { ...now, gain: copy.bond(awarded) + (today ? copy.today(today.count, today.limit) : '') }); });
  }
  const take = (index: number) => setHeld(TEA_INGREDIENTS[index]);
  const scoop = (index: number) => { const item = TEA_INGREDIENTS[index]; setLast(null); setHalf(false); setHeld(item); setPlaces(now => now.map(had => (had === item ? null : had))); };
  const canDump = phase === 'pour' && !filled.length;
  // The tea not drunk costs nothing and is none of today's three.
  const emptied = () => { session.current = null; setDumped(true); fresh(); };
  const refused = () => { if (phase === 'fill' && !drinkable && !day.full) setEarly(true); };
  const watered = () => { if (phase === 'fill' && table.water.get().level > .02 && table.water.get().level < 1) setHalf(true); };

  const { pail } = layout, taken = places.map(item => item !== null), lies = places.map(item => (item ? TEA_INGREDIENTS.indexOf(item) : -1));
  const grip = useSharedValue({ x: 0, y: 0 }), down = useSharedValue({ x: 0, y: 0 }), { scale } = view, lift = 34 / scale;
  const pan = Gesture.Pan().minDistance(4).maxPointers(1)
    // Where the finger came down: by the time a quick drag begins, it is already past the thing it took.
    .onBegin(event => { 'worklet'; down.set({ x: event.x, y: event.y }); })
    .onStart(() => {
      'worklet';
      const x = down.get().x / scale + view.x, y = down.get().y / scale + view.y;
      if (table.auto.value || table.hold.value !== FREE) return;
      if (phase === 'pour' && Math.abs(x - POT.x) < 150 && Math.abs(y - POT.y) < 160) { grip.set({ x: POT.x - x, y: POT.y - y }); table.finger.set({ x: POT.x, y: POT.y }); table.hold.set(WITH_POT); return; }
      if (phase === 'fill' && Math.abs(x - KETTLE.x) < 92 && Math.abs(y - KETTLE.y) < 112) {
        if (!canFill) { runOnJS(refused)(); return; }
        grip.set({ x: KETTLE.x - x, y: KETTLE.y - y }); table.finger.set({ x: KETTLE.x, y: KETTLE.y }); table.hold.set(WITH_KETTLE); return;
      }
      const place = phase === 'fill' ? placeAt(x, y, taken) : -1;
      if (place >= 0 && table.hand.value.item < 0) {
        grip.set({ x: 0, y: -lift }); table.finger.set({ x, y: y - lift }); table.hand.set({ x, y, act: 0, at: 0, item: lies[place], told: false, scoop: true }); table.hold.set(HAND);
        runOnJS(scoop)(lies[place]); return;
      }
      const best = vessels.findIndex(({ press }, index) => free[index] && Math.abs(x - press.x) < press.w / 2 && Math.abs(y - press.y) < press.h / 2);
      if (best < 0 || (table.hand.value.item >= 0 && table.hand.value.act !== 3)) return;
      grip.set({ x: 0, y: -lift }); table.finger.set({ x, y: y - lift }); table.hand.set({ x: vessels[best].x, y: vessels[best].y, act: 0, at: 0, item: best, told: false, scoop: false }); table.hold.set(HAND);
      runOnJS(take)(best);
    })
    .onUpdate(event => { 'worklet'; if (table.hold.value !== FREE) table.finger.set({ x: event.x / scale + view.x + grip.get().x, y: event.y / scale + view.y + grip.get().y }); })
    .onFinalize(() => {
      'worklet';
      if (table.hold.value === FREE) return;
      if (table.hold.value === HAND) { const at = table.finger.value, item = table.hand.value.item; table.hand.set({ ...table.hand.get(), act: overPail(at.x, at.y, pail) && table.hand.value.scoop ? TIPPED[item] ? 5 : 4 : table.hand.value.scoop ? TIPPED[item] ? 2 : 1 : overPot(at.x, at.y) ? TIPPED[item] ? 2 : 1 : 3, at: 0 }); }
      if (table.hold.value === WITH_KETTLE) runOnJS(watered)();
      table.hold.set(FREE); dragged.set(table.time.get());
    });

  const pressed = (then: () => void) => () => { if (table.time.get() - dragged.get() > .3 && !table.auto.get() && table.hold.get() === FREE) then(); };
  const drop = (index: number) => { table.hand.set({ x: vessels[index].x, y: vessels[index].y, act: TIPPED[index] ? 2 : 1, at: 0, item: index, told: false, scoop: false }); take(index); };
  const newest = pot[pot.length - 1], toss = () => { if (held || !newest) return; const item = TEA_INGREDIENTS.indexOf(newest); table.hand.set({ x: POT.x + 20, y: POT.y - 30, act: TIPPED[item] ? 5 : 4, at: 0, item, told: false, scoop: true }); scoop(item); };
  useEffect(() => { if (!held && queue.length) { const [first, ...rest] = queue; setQueue(rest); drop(first); } }, [held, queue]); // eslint-disable-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect -- the hand is free: on to the next one
  const pour = (which?: number) => { const cup = which ?? [2, 1].find(each => !filled.includes(each)); if (cup) table.auto.set(cup === 2 ? AUTO_HERS : AUTO_MINE); };
  const at = (x: number, y: number, bw: number, bh: number) => { const width = Math.max(44, bw * scale), height = Math.max(44, bh * scale); return { left: (x - view.x) * scale - width / 2, top: (y - view.y) * scale - height / 2, width, height }; };
  const nameIn = (made: readonly TeaIngredient[]) => (locale === 'zh-Hans' ? teaName(made, locale) : `${/^[aeiou]/i.test(teaName(made, locale)) ? 'an' : 'a'} ${teaName(made, locale).toLowerCase()}`);
  const words = resting ? copy.full : last && phase !== 'drink' && last.found ? '' : last ? copy.sip[last.drink] : phase === 'fill' ? !pot.length ? early ? copy.early : dumped ? copy.dumped : night ? copy.startNight : copy.start : !drinkable ? copy.onlyIce : dark ? copy.dark : way ? copy.nearly(way.add.map(item => ingredientName(item, locale)).join(locale === 'zh-Hans' ? '和' : ' and '), nameIn(way.pot)) : half ? copy.half : pot.length < POT_HOLDS ? iced ? copy.moreIced : pot.length === 1 ? copy.first : copy.more : iced ? copy.enoughIced : copy.enough
    : phase === 'steep' ? !good && halfway ? copy.darkSteep : iced ? copy.chilling : halfway ? copy.steeping : copy.brewing : phase === 'pour' ? !filled.length ? !good ? copy.darkMade : copy.pour : filled[0] === 2 ? copy.mine : copy.hers : '';
  const { picture } = view;
  return <Modal supportedOrientations={MODAL_ORIENTATIONS} transparent visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
    <GestureHandlerRootView style={styles.root}>
      {!ready ? <Image source={SCENES[view.art]} accessible={false} resizeMode="stretch" style={[styles.scene, { left: (picture.x - view.x) * scale, top: (picture.y - view.y) * scale, width: picture.w * scale, height: picture.h * scale }]} /> : null}
      {!ready && night ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dark]} /> : null}
      <TeaCanvas table={table} layout={layout} vessels={vessels} iced={iced} night={night} lampOn={lampOn} boxOpen={music.open} phase={phase} pot={pot} places={places} good={good} dark={dark || (phase === 'pour' && !good)} canDump={canDump} held={held} brewMs={BREW_MS} steeping={steeping} still={still} made={made} dye={dye} body={teaBody(pot)}
        onReady={() => setReady(true)} onAdded={added} onHandFree={() => setHeld(null)} onWater={() => { setHalf(false); setPhase('steep'); }} onCup={cupFull} onDumped={emptied} />
      <GestureDetector gesture={pan}>
        <View accessibilityViewIsModal accessibilityLabel={copy.title} testID="tea-together" style={styles.touch}>
          {phase === 'fill' ? TEA_INGREDIENTS.map((item, index) => <Pressable key={item} testID={`tea-${item}`} accessibilityRole="button" accessibilityLabel={copy.dish(ingredientName(item, locale))} accessibilityState={{ disabled: !free[index] }} disabled={!free[index]}
            onPress={pressed(() => (held || queue.length ? setQueue(all => [...all, index]) : drop(index)))} style={[styles.spot, at(vessels[index].press.x, vessels[index].press.y, vessels[index].press.w, vessels[index].press.h)]} />) : null}
          {phase === 'fill' ? <Pressable testID="tea-kettle" accessibilityRole="button" accessibilityLabel={copy.kettle} onPress={pressed(() => (canFill ? table.auto.set(AUTO_KETTLE) : refused()))} style={[styles.spot, at(KETTLE.x, KETTLE.y, KETTLE.w, KETTLE.h)]} /> : null}
          {phase === 'fill' && newest || canDump && !good ? <Pressable testID="tea-pail" accessibilityRole="button" accessibilityLabel={phase === 'fill' && newest ? copy.out(ingredientName(newest, locale)) : copy.dump}
            onPress={pressed(() => (phase === 'fill' ? toss() : table.auto.set(AUTO_PAIL)))} style={[styles.spot, at(pail.x, pail.y, PAIL.w, PAIL.h)]} /> : null}
          <Pressable testID="tea-lamp" accessibilityRole="switch" accessibilityLabel={copy.lamp} accessibilityState={{ checked: lampOn }} onPress={pressed(() => setLampOn(on => !on))} style={[styles.spot, at(LAMP.x, LAMP.y, LAMP.w, LAMP.h)]} />
          <Pressable testID="tea-music-box" accessibilityRole="switch" accessibilityLabel={copy.box} accessibilityState={{ checked: music.open }} onPress={pressed(music.toggle)} style={[styles.spot, at(BOX.shut.x + BOX.shut.w / 2, BOX.shut.y + BOX.shut.h / 2, BOX.shut.w, BOX.shut.h)]} />
          {phase === 'pour' ? <>
            <Pressable testID="tea-pot" accessibilityRole="button" accessibilityLabel={copy.pot} onPress={pressed(() => pour())} style={[styles.spot, at(POT.x, POT.y, POT.w, POT.h)]} />
            {!filled.includes(2) ? <Pressable testID="tea-cup-hers" accessibilityRole="button" accessibilityLabel={copy.hersCup} onPress={pressed(() => pour(2))} style={[styles.spot, at(HER.cup[0] + 40, HER.cup[1], 200, 200)]} /> : null}
            {!filled.includes(1) ? <Pressable testID="tea-cup-mine" accessibilityRole="button" accessibilityLabel={copy.mineCup} onPress={pressed(() => pour(1))} style={[styles.spot, at(CUP.x, CUP.y, CUP.w + 20, CUP.h + 20)]} /> : null}
          </> : null}
        </View>
      </GestureDetector>
      <View pointerEvents="none" style={[styles.words, layout.words]}>
        {words ? <Text accessibilityLiveRegion="polite" testID="tea-words" style={styles.said}>{words}</Text> : null}
        {last ? <View style={styles.result}>
          {last.recipe ? <RecipePicture recipe={last.recipe} size={last.found && layout.words.width > 240 ? 72 : 46} /> : null}
          <View style={styles.resultText}>
            {last.found ? <Text testID="tea-found" style={styles.found}>{copy.found}{last.recipe && last.recipe.name[locale] !== last.name ? ` ${last.recipe.name[locale]}` : ''} {known?.length ?? 0} / {TEA_RECIPES.length}</Text> : null}
            <Text testID="tea-made" style={styles.made}>{copy.made(last.name)}</Text>
            {last.gain ? <Text testID="tea-bond" style={styles.bond}>{last.gain}</Text> : null}
          </View>
        </View> : null}
        {last && !resting && phase === 'fill' && !last.found ? <Text style={styles.bond}>{early ? copy.early : copy.again}</Text> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={copy.leave} onPress={onClose} style={[styles.close, { top: insets.top + 12, right: insets.right + 12 }]}><Text style={styles.closeText}>×</Text></Pressable>
      {known ? <Pressable testID="tea-book-open" accessibilityRole="button" accessibilityLabel={`${copy.book} ${known.length} / ${TEA_RECIPES.length}`} onPress={() => setBookOpen(true)} style={({ pressed }) => [styles.book, { top: insets.top + 62, right: insets.right + 4 }, pressed ? styles.bookPressed : null]}>
        <Image source={BOOK} accessible={false} style={styles.bookPicture} />
        <Text style={styles.bookText}>{copy.book} <Text style={styles.bookCount}>{known.length}/{TEA_RECIPES.length}</Text></Text></Pressable> : null}
      {bookOpen && known ? <TeaRecipeBook made={known} locale={locale} onClose={() => setBookOpen(false)} /> : null}
    </GestureHandlerRootView>
  </Modal>;
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: '#B9C48E' },
  scene: { position: 'absolute' },
  dark: { backgroundColor: '#0A1634B8' },
  touch: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  spot: { position: 'absolute', borderRadius: 40 },
  words: { position: 'absolute', gap: 6, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 20, backgroundColor: '#FAF5E8F0', borderWidth: 1, borderColor: '#CBB17C' },
  said: { fontFamily: 'serif', fontSize: 16, lineHeight: 23, color: '#163F45' },
  made: { fontFamily: 'serif', fontSize: 18, lineHeight: 25, color: '#163F45' },
  bond: { fontSize: 13.5, lineHeight: 19, color: '#5B7064' },
  result: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  resultText: { flexShrink: 1 },
  found: { fontFamily: 'serif', fontSize: 14, lineHeight: 20, color: '#8A6420' },
  book: { position: 'absolute', alignItems: 'center', minWidth: 84 },
  bookPressed: { transform: [{ scale: .97 }] },
  bookPicture: { width: 76, height: 66 },
  bookText: { marginTop: -5, paddingHorizontal: 9, paddingVertical: 2, borderRadius: 12, overflow: 'hidden', backgroundColor: '#FFF9ECF0', borderWidth: 1, borderColor: '#CBB17C', fontFamily: 'serif', fontSize: 13.5, lineHeight: 18, color: '#163F45' },
  bookCount: { fontSize: 11.5, color: '#5B7064' },
  close: { position: 'absolute', width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF9ECF0', borderWidth: 1, borderColor: '#CBB17C' },
  closeText: { fontSize: 22, lineHeight: 26, color: '#163F45' },
});
