import { memo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useDriftClock } from './driftClock';

interface MagicParticle {
  id: number;
  initialX: number;
  initialY: number;
  speedY: number;
  speedX: number;
  size: number;
  color: string;
  opacity: number;
}

const FAIRY_DUST_COLORS = [
  'rgba(247, 226, 179, 0.75)', // Warm golden glow
  'rgba(215, 238, 208, 0.70)', // Soft fairy leaf green
  'rgba(255, 245, 220, 0.85)', // Starlight white-gold
  'rgba(235, 205, 245, 0.65)', // Pale wisteria violet
];

const makeParticles = (): MagicParticle[] => Array.from({ length: 8 }).map((_, i) => ({
  id: i,
  initialX: 30 + Math.random() * 200,
  initialY: 40 + Math.random() * 50,
  speedY: 12 + Math.random() * 16,
  speedX: (Math.random() - 0.5) * 8,
  size: 2.2 + Math.random() * 2.4,
  color: FAIRY_DUST_COLORS[i % FAIRY_DUST_COLORS.length],
  opacity: 0.35 + Math.random() * 0.45,
}));

function Mote({ particle: p, seconds }: { particle: MagicParticle; seconds: SharedValue<number> }) {
  const drift = useAnimatedStyle(() => {
    const time = seconds.value;
    // Particles rise upward from the palms towards the envelopes, swaying, and fade in and out on the way
    const y = 80 - ((p.initialY + time * p.speedY) % 75);
    const x = (p.initialX + Math.sin(time * 2.0 + p.id) * 8) % 260;
    return { opacity: p.opacity * Math.sin((y / 80) * Math.PI), transform: [{ translateX: x }, { translateY: y }] };
  });
  return <Animated.View style={[styles.particle, { width: p.size, height: p.size, borderRadius: p.size / 2, backgroundColor: p.color }, drift]} />;
}

export const MagicLevitationAura = memo(function MagicLevitationAura() {
  const [particles] = useState(makeParticles);
  const seconds = useDriftClock();
  // Subtle breathing pulse for the levitation aura
  const core = useAnimatedStyle(() => ({ opacity: 0.42 + Math.sin(seconds.value * 1.6) * 0.12 }));
  const outer = useAnimatedStyle(() => ({ opacity: (0.42 + Math.sin(seconds.value * 1.6) * 0.12) * 0.65 }));

  return (
    <View style={styles.auraContainer} pointerEvents="none">
      {/* Soft levitation halo */}
      <Animated.View style={[styles.glowCore, core]} />
      <Animated.View style={[styles.glowOuter, outer]} />
      {particles.map(p => <Mote key={p.id} particle={p} seconds={seconds} />)}
    </View>
  );
});

const styles = StyleSheet.create({
  auraContainer: {
    position: 'absolute',
    bottom: -15,
    alignSelf: 'center',
    width: 270,
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
  },
  glowCore: {
    position: 'absolute',
    width: 190,
    height: 48,
    borderRadius: 24,
    ...Platform.select({
      default: {
        experimental_backgroundImage: 'radial-gradient(ellipse at 50% 50%, rgba(250, 228, 170, 0.75) 0%, rgba(250, 228, 170, 0.30) 40%, rgba(250, 228, 170, 0) 70%)',
      },
      web: {
        backgroundColor: 'rgba(250, 228, 170, 0.38)',
        filter: 'blur(14px)',
        willChange: 'opacity',
        boxShadow: '0 0 28px rgba(250, 228, 170, 0.55)',
      },
    }),
  },
  glowOuter: {
    position: 'absolute',
    width: 250,
    height: 70,
    borderRadius: 35,
    ...Platform.select({
      default: {
        experimental_backgroundImage: 'radial-gradient(ellipse at 50% 50%, rgba(180, 230, 195, 0.5) 0%, rgba(180, 230, 195, 0.20) 40%, rgba(180, 230, 195, 0) 70%)',
      },
      web: {
        backgroundColor: 'rgba(180, 230, 195, 0.22)',
        filter: 'blur(22px)',
        willChange: 'opacity',
        boxShadow: '0 0 40px rgba(180, 230, 195, 0.35)',
      },
    }),
  },
  particle: {
    position: 'absolute',
    left: 0,
    top: 0,
    ...Platform.select({
      ios: {
        shadowColor: '#FFFFFF',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 3,
      },
      web: {
        boxShadow: '0 0 4px rgba(255, 255, 255, 0.8)',
        willChange: 'transform, opacity',
      },
    }),
  },
});

export default MagicLevitationAura;
