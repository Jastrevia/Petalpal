import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { finishTea, startTea, type TeaDrink, type TeaSession } from '../../services/eventReply';
import { useAppLocale } from '../../services/locale';
import { useFairyName, withFairyName } from '../../services/fairyName';
import { ComfortButton, ComfortChoice, ComfortSheet, useComfortStyles } from './ComfortSheet';

const DRINKS: TeaDrink[] = ['flower-tea', 'rose-tea', 'honey-coffee'];
const COPY = {
  en: { title: 'Tea with {fairy}', pick: 'What shall we make today?', brewing: 'The water is warm. Let it steep a little while; there is no hurry.', steeping: 'Look, the colour is slowly coming out.', ready: 'It smells ready. Will you pour?', pour: 'Pour two cups',
    drinks: { 'flower-tea': 'Flower tea', 'rose-tea': 'Rose tea', 'honey-coffee': 'Honey coffee' },
    sip: { 'flower-tea': 'It tastes a little like the meadow after rain. Hold the cup a while, it warms your hands too.', 'rose-tea': 'Soft and a bit sweet. We don’t have to talk. Drinking it together is nice.',
      'honey-coffee': 'A little bitter first, and the honey comes after. Just like that is fine.' },
    bond: (n: number) => `Our Bond +${n}`, close: 'Thank you for the tea', leave: 'Another time' },
  'zh-Hans': { title: '和小花仙 {fairy} 泡杯茶', pick: '今天想泡哪一种？', brewing: '水温刚刚好。让它慢慢泡一会儿，不着急。', steeping: '你看，颜色一点一点出来了。', ready: '闻起来泡好了，你来倒茶好吗？', pour: '倒两杯茶',
    drinks: { 'flower-tea': '花草茶', 'rose-tea': '玫瑰茶', 'honey-coffee': '蜂蜜咖啡' },
    sip: { 'flower-tea': '有一点雨后草地的味道。杯子先捧一会儿吧，手也会跟着暖起来。', 'rose-tea': '软软的，带一点甜。不说话也没关系，这样一起喝着就很好。',
      'honey-coffee': '先有一点苦，蜂蜜的甜在后面。这样就很好。' },
    bond: (n: number) => `亲密度 +${n}`, close: '谢谢你的茶', leave: '下次再泡' },
};
const BREW_MS = 8600; // a little over the server's shortest brew (TEA_RULES.minBrewMs)

// Pick, let it steep, pour, drink. She never refuses a cup: with today's Fairy Bond teas used up, or no
// connection, the tea is made all the same and simply gives no points.
export function TeaTogether({ onClose }: { onClose: () => void }) {
  const copy = withFairyName(COPY[useAppLocale()], useFairyName());
  const styles = useComfortStyles();
  const window = useWindowDimensions(), short = window.height < 520; // a phone held sideways: the choices stay in view
  // The square painting shows through a lower window, placed so her face is always in it.
  const side = Math.min(400, window.width - 28) - 46;
  const [drink, setDrink] = useState<TeaDrink | null>(null);
  const [step, setStep] = useState<'pick' | 'brew' | 'ready' | 'drink'>('pick');
  const [halfway, setHalfway] = useState(false);
  const [points, setPoints] = useState(0);
  const [steeped] = useState(() => new Animated.Value(0));
  const session = useRef<TeaSession | null>(null), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (step !== 'brew' || !drink) return;
    let live = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    // The steeping is counted from the server's answer, so pouring is never too early for it.
    void startTea(drink).then(started => {
      if (!live) return;
      session.current = started;
      timers.push(setTimeout(() => setHalfway(true), BREW_MS / 2), setTimeout(() => setStep('ready'), BREW_MS));
      Animated.timing(steeped, { toValue: 1, duration: BREW_MS, easing: Easing.linear, useNativeDriver: true }).start();
    });
    return () => { live = false; timers.forEach(clearTimeout); };
  }, [step, drink, steeped]);
  function pour() {
    setStep('drink');
    if (session.current) void finishTea(session.current.id).then(awarded => { if (mounted.current) setPoints(awarded); });
  }
  return <ComfortSheet testID="tea-together" label={copy.title} onClose={onClose}>
    <Text accessibilityRole="header" style={styles.title}>{copy.title}</Text>
    <View style={[local.frame, short && local.low]}>
      <Image accessible={false} source={require('../../../assets/moments/TEA_TIME-3.jpg')} style={{ width: side, height: side, marginTop: -side * (short ? .2 : .14) }} />
    </View>
    <Text accessibilityLiveRegion="polite" style={[styles.text, !short && local.line]}>
      {step === 'pick' || !drink ? copy.pick : step === 'brew' ? halfway ? copy.steeping : copy.brewing : step === 'ready' ? copy.ready : copy.sip[drink]}</Text>
    {step === 'pick' ? <View style={styles.choices}>{DRINKS.map(item =>
      <ComfortChoice key={item} title={copy.drinks[item]} onPress={() => { setDrink(item); setStep('brew'); }} />)}</View>
      : step === 'brew' ? <View style={local.waiting}><View style={local.steep}>
        <Animated.View style={[local.fill, { transform: [{ scaleX: steeped }] }]} /></View></View>
      : step === 'ready' ? <ComfortButton title={copy.pour} onPress={pour} />
      : <>{points > 0 ? <Text style={styles.caption}>{copy.bond(points)}</Text> : null}<ComfortButton title={copy.close} onPress={onClose} /></>}
    {step !== 'drink' ? <ComfortButton quiet title={copy.leave} onPress={onClose} /> : null}
  </ComfortSheet>;
}
const local = StyleSheet.create({
  frame: { width: '100%', alignItems: 'center', height: 210, borderRadius: 20, overflow: 'hidden' },
  low: { height: 108 },
  line: { minHeight: 54 },
  waiting: { height: 48, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  steep: { width: 180, height: 2, borderRadius: 1, overflow: 'hidden', backgroundColor: '#C6A16440' },
  fill: { width: '100%', height: 2, backgroundColor: '#C6A164', transformOrigin: 'left' },
});
