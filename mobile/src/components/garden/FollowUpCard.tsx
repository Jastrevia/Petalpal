import { useEffect, useRef, useState } from 'react';
import { AppState, Image, Text, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import { holdBondCelebration, useBondCelebrationHeld, useWelcomeActive } from '../../services/avatars';
import { answerFollowUp, loadFollowUp, type FollowUp, type FollowUpAnswer } from '../../services/eventReply';
import type { BondLocale } from '../bond/bondCopy';
import { ComfortButton, ComfortChoice, ComfortSheet, useComfortStyles } from '../fairy/ComfortSheet';
import { SitWithHer } from '../fairy/SitWithHer';
import { TeaTogether } from '../fairy/TeaTogether';
import { useOpeningStage } from '../opening/openingStage';

// Longer than the update card's quiet time, so the two never open together: the first one holds the other.
const QUIET_MS = 2200, ASK_AGAIN_MS = 30 * 60_000;
const COPY = {
  en: { label: 'A question from your fairy', BETTER: 'Better', SAME: 'About the same', HARD: 'Still hard', later: 'Not now', sit: 'Sit with me for a while', tea: 'Make tea together', close: 'Okay' },
  'zh-Hans': { label: '小花仙想问问你', BETTER: '好多了', SAME: '差不多', HARD: '还是有点难受', later: '先不说', sit: '陪我坐一会儿', tea: '一起泡杯茶', close: '好' },
};

// The day after a heavy Event she asks once how it is. Any answer, or none, puts the question away for good.
export function FollowUpCard({ locale, paused }: { locale: BondLocale; paused: boolean }) {
  const copy = COPY[locale], styles = useComfortStyles();
  const held = useBondCelebrationHeld(), welcomeActive = useWelcomeActive(), inGarden = useIsFocused(), bookGone = useOpeningStage() === 'gone';
  const [waiting, setWaiting] = useState<FollowUp | null>(null);
  const [open, setOpen] = useState<FollowUp | null>(null);
  const [answered, setAnswered] = useState<{ answer: FollowUpAnswer; text: string } | null>(null);
  const [beside, setBeside] = useState<'sit' | 'tea' | null>(null);
  const release = useRef<(() => void) | null>(null), askedAt = useRef(0);
  useEffect(() => {
    let live = true;
    const ask = () => {
      if (Date.now() - askedAt.current < ASK_AGAIN_MS) return;
      askedAt.current = Date.now();
      void loadFollowUp().then(next => { if (live) setWaiting(next); });
    };
    ask();
    // An app left open overnight asks when it comes back.
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') ask(); });
    return () => { live = false; askedAt.current = 0; subscription.remove(); };
  }, []);
  const ready = Boolean(waiting) && !open && !beside && !paused && !held && !welcomeActive && inGarden && bookGone;
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => { release.current ??= holdBondCelebration(); setAnswered(null); setOpen(waiting); }, QUIET_MS);
    return () => clearTimeout(timer);
  }, [ready, waiting]);
  useEffect(() => () => { release.current?.(); release.current = null; }, []);
  const finish = () => { setOpen(null); setBeside(null); setWaiting(null); release.current?.(); release.current = null; };
  const answer = (choice: FollowUpAnswer) => {
    if (!open) return;
    const sent = answerFollowUp(open.eventId, choice).catch(() => null);
    if (choice === 'LATER') { finish(); return; }
    void sent.then(result => { if (result?.text) setAnswered({ answer: choice, text: result.text }); else finish(); });
  };
  if (beside === 'sit') return <SitWithHer onClose={finish} />;
  if (beside === 'tea') return <TeaTogether onClose={finish} />;
  if (!open) return null;
  return <ComfortSheet testID="follow-up" label={copy.label} onClose={() => answered ? finish() : answer('LATER')}>
    <Image accessible={false} source={require('../../../assets/bond/ppl-portrait.webp')} style={styles.portrait} />
    <Text accessibilityLiveRegion="polite" style={styles.text}>{answered ? answered.text : open.question}</Text>
    {answered ? <>
      {answered.answer === 'HARD' ? <View style={styles.choices}><ComfortChoice title={copy.sit} onPress={() => setBeside('sit')} /><ComfortChoice title={copy.tea} onPress={() => setBeside('tea')} /></View> : null}
      <ComfortButton quiet={answered.answer === 'HARD'} title={copy.close} onPress={finish} />
    </> : <>
      <View style={styles.choices}><ComfortChoice title={copy.BETTER} onPress={() => answer('BETTER')} />
        <ComfortChoice title={copy.SAME} onPress={() => answer('SAME')} /><ComfortChoice title={copy.HARD} onPress={() => answer('HARD')} /></View>
      <ComfortButton quiet title={copy.later} onPress={() => answer('LATER')} />
    </>}
  </ComfortSheet>;
}
