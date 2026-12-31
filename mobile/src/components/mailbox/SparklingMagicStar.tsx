import { memo } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';

// The champagne-gold star (#F3D48A) with its glow, painted once: five times as wide as the star, glow and all. As shadows on
// a drawing the glow took the browser a fifth of a second whenever the envelopes came back; phones showed a plain cross.
const STAR = require('../../../assets/mailbox/unread_star.webp');
const WITH_GLOW = 5;

// Only size, turn and strength move. With the glow's shadows moving too, they were worked out again for every frame and
// every unread letter, and the Mailbox ran at ten frames a second.
const TWINKLE_KEYFRAMES = `
@keyframes petalpalTwinkle {
  0% {
    transform: scale(0.94) rotate(0deg);
    opacity: 0.88;
  }
  22% {
    transform: scale(0.97) rotate(1deg);
    opacity: 0.90;
  }
  44% {
    transform: scale(1.15) rotate(3deg);
    opacity: 1;
  }
  64% {
    transform: scale(0.98) rotate(-1deg);
    opacity: 0.92;
  }
  78% {
    transform: scale(1.08) rotate(1.5deg);
    opacity: 0.96;
  }
  100% {
    transform: scale(0.94) rotate(0deg);
    opacity: 0.88;
  }
}
`;

if (typeof document !== 'undefined' && !document.getElementById('petalpal-star-twinkle')) {
  const styleEl = document.createElement('style');
  styleEl.id = 'petalpal-star-twinkle';
  styleEl.textContent = TWINKLE_KEYFRAMES;
  document.head.appendChild(styleEl);
}

interface SparklingMagicStarProps {
  size?: number;
  isFadingOut?: boolean;
  style?: any;
}

/**
 * SparklingMagicStar:
 * Prominent, radiant fairy starlight indicator for unread mail.
 * Features a refined 4-point astroid starburst in pale champagne-gold (#F3D48A),
 * delicate micro-rays, luminous diamond core, starlight halo, and gentle
 * irregular twinkling every 3-4 seconds.
 * Fades out smoothly when mail is opened.
 */
export const SparklingMagicStar = memo(function SparklingMagicStar({
  size = 22,
  isFadingOut = false,
  style,
}: SparklingMagicStarProps) {
  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          opacity: isFadingOut ? 0 : 1,
          ...Platform.select({
            web: {
              animation: isFadingOut
                ? 'none'
                : 'petalpalTwinkle 3.6s ease-in-out infinite',
              transition:
                'opacity 0.38s ease-out, transform 0.38s cubic-bezier(0.22, 1, 0.36, 1)',
              transform: isFadingOut ? 'scale(0.3)' : 'scale(1)',
              willChange: 'transform, opacity',
            },
          }),
        },
        style,
      ]}
      pointerEvents="none"
      accessibilityLabel="Unread letter magic sparkle"
    >
      <Image source={STAR} accessible={false} style={{ width: size * WITH_GLOW, height: size * WITH_GLOW }} />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
});
