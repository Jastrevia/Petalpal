import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, StyleSheet, View } from 'react-native';

// The New Year avatar frame (all six Year of the Goat lambs open it): a red and gold ring with plum
// blossoms and a paper lantern. At profile size it is alive: light runs round the gold and small sparkles
// come and go. In lists, and with reduced motion, it is one still picture.
const STILL = require('@/assets/goat-year/goat-frame.webp'), RING = require('@/assets/goat-year/frame-ring.webp');
const LIGHT = require('@/assets/goat-year/frame-light.webp'), TOP = require('@/assets/goat-year/frame-top.webp'), SPARKLE = require('@/assets/goat-year/sparkle.webp');
/** The portrait fills the frame's clear middle. */
export const FRAME_SCALE = 1.28;
export const FRAME_ART: number = STILL;
const LIVE_FROM = 60;
// Where a sparkle sits (share of the frame's size) and when in the round it shows.
const SPARKLES = [{ x: .16, y: .24, at: .08 }, { x: .87, y: .36, at: .42 }, { x: .1, y: .6, at: .74 }];

export function AvatarFrame({ size }: { size: number }) {
  const outer = size * FRAME_SCALE, box = { width: outer, height: outer };
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (live) setReduced(value); }).catch(() => {});
    const heard = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { live = false; heard.remove(); };
  }, []);
  return <View pointerEvents="none" accessible={false} style={[styles.place, box, { left: (size - outer) / 2, top: (size - outer) / 2 }]}>
    {size >= LIVE_FROM && !reduced ? <LiveFrame outer={outer} /> : <Image source={STILL} style={box} accessible={false} accessibilityIgnoresInvertColors />}
  </View>;
}

function LiveFrame({ outer }: { outer: number }) {
  const [round] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(round, { toValue: 1, duration: 7000, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web', isInteraction: false }));
    loop.start();
    return () => loop.stop();
  }, [round]);
  const box = { width: outer, height: outer }, star = outer * .17;
  return <>
    <Image source={RING} style={[styles.place, box]} accessible={false} accessibilityIgnoresInvertColors />
    <Animated.Image source={LIGHT} accessible={false} accessibilityIgnoresInvertColors
      style={[styles.place, box, { transform: [{ rotate: round.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]} />
    <Image source={TOP} style={[styles.place, box]} accessible={false} accessibilityIgnoresInvertColors />
    {SPARKLES.map(({ x, y, at }) => {
      const seen = round.interpolate({ inputRange: [0, at, at + .07, at + .16, 1], outputRange: [0, 0, 1, 0, 0] });
      return <Animated.Image key={at} source={SPARKLE} accessible={false} accessibilityIgnoresInvertColors
        style={[styles.place, { width: star, height: star, left: x * outer - star / 2, top: y * outer - star / 2, opacity: seen, transform: [{ scale: seen }] }]} />;
    })}
  </>;
}

const styles = StyleSheet.create({ place: { position: 'absolute' } });
