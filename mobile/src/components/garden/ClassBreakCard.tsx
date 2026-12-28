import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Image, Text } from 'react-native';
import { holdBondCelebration, useBondCelebrationHeld, useWelcomeActive } from '../../services/avatars';
import { layOutReminders } from '../../services/classReminders';
import { useFairyName } from '../../services/fairyName';
import type { AppLocale } from '../../services/locale';
import { useTimetable } from '../../services/timetable';
import { justFinished } from '../../services/timetableTimes';
import { ComfortButton, ComfortSheet, useComfortStyles } from '../fairy/ComfortSheet';
import { TeaTogether } from '../fairy/TeaTogether';
import { useOpeningStage } from '../opening/openingStage';

export const classBreakSeenKey = (owner: string) => `petalpal.class-break-seen.v1:${owner}`;
// Longer than the day-after question's quiet time, so the two never open together.
const QUIET_MS = 3200, LOOK_MS = 30_000;
const COPY = {
  en: { label: 'Class is over', text: 'Class is over. Rest here for a while.', tea: 'Make tea together', later: 'I will just look around' },
  'zh-Hans': { label: '下课啦', text: '下课啦。先在花园里歇一会儿吧。', tea: '一起泡杯茶', later: '我随便逛逛' },
};

// In the Garden within three quarters of an hour of a class: she says so, once for each class, with tea to
// make together. It is also what a tapped class reminder opens. The coming reminders are laid out from here, since the Garden is
// where everyone arrives.
export function ClassBreakCard({ ownerId, locale, paused }: { ownerId: string; locale: AppLocale; paused: boolean }) {
  const copy = COPY[locale], styles = useComfortStyles(), fairy = useFairyName();
  const held = useBondCelebrationHeld(), welcomeActive = useWelcomeActive(), inGarden = useIsFocused(), bookGone = useOpeningStage() === 'gone';
  const { saved } = useTimetable(ownerId);
  const [over, setOver] = useState<number | null>(null);
  const [seen, setSeen] = useState<number | undefined>(undefined);
  const [open, setOpen] = useState<'card' | 'tea' | null>(null);
  const release = useRef<(() => void) | null>(null);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(classBreakSeenKey(ownerId)).catch(() => null).then(value => { if (live) setSeen(Number(value) || 0); });
    return () => { live = false; };
  }, [ownerId]);
  useEffect(() => {
    if (!saved) return;
    const look = () => setOver(justFinished(saved, new Date())?.getTime() ?? null);
    const back = () => { look(); void layOutReminders(ownerId, saved, { locale, fairy }); };
    back();
    const timer = setInterval(look, LOOK_MS), watching = AppState.addEventListener('change', state => { if (state === 'active') back(); });
    return () => { clearInterval(timer); watching.remove(); };
  }, [ownerId, saved, locale, fairy]);
  const ready = over !== null && seen !== undefined && over > seen && !open && !paused && !held && !welcomeActive && inGarden && bookGone;
  useEffect(() => {
    if (!ready || over === null) return;
    const timer = setTimeout(() => {
      release.current ??= holdBondCelebration();
      setSeen(over); setOpen('card');
      AsyncStorage.setItem(classBreakSeenKey(ownerId), String(over)).catch(() => undefined);
    }, QUIET_MS);
    return () => clearTimeout(timer);
  }, [ready, over, ownerId]);
  useEffect(() => () => { release.current?.(); release.current = null; }, []);
  const finish = () => { setOpen(null); release.current?.(); release.current = null; };
  if (open === 'tea') return <TeaTogether onClose={finish} />;
  if (!open) return null;
  return <ComfortSheet testID="class-break" label={copy.label} onClose={finish}>
    <Image accessible={false} source={require('../../../assets/bond/ppl-portrait.webp')} style={styles.portrait} />
    <Text accessibilityLiveRegion="polite" style={styles.text}>{copy.text}</Text>
    <ComfortButton title={copy.tea} onPress={() => setOpen('tea')} />
    <ComfortButton quiet title={copy.later} onPress={finish} />
  </ComfortSheet>;
}
