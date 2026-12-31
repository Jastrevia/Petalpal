import { useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

// Seconds since the page opened, for small things that drift for ever (petals, dust). It is read in animated styles, so
// they move without the page being rendered again: rendered 60 times a second, they kept a phone's script busy all along.
// It stands still for people who asked their device for less motion.
export function useDriftClock() {
  const seconds = useSharedValue(0);
  const still = useReducedMotion();
  useFrameCallback(frame => { seconds.value += Math.min((frame.timeSincePreviousFrame ?? 16) / 1000, .1); }, !still);
  return seconds;
}
