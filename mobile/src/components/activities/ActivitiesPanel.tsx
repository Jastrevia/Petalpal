import { useEffect, useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { MODAL_ORIENTATIONS } from '../../constants/orientation';
import { useBarClearance } from '../../hooks/useBarClearance';
import { useUprightWidth } from '../../hooks/uprightWidth';
import { holdBondCelebration } from '../../services/avatars';
import { useFairyName, withFairyName } from '../../services/fairyName';
import type { AppLocale } from '../../services/locale';
import { useTimetable } from '../../services/timetable';
import { nextClass } from '../../services/timetableTimes';
import { TeaTogether } from '../fairy/TeaTogether';
import { usePanelTheme, type PanelTheme } from '../features/PanelTheme';
import { usePauseGardenWhile } from '../garden/gardenOverlayPause';
import { ACTIVITIES_COPY, clock, TIMETABLE_COPY } from './activitiesCopy';
import { TimetableSheet } from './TimetableSheet';

// Activities (活动), opened from the Garden dock under Collection (owner, 2026-12-28): the class timetable, whose
// reminder says when class is over, and tea with her. New activities get a tile here.
export const ACTIVITIES_ART = require('@/assets/garden-dock/activities-moon.webp');
const BOOK = require('@/assets/activities/timetable-card.webp');
const TEA = require('@/assets/activities/tea-card.webp');

export function ActivitiesPanel({ visible, locale, ownerId, onClose }: { visible: boolean; locale: AppLocale; ownerId: string; onClose: () => void }) {
  const clear = useBarClearance(14), maxWidth = useUprightWidth(420, 14);
  const copy = withFairyName(ACTIVITIES_COPY[locale], useFairyName()), words = TIMETABLE_COPY[locale];
  const { theme, light } = usePanelTheme();
  const styles = useMemo(() => makeStyles(theme), [theme, light]); // eslint-disable-line react-hooks/exhaustive-deps
  const [open, setOpen] = useState<'timetable' | 'tea' | null>(null);
  const { saved, failed, reload } = useTimetable(ownerId, visible);
  // The Garden behind it rests, and its own cards wait until this is closed.
  usePauseGardenWhile(visible);
  useEffect(() => (visible ? holdBondCelebration() : undefined), [visible]);
  const now = new Date(), next = saved && nextClass(saved, now);
  const note = !saved?.classes.length ? copy.timetableNone : !next ? copy.noNext
    : copy.next(`${next.ahead === 0 ? words.today : next.ahead === 1 ? words.tomorrow : words.longDays[(now.getDay() + 6 + next.ahead) % 7]} ${clock(next.item.start, locale)}`);
  const tile = (id: string, art: ImageSourcePropType, title: string, small: string, onPress: () => void) =>
    <Pressable key={id} testID={`activity-${id}`} accessibilityRole="button" accessibilityLabel={`${title}, ${small}`} onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
      <Image source={art} style={styles.picture} resizeMode="cover" accessible={false} />
      <View style={styles.tileText}><Text style={styles.tileTitle}>{title}</Text><Text style={styles.small}>{small}</Text></View>
      <View pointerEvents="none" style={styles.inset} />
    </Pressable>;
  return <Modal supportedOrientations={MODAL_ORIENTATIONS} transparent visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <View style={[styles.backdrop, clear]}>
      <View accessibilityViewIsModal accessibilityLabel={copy.title} style={[styles.sheet, { maxWidth }]} testID="activities-panel">
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Image source={ACTIVITIES_ART} style={styles.moon} resizeMode="contain" accessible={false} />
          <Text accessibilityRole="header" style={styles.title}>{copy.title}</Text>
          <Text style={styles.intro}>{copy.intro}</Text>
          {/* No tile with an older server, or before the first answer without a connection. */}
          {saved ? tile('timetable', BOOK, copy.timetable, note, () => setOpen('timetable'))
            : failed ? null : <View style={[styles.tile, styles.waiting]}><Image source={BOOK} style={styles.picture} resizeMode="cover" accessible={false} />
              <View style={styles.tileText}><Text style={styles.tileTitle}>{copy.timetable}</Text><Text style={styles.small}> </Text></View></View>}
          {tile('tea', TEA, copy.tea, copy.teaNote, () => setOpen('tea'))}
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable>
      </View>
    </View>
    {open === 'timetable' && saved ? <TimetableSheet ownerId={ownerId} saved={saved} locale={locale} onClose={() => { setOpen(null); void reload(); }} /> : null}
    {open === 'tea' ? <TeaTogether onClose={() => setOpen(null)} /> : null}
  </Modal>;
}

const makeStyles = (theme: PanelTheme) => StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 14, backgroundColor: '#0B1F1B99' },
  scroll: { flexGrow: 0 },
  content: { paddingTop: 20, paddingBottom: 22, paddingHorizontal: 16 },
  sheet: { width: '100%', maxHeight: '100%', borderRadius: 28, overflow: 'hidden',
    backgroundColor: theme.background, borderWidth: 1, borderColor: theme.gold },
  moon: { width: 84, height: 84, alignSelf: 'center' },
  title: { textAlign: 'center', fontFamily: 'serif', fontSize: 28, color: theme.text, marginTop: 2 },
  intro: { textAlign: 'center', fontSize: 13, lineHeight: 19, color: theme.muted, marginTop: 4, marginBottom: 4 },
  // A painting with its name on the mount below it, framed twice in gold.
  tile: { marginTop: 14, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: theme.gold, backgroundColor: theme.surface },
  waiting: { opacity: .5 },
  picture: { width: '100%', height: 128 },
  inset: { position: 'absolute', top: 4, right: 4, bottom: 4, left: 4, borderRadius: 16, borderWidth: 1, borderColor: `${theme.gold}80` },
  tileText: { alignItems: 'center', paddingTop: 8, paddingBottom: 14, paddingHorizontal: 14, borderTopWidth: 1, borderColor: theme.gold },
  tileTitle: { fontFamily: 'serif', fontSize: 20, lineHeight: 28, color: theme.text, textAlign: 'center' },
  small: { fontSize: 13, lineHeight: 18, color: theme.muted, marginTop: 1, textAlign: 'center' },
  pressed: { opacity: .8, transform: [{ scale: .98 }] },
  close: { position: 'absolute', top: 12, right: 12, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.gold },
  closeText: { fontSize: 22, lineHeight: 26, color: theme.text },
});
