import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

const PETALS = [require('@/assets/reflection/weekly/petals/sunny.webp'), require('@/assets/reflection/weekly/petals/gentle.webp')];
const COUNT = 14, FALL_MS = 3600;
const part = (index: number, salt: number) => { const x = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453; return x - Math.floor(x); };

/** Painted petals that fall once over her card, for good news, and are gone. Still for anyone who asked for less motion. */
export function PetalRain() {
  const reduced = useReducedMotion(), [size, setSize] = useState({ width: 0, height: 0 }), [over, setOver] = useState(false), [fall] = useState(() => new Animated.Value(0));
  const ready = size.width > 0 && !reduced;
  useEffect(() => {
    if (!ready) return;
    const falling = Animated.timing(fall, { toValue: 1, duration: FALL_MS, easing: Easing.linear, useNativeDriver: true });
    falling.start(({ finished }) => { if (finished) setOver(true); });
    return () => falling.stop();
  }, [ready, fall]);
  const petals = useMemo(() => Array.from({ length: COUNT }, (_, index) => {
    const from = part(index, 1) * .42, to = from + .5 + part(index, 2) * .08, sway = 14 + part(index, 3) * 22, turn = (part(index, 4) - .5) * 300, middle = (from + to) / 2;
    return { picture: PETALS[index % 2], left: part(index, 5) * .94, height: 17 + part(index, 6) * 10, range: [0, from, middle, to, 1.01], sway, turn, side: index % 2 ? 1 : -1 };
  }), []);
  if (over || reduced) return null;
  return <View testID="petal-rain" accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden onLayout={event => setSize(event.nativeEvent.layout)} style={[StyleSheet.absoluteFill, styles.rain]}>
    {ready ? petals.map((petal, index) => <Animated.Image key={index} source={petal.picture} resizeMode="contain" style={{ position: 'absolute', top: -30, left: petal.left * size.width - 6, width: petal.height / 2, height: petal.height,
      opacity: fall.interpolate({ inputRange: petal.range, outputRange: [0, .95, .95, 0, 0] }),
      transform: [{ translateY: fall.interpolate({ inputRange: petal.range, outputRange: [0, 0, size.height * .55, size.height + 30, size.height + 30] }) },
        { translateX: fall.interpolate({ inputRange: petal.range, outputRange: [0, 0, petal.sway * petal.side, 0, 0] }) },
        { rotate: fall.interpolate({ inputRange: petal.range, outputRange: ['0deg', '0deg', `${petal.turn / 2}deg`, `${petal.turn}deg`, `${petal.turn}deg`] }) }] }} />) : null}
  </View>;
}
const styles = StyleSheet.create({ rain: { overflow: 'hidden', borderRadius: 18, pointerEvents: 'none' } });
