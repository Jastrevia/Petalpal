import { Group, Image } from '@shopify/react-native-skia';
import { useGardenArt } from '../rendering/gardenArt';
import { useEffect, useState } from 'react';
import { useDerivedValue, useReducedMotion, type SharedValue } from 'react-native-reanimated';
import { DOG_HOUSE_HEIGHT, DOG_HOUSE_WIDTH } from '../StaticLandmarkEntities';
import { dogHouse, useDogHouseState } from '../dogHouseState';
import { FADE_SECONDS } from './critterVisits';

// Over the dogs' house while they are in it (at night, or out of the rain): a small bubble with the two of them asleep, so
// it shows at a glance where they are. They are cut from their own painting (dogs-asleep.mp4, which a tap opens in
// DogsAsleepCard.tsx) onto a cream wash. Drawn after the night grade, or it would sink into the dark with the house.
const PICTURE = { source: require('@/assets/garden/landmarks/dog-house/dogs-asleep-bubble.webp'), w: 600, h: 470, tail: { x: 160, y: 466 } };
const WIDTH = 1.15; // of the house's own width

/** Where the bubble hangs, in world units: its tail ends over the roof, clear of the lantern on the right. */
export function dogBubbleBox(house = dogHouse.placement()) {
  const w = DOG_HOUSE_WIDTH * house.scale, h = DOG_HOUSE_HEIGHT * house.scale, k = (w * WIDTH) / PICTURE.w;
  return { x: house.x + w * 0.43 - PICTURE.tail.x * k, y: house.y + h * 0.06 - PICTURE.tail.y * k, w: PICTURE.w * k, h: PICTURE.h * k };
}

export default function DogHouseBubble({ clock }: { clock: SharedValue<number> }) {
  const { phase, since } = useDogHouseState();
  const reduced = useReducedMotion();
  const inside = phase === 'inside';
  // Kept a moment after they come out, to fade.
  const [kept, setKept] = useState(inside);
  if (inside && !kept) setKept(true);
  useEffect(() => {
    if (inside || !kept) return;
    const timer = setTimeout(() => setKept(false), FADE_SECONDS * 1000 + 100);
    return () => clearTimeout(timer);
  }, [inside, kept]);
  const picture = useGardenArt(kept ? PICTURE.source : null);
  const box = dogBubbleBox();
  const opacity = useDerivedValue(() => {
    const t = Math.max(0, Math.min(1, (clock.value - since) / FADE_SECONDS));
    return inside ? t : 1 - t;
  }, [inside, since]);
  // It breathes with them, barely.
  const transform = useDerivedValue(() => [{ translateY: reduced ? 0 : Math.sin(clock.value * 0.9) * 3 }], [reduced]);
  if (!kept || !picture) return null;
  return <Group opacity={opacity} transform={transform}>
    <Image image={picture} x={box.x} y={box.y} width={box.w} height={box.h} fit="fill" sampling={{ filter: 1, mipmap: 2 }} />
  </Group>;
}
