import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { checkInWithFairy, loadClosenessSummary, type CheckInResult } from '../../services/fairyCloseness';
import { holdBondCelebration, isWelcomeActive, loadAvatarCollection, signUpGiftPending, useWelcomeActive } from '../../services/avatars';
import { KeepsakeReveal } from '../bond/KeepsakeReveal';
import { PetalRing } from '../petalCards/PetalRing';
import { loadPetalToday, type PetalToday } from '../../services/petalCardDraw';
import { keepsakeArt } from '../bond/keepsakeArt';
import { keepsakeLanded, measureCollectionIcon } from '../collection/collectionTarget';
import { useFairyName } from '../../services/fairyName';
import { useAppLocale } from '../../services/locale';
import { calendarDateKey } from './calendarDates';
import { usePlanting } from './planting/PlantingContext';

// The first time the Garden opens each day: today's check-in with PPL happens and her keepsake is
// revealed; "Keep it" flies the keepsake into the Collection icon in the Garden dock, so the owner sees
// where keepsakes go (owner, 2026-11-06). Then it leads straight to today's petal tarot (when petal cards are on and today's is
// not drawn), and after that the keepsake on a small card shrinks into the calendar in the top-right
// corner, so the owner learns that is where check-ins live. Checked in elsewhere earlier today:
// just the card. Off with the closeness switch (summary null).
const SHOWN_KEY = 'petalpal.checkInIntro.shownOn';
const TIME_KEY = 'petalpal.checkInIntro.checkedInAt';
const HOLD_MS = 2600, SHRINK_MS = 900;
const FLY_MS = 900, FLY_STAGGER = 140, FLY_START = 120;
// Her own photo, the same one Fairy Moments uses as her avatar.
const PPL = require('@/assets/moments/TEA_TIME-3.jpg');
const COPY = {
  en: { title: 'Checked in for today', at: (time: string) => `Today at ${time}`, earlier: 'Earlier today', streak: (n: number, fairy: string) => `${n}-day streak with ${fairy}`,
    hint: 'Your check-ins live in the calendar, top right; keepsakes go to Collection.', dismiss: 'Go to the calendar' },
  'zh-Hans': { title: '今天已签到', at: (time: string) => `今天 ${time}`, earlier: '今天早些时候', streak: (n: number, _fairy: string) => `和小花仙连续签到 ${n} 天`,
    hint: '签到记录在右上角的日历里，信物都收进了「收藏」。', dismiss: '去日历看看' },
};

export function DailyCheckInIntro() {
  const locale = useAppLocale(), copy = COPY[locale], fairyName = useFairyName();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Same size rule as the calendar button (GardenCalendar).
  const calendarWidth = Math.min(164, Math.max(125, width * .22));
  const progress = useState(() => new Animated.Value(0))[0];
  const [card, setCard] = useState<{ time: string | null; streak: number; keepsake?: string } | null>(null);
  const [reveal, setReveal] = useState<CheckInResult | null>(null);
  const [deferredReveal, setDeferredReveal] = useState<CheckInResult | null>(null);
  const [deferredToday, setDeferredToday] = useState<{ today: PetalToday | null } | null>(null);
  const welcomeActive = useWelcomeActive();
  const [petal, setPetal] = useState<PetalToday | null>(null), [ringOpen, setRingOpen] = useState(false);
  const pendingCard = useRef<{ time: string | null; streak: number; keepsake?: string } | null>(null);
  const leaving = useRef(false);
  const showCard = (next: { time: string | null; streak: number; keepsake?: string }) => {
    // (A Garden left open past midnight shows a second day's card.)
    leaving.current = false; progress.setValue(0);
    setCard(next);
    Animated.timing(progress, { toValue: 1, duration: 420, easing: Easing.out(Easing.back(1.4)), useNativeDriver: Platform.OS !== 'web' }).start();
  };
  const afterKeepsake = (today: PetalToday | null) => {
    if (today && !today.drawn) { setRingOpen(true); return; }
    if (pendingCard.current) showCard(pendingCard.current);
    pendingCard.current = null;
  };

  // When the welcome flow finishes, any deferred keepsake reveal or tarot check-in runs.
  useEffect(() => {
    if (welcomeActive) return;
    if (deferredReveal) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Garden: once the welcome flow ends, the deferred reveal runs (with its keepsake callback)
      setReveal(deferredReveal);
      setDeferredReveal(null);
    } else if (deferredToday) {
      afterKeepsake(deferredToday.today);
      setDeferredToday(null);
    }
  }, [welcomeActive, deferredReveal, deferredToday]);

  // Waits for the Garden to appear, so the card lands on her Garden, not on an empty screen.
  const { isGardenLoading } = usePlanting();

  // From the Garden's first look until today's card has gone (or there is nothing to show), the
  // check-in holds the Garden's other moments: the AI question and the Fairy Bond level-up wait, so
  // no two of them ever cover each other (Avatar System V1.0, popup order).
  const hold = useRef<(() => void) | null>(null);
  const settle = () => { hold.current?.(); hold.current = null; };
  const here = useRef(true), begun = useRef('');
  useEffect(() => { here.current = true; return () => { here.current = false; settle(); }; }, []);
  useEffect(() => {
    if (isGardenLoading) return;
    // Once a day while the Garden is open. (It may load again meanwhile, e.g. after the first avatar: a second run used to find today
    // already shown and let the next cards go, right under today's own.)
    const today = calendarDateKey(new Date());
    if (begun.current === today) return;
    begun.current = today;
    hold.current ??= holdBondCelebration();
    const nothing = (again = false) => { if (again) begun.current = ''; settle(); };
    (async () => {
      await new Promise(resolve => setTimeout(resolve, 700));
      if (!here.current) return;
      const dayKey = calendarDateKey(new Date());
      if ((await AsyncStorage.getItem(SHOWN_KEY).catch(() => null)) === dayKey) { nothing(); return; }
      const summary = await loadClosenessSummary().catch(() => null);
      if (!summary) { nothing(true); return; }
      if (!here.current) return;
      let streak = summary.checkIn.streak, at: string | null = null, earned: CheckInResult | null = null;
      if (!summary.checkIn.checkedInToday) {
        const result = await checkInWithFairy().catch(() => null);
        if (!result) { nothing(true); return; }
        if (!here.current) return;
        streak = result.checkIn?.streak ?? streak + 1;
        if (result.created && result.keepsakes?.length) earned = result;
        at = new Date().toISOString();
        await AsyncStorage.setItem(TIME_KEY, JSON.stringify({ day: dayKey, at })).catch(() => undefined);
      } else {
        const saved = JSON.parse((await AsyncStorage.getItem(TIME_KEY).catch(() => null)) || 'null');
        if (saved?.day === dayKey) at = saved.at;
      }
      await AsyncStorage.setItem(SHOWN_KEY, dayKey).catch(() => undefined);
      if (!here.current) return;
      const time = at ? new Date(at).toLocaleTimeString(locale === 'zh-Hans' ? 'zh-CN' : 'en', { hour: 'numeric', minute: '2-digit' }) : null;
      const today = await loadPetalToday().catch(() => null);
      if (!here.current) return;
      const avatars = await loadAvatarCollection().catch(() => null);
      if (!here.current) return;
      const welcomeWaiting = isWelcomeActive() || signUpGiftPending() || Boolean(avatars?.welcome.needed);
      setPetal(today);
      pendingCard.current = { time, streak, keepsake: earned?.keepsakes[0].id };
      if (earned) {
        if (welcomeWaiting) setDeferredReveal(earned);
        else setReveal(earned);
      } else {
        if (welcomeWaiting) setDeferredToday({ today });
        else afterKeepsake(today);
      }
    })();
  }, [locale, progress, isGardenLoading]);

  const leave = () => {
    if (leaving.current) return;
    leaving.current = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then(reduced => {
      Animated.timing(progress, { toValue: 2, duration: reduced ? 0 : SHRINK_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web' })
        .start(() => { setCard(null); settle(); });
    });
  };
  useEffect(() => {
    if (!card) return;
    const timer = setTimeout(leave, HOLD_MS);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card]);

  const toCalendar = () => {
    setRingOpen(false);
    if (pendingCard.current) showCard(pendingCard.current);
    pendingCard.current = null;
  };
  // "Keep it": each keepsake of the reveal flies from the middle of the screen into the Collection
  // icon, shrinking along a gentle arc, a few frames apart; the icon answers as the first one lands.
  const [flight, setFlight] = useState<{ ids: string[]; to: { x: number; y: number; size: number } } | null>(null);
  const flown = useState(() => new Animated.Value(0))[0];
  const closeReveal = async () => {
    const ids = (reveal?.keepsakes ?? []).map(keepsake => keepsake.id).filter(id => keepsakeArt(id)).slice(0, 3);
    setReveal(null);
    const [target, reduced] = await Promise.all([measureCollectionIcon(), AccessibilityInfo.isReduceMotionEnabled().catch(() => false)]);
    if (!ids.length || !target || reduced) { if (target) keepsakeLanded(); afterKeepsake(petal); return; }
    flown.setValue(0);
    setFlight({ ids, to: { x: target.x + target.width / 2, y: target.y + target.height / 2, size: target.width } });
    Animated.timing(flown, { toValue: 1, duration: FLY_MS + (ids.length - 1) * FLY_STAGGER, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' })
      .start(() => { setFlight(null); afterKeepsake(petal); });
    setTimeout(keepsakeLanded, FLY_MS - 60);
  };
  if (reveal) return <KeepsakeReveal result={reveal} locale={locale} onDone={() => void closeReveal()} />;
  if (flight) {
    const total = FLY_MS + (flight.ids.length - 1) * FLY_STAGGER, start = FLY_START;
    const fromX = width / 2, fromY = height * .42;
    return <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.layer]}>
      {flight.ids.map((id, index) => {
        const a = (index * FLY_STAGGER) / total, b = (index * FLY_STAGGER + FLY_MS) / total;
        // Progress of this keepsake alone, eased: quick to leave, soft to arrive.
        const t = flown.interpolate({ inputRange: [0, a, b, 1], outputRange: [0, 0, 1, 1], easing: Easing.inOut(Easing.cubic) });
        const lift = flown.interpolate({ inputRange: [0, a, (a + b) / 2, b, 1], outputRange: [0, 0, -46, 0, 0] });
        return <Animated.View key={id} style={[styles.flyer, {
          left: fromX - start / 2, top: fromY - start / 2, width: start, height: start,
          opacity: flown.interpolate({ inputRange: [0, a, b - (b - a) * .12, b, 1], outputRange: [1, 1, 1, 0, 0] }),
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, flight.to.x - fromX] }) },
            { translateY: Animated.add(t.interpolate({ inputRange: [0, 1], outputRange: [0, flight.to.y - fromY] }), lift) },
            { scale: t.interpolate({ inputRange: [0, .15, 1], outputRange: [1, 1.06, Math.max(.18, flight.to.size / start * .8)] }) },
          ] }]}>
          <Image source={keepsakeArt(id)!} resizeMode="contain" style={styles.flyerArt} accessible={false} />
        </Animated.View>;
      })}
    </View>;
  }
  if (ringOpen) return <PetalRing visible today={petal} onClose={toCalendar} />;
  if (!card) return null;
  const art = card.keepsake ? keepsakeArt(card.keepsake) : null;
  // From the middle of the screen into the calendar's centre, shrinking as it goes.
  const cardWidth = Math.min(340, width - 48), cardHeight = 300;
  const toX = width - insets.right - 12 - calendarWidth / 2 - width / 2;
  const toY = insets.top + 10 + 32 - height / 2;
  const scale = progress.interpolate({ inputRange: [0, 1, 2], outputRange: [.85, 1, 64 / cardHeight] });
  return <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.layer]}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.scrim, { opacity: progress.interpolate({ inputRange: [0, 1, 1.6, 2], outputRange: [0, 1, .2, 0] }) }]} />
    <Animated.View accessibilityRole="alert" accessibilityLabel={`${copy.title}. ${card.time ? copy.at(card.time) : copy.earlier}. ${copy.streak(card.streak, fairyName)}. ${copy.hint}`}
      style={[styles.card, { width: cardWidth, height: cardHeight, left: (width - cardWidth) / 2, top: (height - cardHeight) / 2,
        opacity: progress.interpolate({ inputRange: [0, .4, 1, 1.75, 2], outputRange: [0, 1, 1, .9, 0] }),
        transform: [
          { translateX: progress.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 0, toX] }) },
          { translateY: progress.interpolate({ inputRange: [0, 1, 2], outputRange: [16, 0, toY] }) },
          { scale },
        ] }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={copy.dismiss} onPress={leave} style={styles.inner}>
        {art ? <Image source={art} resizeMode="contain" style={styles.keepsake} /> : <View style={styles.portrait}><Image source={PPL} resizeMode="cover" style={styles.pplImage} /></View>}
        <Text style={styles.check}>✓</Text>
        <Text style={styles.title}>{copy.title}</Text>
        <Text style={styles.time}>{card.time ? copy.at(card.time) : copy.earlier}</Text>
        <Text style={styles.streak}>✿ {copy.streak(card.streak, fairyName)}</Text>
        <Text style={styles.hint}>{copy.hint}</Text>
      </Pressable>
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  layer: { zIndex: 60 },
  scrim: { backgroundColor: '#10201C66' },
  card: { position: 'absolute', borderRadius: 26, borderWidth: 2, borderColor: '#C9A95C', backgroundColor: '#FAF3DF',
    boxShadow: 'inset 0 0 0 3px #FFFDF2, 0 16px 40px #0B1F1A55', overflow: 'hidden' },
  inner: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 18 },
  portrait: { width: 74, height: 74, borderRadius: 37, overflow: 'hidden', borderWidth: 2, borderColor: '#C9A95C', backgroundColor: '#E9DFC4' },
  pplImage: { width: '100%', height: '100%' },
  keepsake: { width: 96, height: 96 },
  flyer: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  flyerArt: { width: '100%', height: '100%', filter: 'drop-shadow(0 6px 10px rgba(11, 31, 26, .35))' },
  check: { marginTop: 4, fontSize: 22, color: '#3F7A5E' },
  title: { fontFamily: 'Georgia', fontSize: 22, color: '#254E43' },
  time: { fontFamily: 'Georgia', fontSize: 17, color: '#3D5F52' },
  streak: { fontSize: 13, color: '#8A6A2E' },
  hint: { marginTop: 4, fontSize: 12, color: '#637562', textAlign: 'center' },
});
