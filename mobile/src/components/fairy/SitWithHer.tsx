import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useAppLocale } from '../../services/locale';
import { useFairyName, withFairyName } from '../../services/fairyName';
import { ComfortButton, ComfortSheet, useComfortStyles } from './ComfortSheet';

const COPY = {
  en: { title: 'A minute with {fairy}', start: 'No need to say anything, or do anything. Just sit here with me.', in: 'Breathe in, slowly', out: 'And let it go, slowly',
    done: 'Thank you for sitting with me. Whatever is still heavy can stay here for now.', again: 'A little longer', close: 'Back to my day', leave: 'That’s enough for now' },
  'zh-Hans': { title: '和小花仙 {fairy} 坐一会儿', start: '不用说话，也不用做什么。和我坐一会儿就好。', in: '慢慢吸气', out: '再慢慢呼出来',
    done: '谢谢你陪我坐了这一会儿。还沉着的那些，先放在这里就好。', again: '再坐一会儿', close: '我好了', leave: '先到这里' },
};
const START_MS = 4500, IN_MS = 4000, OUT_MS = 6000, BREATHS = 6;

// About a minute beside her: a soft light that opens and closes with slow breaths. Nothing to finish, count or
// earn, and it can be left at any moment. With reduced motion the light rests and only the words change.
export function SitWithHer({ onClose }: { onClose: () => void }) {
  const copy = withFairyName(COPY[useAppLocale()], useFairyName());
  const styles = useComfortStyles();
  const short = useWindowDimensions().height < 520; // a phone held sideways
  const [step, setStep] = useState(0); // 0 the welcome, then in and out in turn, then done
  const [reduced, setReduced] = useState(true);
  const [light] = useState(() => new Animated.Value(0));
  const done = step > BREATHS * 2, breathingIn = step % 2 === 1;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted.current) setReduced(value); }, () => undefined);
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (done) return;
    const ms = step === 0 ? START_MS : breathingIn ? IN_MS : OUT_MS;
    const timer = setTimeout(() => setStep(current => current + 1), ms);
    if (step > 0 && !reduced) Animated.timing(light, { toValue: breathingIn ? 1 : 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start();
    return () => clearTimeout(timer);
  }, [step, done, breathingIn, reduced, light]);
  const line = done ? copy.done : step === 0 ? copy.start : breathingIn ? copy.in : copy.out;
  return <ComfortSheet testID="sit-with-her" label={copy.title} onClose={onClose}>
    <View style={[local.scene, short && local.low]}>
      <Animated.View style={[local.light, { opacity: light.interpolate({ inputRange: [0, 1], outputRange: [.45, 1] }),
        transform: [{ scale: light.interpolate({ inputRange: [0, 1], outputRange: [.78, 1.12] }) }] }]} />
      <Image accessible={false} source={require('../../../assets/bond/ppl-lying.webp')} style={[local.her, short && local.lowHer]} resizeMode="contain" />
    </View>
    <Text accessibilityLiveRegion="polite" style={[styles.text, local.line]}>{line}</Text>
    {done ? <ComfortButton title={copy.close} onPress={onClose} /> : null}
    <ComfortButton quiet title={done ? copy.again : copy.leave} onPress={done ? () => setStep(1) : onClose} />
  </ComfortSheet>;
}
const local = StyleSheet.create({
  scene: { width: '100%', height: 220, alignItems: 'center', justifyContent: 'center' },
  // Mostly blur, so the light has no rim.
  light: { position: 'absolute', width: 96, height: 96, borderRadius: 48, backgroundColor: '#D9CBEB99', boxShadow: '0 0 52px 44px #D9CBEB99' },
  her: { width: '100%', height: 176 },
  low: { height: 150 },
  lowHer: { height: 136 },
  // Two lines' room, so the card does not change its height as the words do.
  line: { minHeight: 54 },
});
