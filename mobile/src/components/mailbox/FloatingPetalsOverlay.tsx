import { memo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useDriftClock } from './driftClock';

interface BotanicalPetal {
  id: number;
  startX: number;
  startY: number;
  speedY: number;
  swaySpeed: number;
  swayAmp: number;
  tumbleSpeed: number;
  size: number;
  color: string;
  baseAngle: number;
  isBackground: boolean;
  opacity: number;
}

// Delicate painterly wisteria & garden blossom tones
const NATURAL_PETAL_COLORS = [
  'rgba(216, 190, 222, 0.52)', // Soft wisteria lavender
  'rgba(234, 215, 238, 0.48)', // Pale lilac cream
  'rgba(225, 196, 218, 0.46)', // Delicate blossom blush
  'rgba(204, 175, 212, 0.44)', // Muted wisteria violet
  'rgba(240, 224, 236, 0.40)', // Ethereal translucent petal
];

// Sparse, intentional petals (only 5 in total across the entire screen)
// Positioned predominantly along the periphery to keep the central letter unobstructed
const PETALS: readonly BotanicalPetal[] = [
  {
    id: 0,
    startX: 40, // Left terrace edge near wisteria post
    startY: 60,
    speedY: 13,
    swaySpeed: 0.8,
    swayAmp: 16,
    tumbleSpeed: 1.2,
    size: 15,
    color: NATURAL_PETAL_COLORS[0],
    baseAngle: -22,
    isBackground: false,
    opacity: 0.50,
  },
  {
    id: 1,
    startX: 340, // Right edge overlooking the lake
    startY: 180,
    speedY: 15,
    swaySpeed: 0.9,
    swayAmp: 18,
    tumbleSpeed: 1.4,
    size: 13,
    color: NATURAL_PETAL_COLORS[1],
    baseAngle: 18,
    isBackground: false,
    opacity: 0.46,
  },
  {
    id: 2,
    startX: 85, // Mid-left background
    startY: 340,
    speedY: 11,
    swaySpeed: 0.65,
    swayAmp: 12,
    tumbleSpeed: 0.9,
    size: 10,
    color: NATURAL_PETAL_COLORS[2],
    baseAngle: -10,
    isBackground: true,
    opacity: 0.32,
  },
  {
    id: 3,
    startX: 310, // Mid-right background over water
    startY: 490,
    speedY: 12,
    swaySpeed: 0.75,
    swayAmp: 14,
    tumbleSpeed: 1.1,
    size: 11,
    color: NATURAL_PETAL_COLORS[3],
    baseAngle: 26,
    isBackground: true,
    opacity: 0.30,
  },
  {
    id: 4,
    startX: 130, // Lower drift past fairy sleeve
    startY: 620,
    speedY: 14,
    swaySpeed: 0.85,
    swayAmp: 16,
    tumbleSpeed: 1.3,
    size: 14,
    color: NATURAL_PETAL_COLORS[4],
    baseAngle: -14,
    isBackground: false,
    opacity: 0.44,
  },
];

function Petal({ petal: p, seconds }: { petal: BotanicalPetal; seconds: SharedValue<number> }) {
  const drift = useAnimatedStyle(() => {
    const time = seconds.value;
    // A seamless fall, with a gentle sway from the breeze
    const y = (p.startY + time * p.speedY) % 780;
    const x = p.startX + Math.sin(time * p.swaySpeed + p.id) * p.swayAmp;
    // The petal's width comes and goes, as a cupped petal flips edge-on in the wind; its tilt only wobbles
    const scaleX = Math.cos(time * p.tumbleSpeed + p.id) * 0.38 + 0.62;
    const tilt = p.baseAngle + Math.sin(time * 0.7 + p.id) * 14;
    return { transform: [{ translateX: x }, { translateY: y }, { rotate: `${tilt}deg` }, { scaleX }] };
  });
  return (
    <Animated.View
      style={[
        styles.organicPetal,
        {
          width: p.size,
          height: p.size * 1.48,
          backgroundColor: p.color,
          opacity: p.opacity,
          borderTopLeftRadius: p.size * 0.88,
          borderTopRightRadius: p.size * 0.36,
          borderBottomLeftRadius: p.size * 0.38,
          borderBottomRightRadius: p.size * 0.82,
        },
        p.isBackground && Platform.OS === 'web' ? { filter: 'blur(1.2px)' } : null,
        drift,
      ]}
    >
      {/* Subtle inner translucent vein highlight streak */}
      <View style={styles.petalVeinHighlight} />
    </Animated.View>
  );
}

export const FloatingPetalsOverlay = memo(function FloatingPetalsOverlay() {
  const seconds = useDriftClock();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {PETALS.map(p => <Petal key={p.id} petal={p} seconds={seconds} />)}
    </View>
  );
});

const styles = StyleSheet.create({
  organicPetal: {
    position: 'absolute',
    left: 0,
    top: 0,
    borderWidth: 0.6,
    borderColor: 'rgba(165, 125, 175, 0.26)',
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#2A1828',
        shadowOffset: { width: 0, height: 1.5 },
        shadowOpacity: 0.22,
        shadowRadius: 2.5,
      },
      android: {
        elevation: 2,
      },
      web: {
        boxShadow: '0 1.5px 4px rgba(42, 24, 40, 0.18)',
        willChange: 'transform',
      },
    }),
  },
  petalVeinHighlight: {
    position: 'absolute',
    top: 2,
    left: '32%',
    width: 1.2,
    height: '62%',
    borderRadius: 0.6,
    backgroundColor: 'rgba(255, 255, 255, 0.42)',
    transform: [{ rotate: '8deg' }],
  },
});

export default FloatingPetalsOverlay;
