import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { MODAL_ORIENTATIONS } from '../../constants/orientation';
import { useBarClearance } from '../../hooks/useBarClearance';
import { useUprightWidth } from '../../hooks/uprightWidth';
import { useFairyName, withFairyName } from '../../services/fairyName';
import type { AppLocale } from '../../services/locale';
import { saveTimetable, type SavedTimetable, type TimetableGift } from '../../services/timetable';
import { classAt, endOfWeeks, lasting, LATEST_END, minutesOf, timeOf, usualLength, weekdayOf, weeksLeft, type Timetable, type TimetableClass } from '../../services/timetableTimes';
import { useClassReminders } from '../../services/useClassReminders';
import { keepsakeArt } from '../bond/keepsakeArt';
import { ComfortButton, ComfortSheet, useComfortStyles } from '../fairy/ComfortSheet';
import { usePanelTheme, type PanelTheme } from '../features/PanelTheme';
import { KEYBOARD_BEHAVIOR } from '../keyboardPadding';
import { clock, hourLabel, shortDate, TIMETABLE_COPY, type TimetableCopy } from './activitiesCopy';
import { LengthBar } from './LengthBar';
import { WeekGrid, WeekHead } from './WeekGrid';

const ROSE = require('@/assets/activities/wild-rose.webp');
const MOST = 30, NAME = 24, LAST_WEEK = 30, FIRST_WEEKS = 16, LENGTHS = [60, 90, 120];
const HOURS = Array.from({ length: 18 }, (_, index) => index + 6), MINUTES = Array.from({ length: 12 }, (_, index) => index * 5);
const freshId = () => `c${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
type Styles = ReturnType<typeof makeStyles>;

// The class timetable as a university week (owner, 2026-12-28): tap an empty half hour to put a class there, tap a class
// to change it; each change is saved at once. The card for one class lies over the week, which shows it as it is written.
export function TimetableSheet({ ownerId, saved, locale, onClose }: { ownerId: string; saved: SavedTimetable; locale: AppLocale; onClose: () => void }) {
  const clear = useBarClearance(10), upright = useUprightWidth(560, 10), screen = useWindowDimensions(), short = screen.height < 520;
  // On a phone held sideways the week takes the room there is.
  const width = short ? Math.min(620, screen.width - 120) : upright;
  const fairy = useFairyName(), copy = withFairyName(TIMETABLE_COPY[locale], fairy);
  const { theme, light } = usePanelTheme();
  const styles = useMemo(() => makeStyles(theme, light), [theme, light]);
  const [draft, setDraft] = useState<TimetableClass | null>(null), [settings, setSettings] = useState(false);
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const [gift, setGift] = useState<TimetableGift | null>(null);
  const reminders = useClassReminders(ownerId);
  const now = new Date(), today = weekdayOf(now), full = saved.classes.length >= MOST;

  async function save(next: Timetable) {
    if (busy) return false;
    setBusy(true); setFailed(false);
    try {
      const result = await saveTimetable(ownerId, next);
      if (result.given && result.gift) setGift(result.gift);
      return true;
    } catch { setFailed(true); return false; }
    finally { setBusy(false); }
  }
  const closeCard = () => { setDraft(null); setSettings(false); setFailed(false); };
  const keep = (classes: TimetableClass[]) => void save({ endsOn: saved.endsOn, classes }).then(done => { if (done) closeCard(); });
  const usual = usualLength(saved.classes), [dragging, setDragging] = useState(false);
  const pick = useCallback((day: number, start: string) => { if (!full) { setFailed(false); setDraft(classAt(freshId(), day, start, usual)); } }, [full, usual]);
  const weeks = saved.endsOn ? weeksLeft(now, saved.endsOn) : 0;
  const setWeeks = (count: number) => void save({ classes: saved.classes, endsOn: count > 0 ? endOfWeeks(now, Math.min(LAST_WEEK, count)) : null });
  const remindNote = { unavailable: Platform.OS === 'web' ? copy.remindWeb : copy.remindUpdate, off: copy.remindOff, on: copy.remindOn, blocked: copy.remindBlocked };
  const problem = failed ? copy.failed : full ? copy.full : null, card = Boolean(draft) || settings;

  return <Modal supportedOrientations={MODAL_ORIENTATIONS} transparent visible animationType="fade" statusBarTranslucent onRequestClose={card ? closeCard : onClose}>
    <KeyboardAvoidingView behavior={KEYBOARD_BEHAVIOR} style={[styles.backdrop, clear]}>
      <View accessibilityViewIsModal accessibilityLabel={copy.title} style={[styles.sheet, { width }]} testID="timetable">
        <View style={styles.under} aria-hidden={card} importantForAccessibility={card ? 'no-hide-descendants' : 'auto'}>
          <Image source={ROSE} style={styles.rose} resizeMode="contain" accessible={false} />
          <Text accessibilityRole="header" style={styles.title}>{copy.title}</Text>
          {short ? null : <Text style={styles.intro}>{copy.intro} {saved.gift ? copy.privateNote : copy.giftNote}</Text>}
          <WeekHead classes={draft ? [...saved.classes, draft] : saved.classes} today={today} copy={copy} theme={theme} />
          {/* In a browser the edge itself stops the page (WEB_DRAG); a list that cannot scroll there loses the focus, which would end the drag. */}
          <ScrollView style={styles.scroll} scrollEnabled={Platform.OS === 'web' || !dragging} showsVerticalScrollIndicator={false}>
            <WeekGrid classes={saved.classes} draft={draft} today={today} locale={locale} copy={copy} theme={theme} onPick={pick} onOpen={item => { setFailed(false); setDraft(item); }}
              onDrag={setDragging} onLast={item => save({ endsOn: saved.endsOn, classes: saved.classes.map(entry => (entry.id === item.id ? item : entry)) })} />
          </ScrollView>
          {problem && !card ? <Text accessibilityLiveRegion="polite" style={styles.problem}>{problem}</Text> : null}
          <View style={styles.actions}>
            <Pressable testID="timetable-add" accessibilityRole="button" accessibilityState={{ disabled: full }} disabled={full} onPress={() => pick(today > 5 ? 1 : today, '09:00')}
              style={({ pressed }) => [styles.action, full && styles.waiting, pressed && styles.pressed]}><Text style={styles.addText}>{copy.add}</Text></Pressable>
            {saved.classes.length ? <Pressable testID="timetable-settings" accessibilityRole="button" onPress={() => { setFailed(false); setSettings(true); }}
              style={({ pressed }) => [styles.action, pressed && styles.pressed]}><Text style={styles.addText}>{copy.settingsRow}</Text></Pressable> : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable>
        </View>
        {card ? <View style={styles.over}>
          <Pressable aria-hidden focusable={false} importantForAccessibility="no" onPress={closeCard} style={StyleSheet.absoluteFill} />
          <View style={styles.card} testID="timetable-card">
            {draft ? <ClassEditor key={draft.id} styles={styles} theme={theme} locale={locale} copy={copy} busy={busy} failed={failed} item={draft} onChange={setDraft}
              isNew={!saved.classes.some(entry => entry.id === draft.id)} onBack={closeCard}
              onRemove={() => keep(saved.classes.filter(entry => entry.id !== draft.id))}
              onSave={item => keep(saved.classes.some(entry => entry.id === item.id) ? saved.classes.map(entry => (entry.id === item.id ? item : entry)) : [...saved.classes, item])} />
              : <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
                {reminders.state ? <View style={styles.setting}>
                  <View style={styles.settingText}><Text style={styles.settingTitle}>{copy.remind}</Text><Text style={styles.small}>{remindNote[reminders.state]}</Text></View>
                  {reminders.state === 'blocked' ? <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={({ pressed }) => [styles.toSettings, pressed && styles.pressed]}>
                    <Text style={styles.addText}>{copy.settings}</Text></Pressable>
                    : reminders.state === 'unavailable' ? null
                    : <Pressable testID="timetable-remind" accessibilityRole="switch" accessibilityLabel={copy.remind} accessibilityState={{ checked: reminders.state === 'on' }} aria-checked={reminders.state === 'on'}
                      onPress={() => void reminders.turn(reminders.state !== 'on', { locale, fairy })} style={styles.switchArea}>
                      <View style={[styles.track, reminders.state === 'on' && styles.trackOn]}><View style={[styles.knob, reminders.state === 'on' && styles.knobOn]} /></View></Pressable>}
                </View> : null}
                <View style={styles.setting}>
                  <View style={styles.settingText}><Text style={styles.settingTitle}>{copy.term}</Text>
                    <Text style={styles.small}>{saved.endsOn ? copy.termWeeks(weeks, shortDate(saved.endsOn, locale)) : copy.termNone}</Text></View>
                  <Step styles={styles} sign="−" label={copy.fewer} disabled={busy || !saved.endsOn} onPress={() => setWeeks(weeks - 1)} />
                  <Step styles={styles} sign="+" label={copy.more} disabled={busy || weeks >= LAST_WEEK} onPress={() => setWeeks(saved.endsOn ? weeks + 1 : FIRST_WEEKS)} />
                </View>
                {failed ? <Text accessibilityLiveRegion="polite" style={styles.problem}>{copy.failed}</Text> : null}
                <Pressable testID="timetable-settings-close" accessibilityRole="button" onPress={closeCard} style={({ pressed }) => [styles.add, pressed && styles.pressed]}><Text style={styles.addText}>{copy.back}</Text></Pressable>
              </ScrollView>}
          </View>
        </View> : null}
      </View>
    </KeyboardAvoidingView>
    {gift ? <GiftCard gift={gift} locale={locale} onClose={() => setGift(null)} /> : null}
  </Modal>;
}

function Step({ styles, sign, label, disabled, onPress }: { styles: Styles; sign: string; label: string; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.step, disabled && styles.waiting, pressed && styles.pressed]}><Text style={styles.stepText}>{sign}</Text></Pressable>;
}

function ClassEditor({ styles, theme, locale, copy, item, isNew, busy, failed, onChange, onBack, onSave, onRemove }: {
  styles: Styles; theme: PanelTheme; locale: AppLocale; copy: TimetableCopy; item: TimetableClass; isNew: boolean; busy: boolean; failed: boolean;
  onChange: (item: TimetableClass) => void; onBack: () => void; onSave: (item: TimetableClass) => void; onRemove: () => void;
}) {
  const { name, days, start, end } = item, length = minutesOf(end) - minutesOf(start);
  // The usual lengths are one tap; anything else is behind "other times".
  const [exact, setExact] = useState<'start' | 'end' | null>(null);
  const [sure, setSure] = useState(false);
  const minutes = minutesOf(exact === 'end' ? end : start);
  function choose(next: number) {
    if (exact === 'end') onChange({ ...item, end: timeOf(next) });
    // The class keeps its length when its start moves.
    else onChange({ ...item, start: timeOf(next), end: timeOf(Math.min(LATEST_END, next + Math.max(5, length))) });
  }
  const problem = !days.length ? copy.noDay : end <= start ? copy.order : null;
  const cell = (label: string, a11y: string, chosen: boolean, onPress: () => void) => <Pressable key={label} accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{ selected: chosen }}
    onPress={onPress} style={({ pressed }) => [styles.cell, chosen && styles.chosen, pressed && styles.pressed]}><Text style={[styles.cellText, chosen && styles.chosenText]}>{label}</Text></Pressable>;
  const time = (which: 'start' | 'end', label: string, value: string) => <Pressable testID={`class-${which}`} accessibilityRole="button" accessibilityLabel={`${label} ${clock(value, locale)}`} accessibilityState={{ expanded: exact === which }}
    onPress={() => setExact(exact === which ? null : which)} style={[styles.time, exact === which && styles.timeOpen]}><Text style={styles.small}>{label}</Text><Text style={styles.timeText}>{clock(value, locale)}</Text></Pressable>;
  return <>
    <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <TextInput testID="class-name" accessibilityLabel={copy.name} placeholder={copy.name} placeholderTextColor={theme.muted} value={name} onChangeText={text => onChange({ ...item, name: text })} maxLength={NAME} style={styles.input}
        returnKeyType="done" onSubmitEditing={() => { if (!busy && !problem) onSave({ ...item, name: name.trim() }); }} />
      <Text style={styles.label}>{copy.on}</Text>
      <View style={styles.week}>{copy.days.map((day, index) => {
        const chosen = days.includes(index + 1);
        return <Pressable key={copy.longDays[index]} testID={`class-day-${index + 1}`} accessibilityRole="checkbox" accessibilityLabel={copy.longDays[index]} accessibilityState={{ checked: chosen }} aria-checked={chosen}
          onPress={() => onChange({ ...item, days: chosen ? days.filter(entry => entry !== index + 1) : [...days, index + 1].sort((a, b) => a - b) })} style={[styles.weekday, chosen && styles.chosen]}>
          <Text style={[styles.cellText, chosen && styles.chosenText]}>{day}</Text></Pressable>;
      })}</View>
      <View style={styles.times}>{time('start', copy.from, start)}{time('end', copy.to, end)}</View>
      {exact ? <>
        <Text style={styles.label}>{copy.hour}</Text>
        <View style={styles.cells}>{HOURS.map(hour => cell(hourLabel(hour, locale), hourLabel(hour, locale), Math.floor(minutes / 60) === hour, () => choose(hour * 60 + (minutes % 60))))}</View>
        <Text style={styles.label}>{copy.minute}</Text>
        <View style={styles.cells}>{MINUTES.map(minute => cell(String(minute).padStart(2, '0'), `${copy.minute} ${minute}`, minutes % 60 === minute, () => choose(Math.floor(minutes / 60) * 60 + minute)))}</View>
      </> : <>
        <View style={styles.lasts}><Text style={styles.label}>{copy.lasts}</Text><Text testID="class-lasts" style={styles.lastsNow}>{copy.length(length)}</Text><Text style={[styles.label, styles.lastsHint]}>{copy.lastsHint}</Text></View>
        <LengthBar minutes={length} label={copy.lasts} said={copy.length(length)} theme={theme} onChange={next => onChange(lasting(item, next))} />
        <View style={styles.week}>{LENGTHS.map(entry => <Pressable key={entry} testID={`class-length-${entry}`} accessibilityRole="button" accessibilityState={{ selected: length === entry }}
          onPress={() => onChange(lasting(item, entry))} style={[styles.weekday, length === entry && styles.chosen]}>
          <Text style={[styles.lengthText, length === entry && styles.chosenText]}>{copy.length(entry)}</Text></Pressable>)}</View>
      </>}
      {isNew ? null : <Pressable testID="class-remove" accessibilityRole="button" disabled={busy} onPress={() => (sure ? onRemove() : setSure(true))} style={({ pressed }) => [styles.remove, pressed && styles.pressed]}>
        <Text accessibilityLiveRegion="polite" style={styles.removeText}>{sure ? copy.removeSure : copy.remove}</Text></Pressable>}
    </ScrollView>
    {problem || failed ? <Text accessibilityLiveRegion="polite" style={styles.problem}>{problem ?? copy.failed}</Text> : null}
    <View style={styles.actions}>
      <Pressable accessibilityRole="button" onPress={onBack} style={({ pressed }) => [styles.action, pressed && styles.pressed]}><Text style={styles.addText}>{copy.back}</Text></Pressable>
      <Pressable testID="class-save" accessibilityRole="button" accessibilityState={{ disabled: busy || Boolean(problem), busy }} disabled={busy || Boolean(problem)}
        onPress={() => onSave({ ...item, name: name.trim() })} style={({ pressed }) => [styles.action, styles.actionMain, problem && styles.waiting, pressed && styles.pressed]}>
        {busy ? <ActivityIndicator size="small" color={styles.actionMainText.color} /> : <Text style={[styles.addText, styles.actionMainText]}>{copy.save}</Text>}</Pressable>
    </View>
  </>;
}

/** The first timetable's keepsake, with her words for it. */
function GiftCard({ gift, locale, onClose }: { gift: TimetableGift; locale: AppLocale; onClose: () => void }) {
  const styles = useComfortStyles(), copy = TIMETABLE_COPY[locale], art = keepsakeArt(gift.id);
  return <ComfortSheet testID="timetable-gift" label={copy.gift} onClose={onClose}>
    {art ? <Image source={art} style={{ width: 132, height: 132 }} resizeMode="contain" accessible={false} /> : null}
    <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{copy.gift}</Text>
    <Text style={styles.text}>{gift.name[locale]}{'\n'}{gift.note[locale]}</Text>
    <Text style={styles.caption}>{copy.giftKept}</Text>
    <ComfortButton title={copy.giftClose} onPress={onClose} />
  </ComfortSheet>;
}

function makeStyles(theme: PanelTheme, light: boolean) {
  const hair = `${theme.gold}73`, onGold = light ? '#1E3A33' : theme.background;
  return StyleSheet.create({
    backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B1F1BB3' },
    sheet: { maxHeight: '100%', borderRadius: 26, overflow: 'hidden', backgroundColor: theme.background, borderWidth: 1, borderColor: theme.gold },
    under: { flexShrink: 1, paddingTop: 18, paddingBottom: 12, paddingHorizontal: 12 },
    // The card of one class, over the foot of the week it belongs to.
    over: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end', backgroundColor: '#0B1F1B40' },
    card: { maxHeight: '100%', paddingTop: 14, paddingBottom: 14, paddingHorizontal: 16, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderColor: theme.gold, backgroundColor: theme.background },
    scroll: { flexGrow: 0, flexShrink: 1, ...(Platform.OS === 'web' ? { outlineWidth: 0 } : {}) },
    rose: { position: 'absolute', left: -26, top: -30, width: 104, height: 92 },
    title: { textAlign: 'center', fontFamily: 'serif', fontSize: 26, lineHeight: 34, color: theme.text, marginTop: 4, marginHorizontal: 40 },
    intro: { textAlign: 'center', fontSize: 13, lineHeight: 19, color: theme.muted, marginTop: 2, marginBottom: 4 },
    add: { minHeight: 48, marginTop: 14, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.gold, backgroundColor: theme.surface },
    addText: { fontFamily: 'serif', fontSize: 16, lineHeight: 23, color: theme.text },
    setting: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 60, marginTop: 10 },
    settingText: { flex: 1 },
    settingTitle: { fontFamily: 'serif', fontSize: 16, lineHeight: 23, color: theme.text },
    small: { fontSize: 12.5, lineHeight: 18, color: theme.muted },
    step: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.gold, backgroundColor: theme.surface },
    stepText: { fontSize: 20, lineHeight: 24, color: theme.text },
    toSettings: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.gold },
    switchArea: { width: 60, height: 44, alignItems: 'flex-end', justifyContent: 'center' },
    track: { width: 52, height: 30, borderRadius: 15, padding: 3, backgroundColor: theme.input, borderWidth: 1, borderColor: theme.border },
    trackOn: { backgroundColor: theme.gold, borderColor: theme.gold },
    knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFF9EC' },
    knobOn: { alignSelf: 'flex-end' },
    input: { minHeight: 48, paddingHorizontal: 16, borderRadius: 24, borderWidth: 1, borderColor: theme.gold, backgroundColor: theme.input, color: theme.text, fontSize: 16,
      ...(Platform.OS === 'web' ? { outlineColor: theme.gold } : {}) },
    label: { fontSize: 12.5, lineHeight: 18, color: theme.muted, marginTop: 12, marginBottom: 6 },
    lasts: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
    lastsNow: { fontFamily: 'serif', fontSize: 20, lineHeight: 27, color: theme.text },
    lastsHint: { marginLeft: 'auto' },
    week: { flexDirection: 'row', gap: 4 },
    weekday: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: hair, backgroundColor: theme.surface },
    times: { flexDirection: 'row', gap: 10, marginTop: 14 },
    time: { flex: 1, minHeight: 60, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: hair, backgroundColor: theme.surface },
    timeOpen: { borderColor: theme.gold, backgroundColor: theme.input },
    timeText: { fontFamily: 'serif', fontSize: 20, lineHeight: 27, color: theme.text },
    // Six to a row, whatever the width.
    cells: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -2 },
    cell: { width: '16.66%', minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: theme.background, backgroundColor: theme.surface },
    lengthText: { fontFamily: 'serif', fontSize: 14, color: theme.text },
    cellText: { fontFamily: 'serif', fontSize: 15, color: theme.text },
    chosen: { backgroundColor: theme.gold },
    chosenText: { color: onGold },
    remove: { minHeight: 44, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
    removeText: { fontFamily: 'serif', fontSize: 15, color: theme.muted },
    problem: { fontSize: 13, lineHeight: 19, color: theme.text, textAlign: 'center', marginTop: 8 },
    actions: { flexDirection: 'row', gap: 10, marginTop: 10 },
    action: { flex: 1, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.gold },
    actionMain: { backgroundColor: theme.gold },
    actionMainText: { color: onGold },
    waiting: { opacity: .5 },
    pressed: { opacity: .8 },
    close: { position: 'absolute', top: 12, right: 12, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
      backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.gold },
    closeText: { fontSize: 22, lineHeight: 26, color: theme.text },
  });
}
