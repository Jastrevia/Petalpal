import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MODAL_ORIENTATIONS } from '../../constants/orientation';
import { hasUnclaimedGift } from '../../services/mailbox';
import { BOTANICAL_ICONS as SEALS } from './LetterEnvelope';
import type { Letter, PaperTone } from './types';

const TONES: Record<PaperTone, string> = { cream: '#FFF8E6', aged: '#F3E4C4', rose: '#F7E1DF', sage: '#E2ECDD', lavender: '#E8E3F2' };

export type LetterShelf = 'all' | 'unread' | 'gift';
const COPY = {
  en: { title: 'Your letters', unread: (n: number) => `${n} unread`, allRead: 'All read', gifts: (n: number) => `${n} with a gift inside`, open: 'See all letters', close: 'Close',
    shelf: { all: 'All', unread: 'Unread', gift: 'Gifts' }, notYet: 'Not read yet', done: 'Read', gift: 'Gift inside', noUnread: 'You have read every letter.', noGift: 'Every gift has been opened.' },
  'zh-Hans': { title: '所有来信', unread: (n: number) => `${n} 封未读`, allRead: '都读过了', gifts: (n: number) => `${n} 封有礼物没领`, open: '查看所有来信', close: '关闭',
    shelf: { all: '全部', unread: '未读', gift: '有礼物' }, notYet: '还没读', done: '读过了', gift: '有礼物没领', noUnread: '每一封都读过了。', noGift: '礼物都领完了。' },
};
const words = (locale: string) => COPY[locale === 'zh-Hans' ? 'zh-Hans' : 'en'];
/** The letters of a shelf, those still sealed first; the newest first within each. */
export function shelve(letters: Letter[], shelf: LetterShelf, gift: (id: string) => boolean = hasUnclaimedGift) {
  const kept = letters.filter(letter => (shelf === 'unread' ? !letter.read : shelf === 'gift' ? gift(letter.id) : true));
  return { sealed: kept.filter(letter => !letter.read), opened: kept.filter(letter => letter.read) };
}

/** Under the letters: which one is up, and how many are still unread. A tap opens the list. */
export function LetterCount({ letters, index, locale, disabled, onPress }: { letters: Letter[]; index: number; locale: string; disabled: boolean; onPress: () => void }) {
  const copy = words(locale), unread = letters.filter(letter => !letter.read).length;
  return <Pressable testID="letter-index-open" accessibilityRole="button" accessibilityLabel={`${copy.open}, ${unread ? copy.unread(unread) : copy.allRead}`} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.count, pressed && styles.pressed]}>
    {unread ? <View style={styles.dot} /> : null}
    <Text style={styles.countText}>{letters.length ? index + 1 : 0} / {letters.length} · {unread ? copy.unread(unread) : copy.allRead}</Text>
    <Text style={styles.countMore}>☰</Text>
  </Pressable>;
}

/** Every letter at a glance: a sealed envelope is unread, a painting is one already opened. A tap turns to that letter. */
export function LetterIndex({ letters, selectedId, locale, onSelect, onClose }: { letters: Letter[]; selectedId: string; locale: string; onSelect: (id: string) => void; onClose: () => void }) {
  const [shelf, setShelf] = useState<LetterShelf>('all'), copy = words(locale), { height } = useWindowDimensions(), insets = useSafeAreaInsets();
  const { sealed, opened } = shelve(letters, shelf), unread = letters.filter(letter => !letter.read).length, gifts = letters.filter(letter => hasUnclaimedGift(letter.id)).length;
  const row = (letter: Letter) => {
    const gift = hasUnclaimedGift(letter.id);
    return <Pressable key={letter.id} testID={`letter-row-${letter.id}`} accessibilityRole="button" accessibilityState={{ selected: letter.id === selectedId }}
      accessibilityLabel={[letter.read ? copy.done : copy.notYet, letter.subject, letter.date, gift ? copy.gift : ''].filter(Boolean).join(', ')} onPress={() => onSelect(letter.id)}
      style={({ pressed }) => [styles.row, !letter.read && styles.rowSealed, letter.id === selectedId && styles.rowHere, pressed && styles.pressed]}>
      {letter.read ? <Image accessible={false} source={letter.art ?? SEALS[letter.botanicalIcon]} resizeMode="cover" style={styles.painting} />
        : <View style={[styles.envelope, { backgroundColor: TONES[letter.paperTone ?? 'cream'] }]}><View style={styles.flap} /><Image accessible={false} source={SEALS[letter.botanicalIcon]} style={styles.seal} /></View>}
      <View style={styles.text}>
        <Text numberOfLines={2} style={[styles.subject, !letter.read && styles.subjectSealed]}>{letter.subject}</Text>
        <Text numberOfLines={1} style={styles.snippet}>{letter.snippet}</Text>
        {gift ? <Text style={styles.gift}>{copy.gift}</Text> : null}
      </View>
      <View style={styles.side}><Text style={styles.date}>{letter.date}</Text>{letter.read ? null : <View style={styles.dot} />}</View>
    </Pressable>;
  };
  return <Modal transparent visible animationType="fade" supportedOrientations={MODAL_ORIENTATIONS} onRequestClose={onClose}>
    <View style={[styles.scrim, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={StyleSheet.absoluteFill} />
      <View testID="letter-index" accessibilityViewIsModal style={[styles.sheet, { maxHeight: Math.min(720, height - insets.top - insets.bottom - 24) }]}>
        <View style={styles.header}>
          <View style={styles.text}>
            <Text accessibilityRole="header" style={styles.title}>{copy.title}</Text>
            <Text style={styles.summary}>{unread ? copy.unread(unread) : copy.allRead}{gifts ? ` · ${copy.gifts(gifts)}` : ''}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable>
        </View>
        <View accessibilityRole="tablist" style={styles.shelves}>{(['all', 'unread', 'gift'] as const).map(each => <Pressable key={each} testID={`letter-shelf-${each}`} accessibilityRole="tab" accessibilityState={{ selected: shelf === each }} onPress={() => setShelf(each)} style={[styles.shelf, shelf === each && styles.shelfHere]}>
          <Text style={[styles.shelfText, shelf === each && styles.shelfTextHere]}>{copy.shelf[each]} {each === 'all' ? letters.length : each === 'unread' ? unread : gifts}</Text></Pressable>)}</View>
        <ScrollView style={styles.list} contentContainerStyle={styles.listInner}>
          {sealed.length ? <Text accessibilityRole="header" style={styles.group}>{copy.notYet}</Text> : null}
          {sealed.map(row)}
          {opened.length ? <Text accessibilityRole="header" style={styles.group}>{copy.done}</Text> : null}
          {opened.map(row)}
          {!sealed.length && !opened.length ? <Text style={styles.empty}>{shelf === 'gift' ? copy.noGift : copy.noUnread}</Text> : null}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  count: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6 },
  countText: { fontFamily: 'serif', fontSize: 15, color: '#FFF4DC' },
  countMore: { fontSize: 14, color: '#E9D3A0' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#C9622E' },
  pressed: { opacity: .75 },
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, backgroundColor: '#0A1A1799' },
  sheet: { width: '100%', maxWidth: 480, borderRadius: 24, borderWidth: 1, borderColor: '#CBB17C', backgroundColor: '#FAF5E8', paddingTop: 16, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: 'serif', fontSize: 23, lineHeight: 30, color: '#163F45' },
  summary: { fontSize: 13.5, lineHeight: 19, color: '#657A6E' },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#CBB17C', backgroundColor: '#FFF9EC' },
  closeText: { fontFamily: 'serif', fontSize: 24, lineHeight: 28, color: '#163F45' },
  shelves: { flexDirection: 'row', gap: 8, paddingHorizontal: 18, paddingTop: 12 },
  shelf: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#CBB17C' },
  shelfHere: { backgroundColor: '#163F45', borderColor: '#163F45' },
  shelfText: { fontFamily: 'serif', fontSize: 14.5, color: '#163F45' },
  shelfTextHere: { color: '#FFF4DC' },
  list: { flexShrink: 1 },
  listInner: { paddingHorizontal: 14, paddingBottom: 18, gap: 8 },
  group: { fontFamily: 'serif', fontSize: 14, lineHeight: 20, color: '#7A5A20', marginTop: 12, marginLeft: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, padding: 8, borderRadius: 16, borderWidth: 1, borderColor: '#E6DBC0' },
  rowSealed: { backgroundColor: '#FFFDF6', borderColor: '#CBB17C' },
  rowHere: { borderWidth: 2, borderColor: '#528F83' },
  envelope: { width: 64, height: 48, borderRadius: 5, borderWidth: 1, borderColor: '#CBB17C', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  flap: { position: 'absolute', top: -34, width: 50, height: 50, borderWidth: 1, borderColor: '#CBB17C', transform: [{ rotate: '45deg' }] },
  seal: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#C98A3C' },
  painting: { width: 64, height: 48, borderRadius: 8, opacity: .8 },
  subject: { fontFamily: 'serif', fontSize: 16, lineHeight: 22, color: '#5B6A62' },
  subjectSealed: { fontWeight: '700', color: '#163F45' },
  snippet: { fontSize: 13, lineHeight: 18, color: '#657A6E' },
  gift: { fontFamily: 'serif', fontSize: 13, lineHeight: 18, color: '#9A4A1E' },
  side: { alignItems: 'flex-end', gap: 8 },
  date: { fontSize: 12.5, lineHeight: 17, color: '#657A6E' },
  empty: { fontFamily: 'serif', fontSize: 15, lineHeight: 22, color: '#657A6E', textAlign: 'center', paddingVertical: 28 },
});
