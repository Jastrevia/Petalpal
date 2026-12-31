import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from 'expo-router';
import { holdBondCelebration, useBondCelebrationHeld, useWelcomeActive } from '../../services/avatars';
import { ensureMailboxLoaded, isLetterDeleted, isLetterReadConfirmed, mailDeliveries, subscribeMailbox } from '../../services/mailbox';
import { MODAL_ORIENTATIONS } from '../../constants/orientation';
import { useBarClearance } from '../../hooks/useBarClearance';
import type { BondLocale } from '../bond/bondCopy';
import { usePanelTheme, type PanelTheme } from '../features/PanelTheme';
import { useOpeningStage } from '../opening/openingStage';
import { UPDATE_NEWS } from './updateNews';

export const updateNoticeSeenKey = (userId: string) => `petalpal_update_notice_seen_v1:${encodeURIComponent(userId)}`;
// Quiet time in the Garden before the card: whatever else opens first (check-in, level-up, AI question) goes first.
const QUIET_MS = 1200;
const COPY = {
  en: { title: 'New in your garden', open: 'Open the letter', read: 'See the letter', later: 'Later' },
  'zh-Hans': { title: '这次更新了什么', open: '去信箱拆礼物', read: '去看看这封信', later: '晚点再看' },
} as const;

/** The update letter that is here, if this app has news for it: not opened yet, or with new words since. */
const waitingUpdate = () => mailDeliveries().find(item => UPDATE_NEWS[item.id] && (UPDATE_NEWS[item.id].edition > 1 || !isLetterReadConfirmed(item.id)) && !isLetterDeleted(item.id))?.id ?? null;
/** What is remembered once a card is closed. The first edition was remembered by its letter's id alone. */
const seenMark = (id: string) => UPDATE_NEWS[id].edition > 1 ? `${id}#${UPDATE_NEWS[id].edition}` : id;

// Once after an update: a small card with what is new and a way to its letter, whose gifts are waiting.
// The server decides who gets the letter, so a new account never sees this. Closing the card marks it
// seen on this device; the letter and its gifts stay in the Mailbox.
export function UpdateNotice({ userId, locale, paused, onOpenLetter }: {
  userId: string; locale: BondLocale; paused: boolean; onOpenLetter: (letterId: string) => void;
}) {
  const copy = COPY[locale];
  const { theme, light } = usePanelTheme();
  const styles = useMemo(() => makeStyles(theme, light), [theme, light]);
  const clear = useBarClearance(14);
  const waiting = useSyncExternalStore(subscribeMailbox, waitingUpdate, waitingUpdate);
  const held = useBondCelebrationHeld();
  const welcomeActive = useWelcomeActive();
  const inGarden = useIsFocused();
  const bookGone = useOpeningStage() === 'gone';
  const [seen, setSeen] = useState<string | null | undefined>(undefined);
  const [open, setOpen] = useState<string | null>(null);
  const release = useRef<(() => void) | null>(null);
  useEffect(() => { void ensureMailboxLoaded(); }, [userId]);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(updateNoticeSeenKey(userId)).then(value => { if (active) setSeen(value); }).catch(() => { if (active) setSeen(null); });
    return () => { active = false; };
  }, [userId]);
  const ready = Boolean(waiting) && seen !== undefined && seen !== seenMark(waiting!) && !open && !paused && !held && !welcomeActive && inGarden && bookGone;
  useEffect(() => {
    if (!ready) return;
    // Once open it stays until it is closed, and holds the Garden's other cards.
    const timer = setTimeout(() => { release.current ??= holdBondCelebration(); setOpen(waiting); }, QUIET_MS);
    return () => clearTimeout(timer);
  }, [ready, waiting]);
  useEffect(() => () => { release.current?.(); release.current = null; }, []);
  const news = open ? UPDATE_NEWS[open] : null;
  if (!open || !news) return null;
  const giftsWait = !isLetterReadConfirmed(open);
  const close = (toLetter: boolean) => {
    const mark = seenMark(open);
    setSeen(mark); setOpen(null);
    AsyncStorage.setItem(updateNoticeSeenKey(userId), mark).catch(() => undefined);
    release.current?.(); release.current = null;
    if (toLetter) onOpenLetter(open);
  };
  return <Modal supportedOrientations={MODAL_ORIENTATIONS} transparent visible animationType="fade" statusBarTranslucent onRequestClose={() => close(false)}>
    <View style={[styles.backdrop, clear]}>
      <View testID="update-notice" accessibilityViewIsModal style={styles.card}>
        <Text style={styles.eyebrow}>PetalPal</Text>
        <Text accessibilityRole="header" style={styles.title}>{copy.title}</Text>
        <View style={styles.rule} />
        <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
          {news.items.map(item => <View key={item.text.en} style={styles.item}>
            <View style={styles.halo}><Image source={item.art} style={item.fills ? styles.fills : styles.art} resizeMode={item.fills ? 'cover' : 'contain'} accessible={false} /></View>
            <Text style={styles.text}>{item.text[locale]}</Text>
          </View>)}
          {giftsWait && <Text style={styles.gifts}>{news.gifts[locale]}</Text>}
        </ScrollView>
        <Pressable accessibilityRole="button" onPress={() => close(true)} style={({ pressed }) => [styles.button, pressed && styles.pressed, styles.focus]}>
          <Text style={styles.buttonText}>{giftsWait ? copy.open : copy.read}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => close(false)} style={({ pressed }) => [styles.later, pressed && styles.pressed, styles.focus]}>
          <Text style={styles.laterText}>{copy.later}</Text>
        </Pressable>
      </View>
    </View>
  </Modal>;
}

function makeStyles(theme: PanelTheme, light: boolean) {
  const hair = `${theme.gold}73`;
  return StyleSheet.create({
    backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B1F1B99' },
    card: { width: '100%', maxWidth: 400, maxHeight: '100%', paddingHorizontal: 22, paddingTop: 18, paddingBottom: 8, borderRadius: 28,
      backgroundColor: theme.background, borderWidth: 1, borderColor: hair },
    eyebrow: { fontSize: 11, fontWeight: '600', letterSpacing: 2.2, color: theme.muted, textAlign: 'center' },
    title: { fontFamily: 'serif', fontSize: 25, lineHeight: 33, color: theme.text, textAlign: 'center', marginTop: 2 },
    rule: { width: 56, height: 1, alignSelf: 'center', backgroundColor: hair, marginTop: 10 },
    scroll: { flexShrink: 1, flexGrow: 0 },
    list: { gap: 12, paddingVertical: 14 },
    item: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    halo: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2ECDD', borderWidth: 1, borderColor: hair },
    art: { width: 38, height: 38 },
    fills: { width: 46, height: 46 },
    text: { flex: 1, fontFamily: 'serif', fontSize: 15.5, lineHeight: 22, color: theme.text },
    gifts: { fontFamily: 'serif', fontSize: 15, lineHeight: 22, color: light ? '#7E5F25' : theme.gold, textAlign: 'center', marginTop: 2 },
    button: { alignSelf: 'stretch', minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: theme.gold, marginTop: 4 },
    buttonText: { fontFamily: 'serif', fontSize: 17, color: light ? '#1E3A33' : theme.background },
    later: { alignSelf: 'stretch', minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    laterText: { fontFamily: 'serif', fontSize: 15, color: theme.muted },
    pressed: { opacity: 0.8 },
    focus: Platform.OS === 'web' ? { outlineColor: light ? '#416651' : '#D6C58B' } : {},
  });
}
