import { memo, useMemo, useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { AppLocale } from '../../services/locale';
import { daysShown, hoursShown, lanesOn, lasting, lengthOf, minutesOf, SLOT_MINUTES, timeOf, type TimetableClass } from '../../services/timetableTimes';
import type { PanelTheme } from '../features/PanelTheme';
import { clock, hourLabel, type TimetableCopy } from './activitiesCopy';
import { KEEP_FOCUS, WEB_DRAG } from './LengthBar';

const PETALS = require('@/assets/activities/wash.webp');
/** Half an hour of the week, in points: two of them are a comfortable tap, one is still enough to hit 9:30. */
const SLOT = 27, GUTTER = 42;
// Watercolour washes, the same in both panel themes and always under dark ink. A course keeps one colour all week.
const WASHES = [['#CCE0D2', '#7FA78E'], ['#F6DABB', '#D0986A'], ['#C9DFEE', '#7BA5C4'], ['#EFDFAE', '#C1A04E'], ['#F1D0D0', '#CB8A8C'], ['#C6E2E0', '#6FA9A5'], ['#DDCDE8', '#A98BBE']];
const INK = '#1F3F37';

/** The colour of each class, by course: the same name has the same wash. */
export function washes(classes: readonly TimetableClass[]) {
  const courses: string[] = [], of = new Map<string, readonly string[]>();
  for (const item of classes) {
    const course = item.name.trim().toLowerCase() || item.id;
    if (!courses.includes(course)) courses.push(course);
    of.set(item.id, WASHES[courses.indexOf(course) % WASHES.length]);
  }
  return of;
}

// The week as a university timetable: weekdays across, hours down. A tap on an empty half hour puts a class there, a
// tap on a class changes it, and its lower edge can be dragged to make it longer (`onLast`, with `onDrag` while a finger is on
// it, so the week holds still). `draft` is the class being written, shown where it will be.
export function WeekGrid({ classes, draft, today, locale, copy, theme, onPick, onOpen, onLast, onDrag }: {
  classes: TimetableClass[]; draft: TimetableClass | null; today: number; locale: AppLocale; copy: TimetableCopy; theme: PanelTheme;
  onPick: (day: number, start: string) => void; onOpen: (item: TimetableClass) => void;
  onLast: (item: TimetableClass) => Promise<unknown>; onDrag: (dragging: boolean) => void;
}) {
  const styles = useMemo(() => makeStyles(theme), [theme]);
  // The class whose lower edge is being dragged, as long as it is now; kept until it is saved.
  const [pulled, setPulled] = useState<TimetableClass | null>(null), pull = useRef({ page: 0, length: 0, now: null as TimetableClass | null });
  const all = pulled ? classes.map(item => (item.id === pulled.id ? pulled : item)) : classes;
  const shown = draft ? [...all.filter(item => item.id !== draft.id), ...(draft.end > draft.start ? [draft] : [])] : all;
  const follow = (item: TimetableClass, page: number) => { pull.current.now = lasting(item, pull.current.length + (page - pull.current.page) / SLOT * SLOT_MINUTES); setPulled(pull.current.now); };
  const letGo = (item: TimetableClass, page: number) => {
    onDrag(false);
    if (page !== pull.current.page) follow(item, page); // a touch without a move leaves an odd length as it is
    const { now } = pull.current, before = classes.find(entry => entry.id === item.id);
    if (!now || before?.end === now.end) { setPulled(null); return; }
    void onLast(now).finally(() => setPulled(null));
  };
  // Taken from the saved order, so a class does not change colour while it is being written.
  const colours = washes(draft && !classes.some(item => item.id === draft.id) ? [...classes, draft] : classes.map(item => (item.id === draft?.id ? draft : item)));
  const days = daysShown(shown), [first, last] = hoursShown(shown);
  return <View style={[styles.grid, { height: (last - first) * SLOT * 2 }]}>
    <View style={styles.gutter}>{Array.from({ length: last - first }, (_, index) => <Text key={index} numberOfLines={1} style={[styles.hour, { top: index * SLOT * 2 }]}>{hourLabel(first + index, locale).replace(' ', '\u2009')}</Text>)}</View>
    {days.map(day => <View key={day} style={[styles.column, day === today && styles.today]}>
      <Slots day={day} first={first} last={last} line={`${theme.gold}59`} faint={`${theme.gold}26`} onPick={onPick} />
      {lanesOn(shown, day).map(({ item, lane, lanes }) => {
        const top = (minutesOf(item.start) - first * 60) / SLOT_MINUTES * SLOT, height = Math.max(20, (minutesOf(item.end) - minutesOf(item.start)) / SLOT_MINUTES * SLOT);
        const [wash, edge] = colours.get(item.id) ?? WASHES[0], name = item.name.trim() || copy.aClass, pulling = pulled?.id === item.id;
        return [<Pressable key={item.id} testID={`class-${day}-${item.start}`} accessibilityRole="button" accessibilityHint={copy.edit}
          accessibilityLabel={`${copy.longDays[day - 1]}, ${name}, ${clock(item.start, locale)} – ${clock(item.end, locale)}`} onPress={() => onOpen(item)}
          style={({ pressed }) => [styles.class, { top: top + 1, height: height - 2, left: `${lane / lanes * 100}%`, width: `${100 / lanes}%` }, pressed && styles.pressed]}>
          <View style={[styles.wash, { backgroundColor: wash, borderColor: edge }, item === draft && styles.draft]}>
            <Image source={PETALS} resizeMode="cover" accessible={false} style={[styles.petals, { tintColor: edge }]} />
            <Text style={styles.name} numberOfLines={pulling ? 2 : height < 60 ? Math.max(1, Math.floor((height - 6) / 15)) : Math.floor((height - 20) / 15)}>{pulling ? copy.length(lengthOf(item)) : name}</Text>
            {height >= 60 ? <Text style={styles.when} numberOfLines={1}>{pulling ? copy.until(clock(item.end, locale).replace(/ [AP]M$/, '')) : clock(item.start, locale).replace(/ [AP]M$/, '')}</Text> : null}
          </View>
        </Pressable>,
        // Its lower edge. The length can also be set on the class's own card, which is what a screen reader uses.
        <View key={`${item.id}-edge`} {...KEEP_FOCUS} testID={`class-edge-${day}-${item.start}`} aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.edge, WEB_DRAG, { top: top + height - 15, left: `${lane / lanes * 100}%`, width: `${100 / lanes}%` }]}
          onStartShouldSetResponder={() => !draft && (!pulled || pulling)} onResponderTerminationRequest={() => false}
          onResponderGrant={event => { pull.current = { page: event.nativeEvent.pageY, length: lengthOf(item), now: item }; setPulled(item); onDrag(true); }}
          onResponderMove={event => follow(item, event.nativeEvent.pageY)}
          onResponderRelease={event => letGo(item, event.nativeEvent.pageY)} onResponderTerminate={() => { onDrag(false); setPulled(null); }}>
          <View style={[styles.grip, { backgroundColor: edge }, pulling && styles.gripped]} />
        </View>];
      })}
    </View>)}
  </View>;
}

/** The weekday names, which stay in place above the scrolling grid. */
export function WeekHead({ classes, today, copy, theme }: { classes: readonly TimetableClass[]; today: number; copy: TimetableCopy; theme: PanelTheme }) {
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return <View style={styles.head} accessible={false}><View style={styles.gutter} />{daysShown(classes).map(day =>
    <Text key={day} accessibilityLabel={copy.longDays[day - 1]} style={[styles.dayName, day === today && styles.todayName]}>{copy.gridDays[day - 1]}</Text>)}</View>;
}

// A day's empty half hours. They are for a finger or a mouse: a screen reader or keyboard would have to pass over a
// hundred of them, and has the "Add a class" button instead.
const Slots = memo(function Slots({ day, first, last, line, faint, onPick }: { day: number; first: number; last: number; line: string; faint: string; onPick: (day: number, start: string) => void }) {
  return <View aria-hidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    {Array.from({ length: (last - first) * 2 }, (_, index) => {
      const start = timeOf(first * 60 + index * SLOT_MINUTES);
      return <Pressable key={start} testID={`slot-${day}-${start}`} focusable={false} onPress={() => onPick(day, start)}
        style={({ pressed }) => [{ height: SLOT, borderTopWidth: StyleSheet.hairlineWidth, borderColor: index % 2 ? faint : line }, pressed && { backgroundColor: line }]} />;
    })}
  </View>;
});

const makeStyles = (theme: PanelTheme) => StyleSheet.create({
  grid: { flexDirection: 'row' },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 32 },
  gutter: { width: GUTTER },
  hour: { position: 'absolute', left: 0, right: 5, textAlign: 'right', marginTop: 1, fontSize: 11, lineHeight: 14, color: theme.muted, fontVariant: ['tabular-nums'] },
  column: { flex: 1, borderLeftWidth: StyleSheet.hairlineWidth, borderColor: `${theme.gold}59` },
  today: { backgroundColor: `${theme.gold}1F` },
  dayName: { flex: 1, textAlign: 'center', fontFamily: 'serif', fontSize: 15, lineHeight: 22, color: theme.muted },
  todayName: { color: theme.text, textDecorationLine: 'underline', textDecorationColor: theme.gold },
  class: { position: 'absolute', paddingHorizontal: 1 },
  wash: { flex: 1, borderRadius: 7, borderWidth: 1, paddingHorizontal: 4, paddingVertical: 2, overflow: 'hidden' },
  petals: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%', opacity: .5 },
  draft: { borderStyle: 'dashed', borderWidth: 1.5 },
  edge: { position: 'absolute', height: 26, alignItems: 'center', ...(Platform.OS === 'web' ? { cursor: 'ns-resize' as never } : {}) },
  grip: { marginTop: 8, width: 20, height: 3.5, borderRadius: 2, opacity: .85 },
  gripped: { width: 32, opacity: 1 },
  name: { fontFamily: 'serif', fontSize: 12, lineHeight: 15, color: INK },
  when: { fontSize: 10.5, lineHeight: 14, color: INK, fontVariant: ['tabular-nums'] },
  pressed: { opacity: .8 },
});
