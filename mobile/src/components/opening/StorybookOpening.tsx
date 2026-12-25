import { Canvas, DiffRect, Group, Image as SkiaImage, LinearGradient, Path, RadialGradient, RoundedRect, rect, rrect, Skia, useImage, vec } from '@shopify/react-native-skia';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { RotateHint, shouldShowRotateHint } from '../loading/PigeonLoadingExperience';
import { bookPlace, opened, part, petalFlight, turnOn, type Turning } from './bookMotion';
import { restGarden } from '../garden/gardenNativeFrames';
import { bookGone, leaveBook, useOpeningStage } from './openingStage';

// The app icon is the cover of a storybook. Opening the app, that book comes up out of the launch screen and waits closed
// while the Garden loads underneath. It waits quite still: a Garden being built holds the thread for up to half a second at
// a time, and anything moving would be seen to freeze. Then its cover turns and the page behind it is the real Garden: a hole in this
// layer, not a picture, so the visitor's own flowers are on the page. The page grows until it fills the screen.

// Must match the expo-splash-screen plugin in app.json (backgroundColor, imageWidth): the launch screen turns into
// this layer without a seam.
export const SPLASH_BACKGROUND = '#4A3560';
export const SPLASH_IMAGE_WIDTH = 220;

const ENTER_MS = 650, LEAVE_MS = 450;
// A start slower than this shows the loading screen underneath, which says how far it is.
const LONGEST_MS = 7_000;
const PARCHMENT = '#F7E8C9', GOLD = '#D8B974';
const EDGE = 7;
// Too faint to see, but drawn: see `page` in BookDrawing.
const UNSEEN = 0.004;

export function StorybookOpening() {
  const stage = useOpeningStage();
  return stage === 'gone' ? null : <Book stage={stage} />;
}

function Book({ stage }: { stage: 'closed' | 'opening' | 'leaving' }) {
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const cover = useImage(require('@/assets/opening/book-cover.webp'));
  const entered = useSharedValue(0), at = useSharedValue(0), shown = useSharedValue(1);

  useEffect(() => {
    const slow = setTimeout(leaveBook, LONGEST_MS);
    return () => clearTimeout(slow);
  }, []);
  const loaded = cover !== null;
  const turning = useSharedValue<Turning>({ at: 0, waited: 0, smooth: 0 });
  const { setActive: setTurning } = useFrameCallback(frame => {
    if (turning.get().at >= 1) return;
    const next = turnOn(turning.get(), frame.timeSincePreviousFrame ?? 0);
    turning.set(next);
    at.set(next.at);
    if (next.at >= 1) { restGarden('awake'); scheduleOnRN(bookGone); } else if (next.at > 0) restGarden('frozen');
  }, false);
  useEffect(() => { if (loaded) entered.set(withTiming(1, { duration: ENTER_MS })); }, [loaded, entered]);
  useEffect(() => {
    if (stage === 'closed') return;
    const ended = (finished?: boolean) => { 'worklet'; if (finished) scheduleOnRN(bookGone); };
    // Without its cover there is no book to open, and with Reduce Motion nothing should fly at the visitor.
    if (stage === 'leaving' || reduced || !loaded) { shown.set(withTiming(0, { duration: LEAVE_MS }, ended)); return; }
    scheduleOnUI(restGarden, 'quiet');
    setTurning(true);
    return () => { setTurning(false); scheduleOnUI(restGarden, 'awake'); };
  }, [stage, reduced, loaded, shown, setTurning]);

  const layer = useAnimatedStyle(() => ({ opacity: shown.get() }));
  // The launch picture steps back into the book.
  const picture = useAnimatedStyle(() => ({ opacity: 1 - part(entered.get(), 0, 0.7), transform: [{ scale: 1 + 0.35 * entered.get() }] }));
  const showRotate = stage === 'closed' && shouldShowRotateHint('native', false, width, height);
  return <Animated.View testID="storybook-opening" pointerEvents={stage === 'closed' ? 'auto' : 'none'} style={[styles.layer, layer]}
    accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {/* A plain ground for the first frame, before the canvas has drawn; it must be gone when the page becomes a hole. */}
    {loaded ? null : <View style={styles.ground} />}
    <Canvas style={styles.fill}>
      <BookDrawing cover={cover} width={width} height={height} entered={entered} at={at} />
    </Canvas>
    <Animated.View pointerEvents="none" style={[styles.middle, picture]}>
      <Image fadeDuration={0} onLoad={hideLaunchScreen} style={styles.picture} source={require('@/assets/images/splash-icon.png')} />
    </Animated.View>
    {showRotate ? <RotateHint reduced onDark /> : null}
  </Animated.View>;
}

const hideLaunchScreen = () => { void SplashScreen.hideAsync().catch(() => {}); };

type Drawing = { cover: ReturnType<typeof useImage>; width: number; height: number; entered: SharedValue<number>; at: SharedValue<number> };

function BookDrawing({ cover, width, height, entered, at }: Drawing) {
  const { size, x, y } = bookPlace(width, height);
  const half = size / 2;
  const screen = rrect(rect(0, 0, width, height), 0, 0);
  // The page. While the book is closed it is a small patch out of sight behind the cover: everything the opening draws is
  // drawn at least once by then, so the graphics chip has prepared it and nothing halts the first page turn.
  const page = useDerivedValue(() => {
    const p = at.get();
    if (p <= 0) return rrect(rect(x - 30, y - 30, 60, 60), entered.get() < 1 ? 0 : 9, entered.get() < 1 ? 0 : 9);
    const now = opened(p, width, height), s = half * now.scale;
    return rrect(rect(x - s, y - s, s * 2, s * 2), 9 * now.page, 9 * now.page);
  });
  // The hole the Garden is seen through: the page as far as the screen goes. (Skia draws nothing at all around a hole that
  // reaches past the outside, and the plum ground vanished at once.)
  const hole = useDerivedValue(() => {
    if (entered.get() < 1) return rrect(rect(x, y, 0, 0), 0, 0);
    const { rect: r, rx } = page.get(), left = Math.max(0, r.x), top = Math.max(0, r.y);
    return rrect(rect(left, top, Math.min(width, r.x + r.width) - left, Math.min(height, r.y + r.height) - top), rx, rx);
  });
  const inner = useDerivedValue(() => {
    const r = page.get().rect, e = Math.min(EDGE, r.width / 2);
    return rrect(rect(r.x + e, r.y + e, r.width - 2 * e, r.height - 2 * e), 4, 4);
  });
  const line = useDerivedValue(() => {
    const r = inner.get().rect;
    return rrect(rect(r.x - 1.5, r.y - 1.5, r.width + 3, r.height + 3), 5, 5);
  });
  const edge = useDerivedValue(() => opened(at.get(), width, height).page * part(entered.get(), 0.99, 1));
  const glow = useDerivedValue(() => part(entered.get(), 0.2, 1) * (0.45 + 0.55 * part(at.get(), 0, 0.5)));
  const book = useDerivedValue(() => {
    const now = opened(at.get(), width, height), s = now.scale * (0.72 + 0.28 * part(entered.get(), 0, 1));
    return [{ translateX: x }, { translateY: y }, { scale: s }];
  });
  const bookShown = useDerivedValue(() => part(entered.get(), 0, 0.8));
  // The cover hangs on its left side. Past a right angle its inside is seen.
  const turning = useDerivedValue(() => [{ translateX: -half }, { perspective: size * 4 }, { rotateY: opened(at.get(), width, height).turn * Math.PI / 180 }]);
  const outside = useDerivedValue(() => (opened(at.get(), width, height).turn > -90 ? 1 : 0));
  const inside = useDerivedValue(() => Math.max(UNSEEN, 1 - outside.get()));
  // The page is still in the cover's shade while the cover is close to it.
  const shade = useDerivedValue(() => 0.55 * (1 - part(at.get(), 0.1, 0.6)) * part(entered.get(), 0.99, 1));

  return <>
    <DiffRect outer={screen} inner={hole}>
      <RadialGradient c={vec(x, y)} r={Math.hypot(width, height) * 0.55} colors={['#6B4F80', SPLASH_BACKGROUND, '#33244A']} positions={[0, 0.55, 1]} />
    </DiffRect>
    <DiffRect outer={screen} inner={hole} opacity={glow}>
      <RadialGradient c={vec(x, y)} r={size} colors={['#FFE9B0B0', '#FFE9B000']} />
    </DiffRect>
    <Group opacity={shade}>
      <RoundedRect rect={page} color="#2A1B3A" />
    </Group>
    <DiffRect outer={page} inner={inner} color={PARCHMENT} opacity={edge} />
    <DiffRect outer={line} inner={inner} color={GOLD} opacity={edge} />
    <Group transform={book} opacity={bookShown}>
      <Group transform={turning}>
        <Group opacity={outside}>
          <Group clip={rrect(rect(0, -half, size, size), 6, 6)}><SkiaImage image={cover} x={0} y={-half} width={size} height={size} fit="cover" /></Group>
        </Group>
        <Group opacity={inside}>
          <RoundedRect x={0} y={-half} width={size} height={size} r={6}>
            <LinearGradient start={vec(0, 0)} end={vec(size, 0)} colors={['#D9C294', PARCHMENT, '#FFF3D8']} positions={[0, 0.12, 1]} />
          </RoundedRect>
        </Group>
      </Group>
    </Group>
    {PETALS.map(petal => <Petal key={petal} index={petal} x={x} y={y} reach={Math.hypot(width, height) * 0.5} at={at} />)}
  </>;
}

// Petals fly up out of the book as it opens and sink away before the Garden, which has its own, is reached.
const PETALS = Array.from({ length: 18 }, (_, index) => index);
const PETAL = Skia.Path.MakeFromSVGString('M-6 0 C-4 -5 3 -5.5 7 -1.5 C4 3.5 -3 4.5 -6 0 Z')!;
function Petal({ index, x, y, reach, at }: { index: number; x: number; y: number; reach: number; at: SharedValue<number> }) {
  const flown = useDerivedValue(() => petalFlight(index, at.get(), reach));
  const place = useDerivedValue(() => {
    const petal = flown.get();
    return [{ translateX: x + petal.x }, { translateY: y + petal.y }, { rotate: petal.turn }, { scale: petal.size }];
  });
  const opacity = useDerivedValue(() => (at.get() > 0 ? flown.get().shown : UNSEEN));
  return <Group transform={place} opacity={opacity}>
    <Path path={PETAL}><LinearGradient start={vec(-6, -4)} end={vec(7, 4)} colors={['#FFE6EC', '#EBAFC5']} /></Path>
  </Group>;
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 9000, elevation: 9000 },
  fill: { ...StyleSheet.absoluteFill },
  ground: { ...StyleSheet.absoluteFill, backgroundColor: SPLASH_BACKGROUND },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  picture: { width: SPLASH_IMAGE_WIDTH, height: SPLASH_IMAGE_WIDTH },
});
