import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { mailDeliveries, subscribeMailbox, syncMailbox } from '../../services/mailbox';
import { usePanelTheme, type PanelTheme } from '../features/PanelTheme';
import { HOLIDAY_NAMES, HOLIDAY_PIECES, HOLIDAYS, STAMP_ART, holidayCollection, nextHolidayDate } from '../mailbox/holidayArt';
import type { BondLocale } from '../bond/bondCopy';
import { MODAL_ORIENTATIONS } from '../../constants/orientation';
import { useBarClearance } from '../../hooks/useBarClearance';

// The Holiday album (节日纪念册), in Collection: the stamp each holiday letter brought (with the years
// it came) and the dogs' holiday pieces. A holiday not collected yet shows faintly with the day its
// next letter comes. Only the Christmas pieces can be worn so far; the album says so plainly.
const MEDALLION = '#EAE8D7';
export const ALBUM_COPY = {
  en: { title: 'Holiday album', close: 'Close', stamps: 'Stamps', outfits: 'Holiday outfits', count: (owned: number, total: number) => `${owned} / ${total}`,
    arrives: (date: string) => `Letter on ${date}`, due: (date: string) => date, kept: 'Kept', wear: 'Wearable', pets: { puppy: 'Golden pup', maltese: 'Maltese' },
    note: 'Each holiday sends a letter with its stamp, on the date shown. To put on the Christmas pieces, tap a dog in the Garden, then Dress up, Holiday. The others cannot be worn yet: we are still painting how the dogs look in them.',
    tile: 'Holiday album', date: (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }) },
  'zh-Hans': { title: '节日纪念册', close: '关闭', stamps: '邮票', outfits: '节日新衣', count: (owned: number, total: number) => `${owned} / ${total}`,
    arrives: (date: string) => `${date}来信`, due: (date: string) => `${date}来信`, kept: '已收藏', wear: '可以穿了', pets: { puppy: '小金毛', maltese: '马尔济斯' },
    note: '每个节日都会寄来一封信，带着它的邮票。圣诞的两件现在就能穿：在花园里点一下狗狗，选「换装」，再选「节日」。其他几件暂时还穿不上，穿上的样子我们还在画。',
    tile: '节日纪念册', date: (iso: string) => `${Number(iso.slice(5, 7))}月${Number(iso.slice(8, 10))}日` },
};

const localToday = () => {
  const now = new Date(), pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

export function useHolidayCollection() {
  const deliveries = useSyncExternalStore(subscribeMailbox, mailDeliveries, mailDeliveries);
  return useMemo(() => holidayCollection(deliveries), [deliveries]);
}

export function HolidayAlbum({ visible, locale, onClose }: { visible: boolean; locale: BondLocale; onClose: () => void }) {
  const clear = useBarClearance(14);
  const copy = ALBUM_COPY[locale];
  const { theme, light } = usePanelTheme();
  const styles = useMemo(() => makeStyles(theme), [theme, light]);
  const { width } = useWindowDimensions();
  const { stamps, pieces } = useHolidayCollection();
  useEffect(() => { if (visible) void syncMailbox(); }, [visible]);
  const today = localToday();
  const sheet = Math.min(400, width - 28);
  // (38: the sheet's padding and its border, or the fourth stamp would not fit its row.)
  const cell = Math.floor((sheet - 38 - 3 * 8) / 4);
  // Four holidays bring pieces: the same four columns.
  const piece = cell;

  return <Modal supportedOrientations={MODAL_ORIENTATIONS} transparent visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <View style={[styles.backdrop, clear]}>
      <View accessibilityViewIsModal accessibilityLabel={copy.title} style={[styles.sheet, { width: sheet }]} testID="holiday-album">
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text accessibilityRole="header" style={styles.title}>{copy.title}</Text>

          <Text style={styles.section}>{copy.stamps} · {copy.count(stamps.size, HOLIDAYS.length)}</Text>
          <View style={styles.grid}>
            {HOLIDAYS.map(holiday => {
              const years = stamps.get(holiday), name = HOLIDAY_NAMES[locale][holiday];
              const next = years ? null : nextHolidayDate(holiday, today);
              const sub = years ? years.join(' · ') : next ? copy.due(copy.date(next)) : '';
              return <View key={holiday} testID={`album-stamp-${holiday}`} accessible accessibilityLabel={`${name}, ${years ? `${copy.kept}, ${sub}` : next ? copy.arrives(copy.date(next)) : ''}`}
                style={[styles.stampCell, { width: cell }]}>
                <Image source={STAMP_ART[holiday]} style={[{ width: cell - 6, height: cell - 6 }, !years && styles.faint]} resizeMode="contain" accessible={false} />
                <Text numberOfLines={2} style={[styles.label, !years && styles.dim]}>{name}</Text>
                <Text numberOfLines={1} style={styles.small}>{sub}</Text>
              </View>;
            })}
          </View>

          <Text style={styles.section}>{copy.outfits} · {copy.count(HOLIDAY_PIECES.filter(item => pieces.has(`${item.petId}:${item.id}`)).length, HOLIDAY_PIECES.length)}</Text>
          <View style={styles.grid}>
            {/* One column per holiday: the golden puppy's pieces, then the Maltese's. */}
            {[...HOLIDAY_PIECES].sort((a, b) => (a.petId === b.petId ? 0 : a.petId === 'puppy' ? -1 : 1)).map(item => {
              const owned = pieces.has(`${item.petId}:${item.id}`);
              const next = owned ? null : nextHolidayDate(item.holiday, today);
              const arrival = next ? copy.arrives(copy.date(next)) : HOLIDAY_NAMES[locale][item.holiday];
              const state = owned ? (item.wearable ? copy.wear : copy.kept) : next ? copy.due(copy.date(next)) : arrival;
              return <View key={`${item.petId}-${item.id}`} testID={`album-piece-${item.petId}-${item.id}`} accessible
                accessibilityLabel={`${item.name[locale]}, ${copy.pets[item.petId]}, ${owned ? state : arrival}`} style={[styles.pieceCell, { width: piece }]}>
                <View style={[styles.medallion, { width: piece - 10, height: piece - 10, borderRadius: (piece - 10) / 2 }, !owned && styles.faint]}>
                  <Image source={item.art} style={{ width: piece - 20, height: piece - 20 }} resizeMode="contain" accessible={false} />
                </View>
                <Text numberOfLines={2} style={[styles.label, !owned && styles.dim]}>{item.name[locale]}</Text>
                <Text numberOfLines={1} style={styles.small}>{copy.pets[item.petId]}</Text>
                <Text numberOfLines={1} style={[styles.small, owned && styles.kept]}>{state}</Text>
              </View>;
            })}
          </View>

          <Text style={styles.note}>{copy.note}</Text>
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={styles.close}>
          <Text style={styles.closeText}>×</Text>
        </Pressable>
      </View>
    </View>
  </Modal>;
}

function makeStyles(theme: PanelTheme) {
  return StyleSheet.create({
    backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 14, backgroundColor: '#0B1F1B99' },
    sheet: { maxHeight: '100%', paddingTop: 18, paddingBottom: 18, paddingHorizontal: 18, borderRadius: 26, backgroundColor: theme.background, borderWidth: 1, borderColor: theme.gold },
    scroll: { flexGrow: 0 },
    title: { textAlign: 'center', fontFamily: 'serif', fontSize: 26, color: theme.text, marginTop: 4, marginBottom: 4 },
    section: { fontFamily: 'serif', fontSize: 16, color: theme.text, marginTop: 14, marginBottom: 8 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-start' },
    stampCell: { alignItems: 'center', marginBottom: 6 },
    pieceCell: { alignItems: 'center', marginBottom: 8 },
    kept: { color: theme.gold },
    medallion: { alignItems: 'center', justifyContent: 'center', backgroundColor: MEDALLION, borderWidth: 1, borderColor: theme.gold },
    faint: { opacity: 0.28 },
    label: { fontFamily: 'serif', fontSize: 12.5, color: theme.text, marginTop: 4, textAlign: 'center' },
    dim: { opacity: 0.7 },
    small: { fontSize: 10.5, color: theme.muted, marginTop: 1, textAlign: 'center' },
    note: { fontSize: 12, color: theme.muted, textAlign: 'center', marginTop: 10, lineHeight: 17 },
    close: { position: 'absolute', top: 12, right: 12, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
      backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.gold },
    closeText: { fontSize: 22, lineHeight: 26, color: theme.text },
  });
}
