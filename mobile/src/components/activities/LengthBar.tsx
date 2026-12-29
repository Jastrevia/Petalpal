import { useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { LENGTH_STEP, LONGEST, SHORTEST } from '../../services/timetableTimes';
import type { PanelTheme } from '../features/PanelTheme';

const KNOB = 28;
/** How long a class lasts, set with one drag: half an hour at the left, four hours at the right. */
export function LengthBar({ minutes, label, said, theme, onChange }: { minutes: number; label: string; said: string; theme: PanelTheme; onChange: (minutes: number) => void }) {
  const [wide, setWide] = useState(0), from = useRef({ page: 0, at: 0 });
  const room = Math.max(1, wide - KNOB), part = Math.max(0, Math.min(1, (minutes - SHORTEST) / (LONGEST - SHORTEST)));
  const set = (x: number) => {
    const next = SHORTEST + Math.round(Math.max(0, Math.min(1, (x - KNOB / 2) / room)) * (LONGEST - SHORTEST) / LENGTH_STEP) * LENGTH_STEP;
    if (next !== minutes) onChange(next);
  };
  return <View testID="class-length-bar" accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min: SHORTEST, max: LONGEST, now: minutes, text: said }}
    accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
    onAccessibilityAction={event => onChange(Math.max(SHORTEST, Math.min(LONGEST, minutes + (event.nativeEvent.actionName === 'increment' ? LENGTH_STEP : -LENGTH_STEP))))}
    {...(Platform.OS === 'web' ? { tabIndex: 0 as const, onKeyDown: (event: { key: string; preventDefault: () => void }) => {
      const step = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? LENGTH_STEP : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -LENGTH_STEP : 0;
      if (step) { event.preventDefault(); onChange(Math.max(SHORTEST, Math.min(LONGEST, minutes + step))); }
    } } : {})}
    onLayout={event => setWide(event.nativeEvent.layout.width)} style={[styles.bar, WEB_DRAG]}
    onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
    onResponderGrant={(event: GestureResponderEvent) => { from.current = { page: event.nativeEvent.pageX, at: event.nativeEvent.locationX }; set(event.nativeEvent.locationX); }}
    onResponderMove={(event: GestureResponderEvent) => set(from.current.at + event.nativeEvent.pageX - from.current.page)}>
    <View pointerEvents="none" style={[styles.track, { backgroundColor: theme.input, borderColor: `${theme.gold}73` }]} />
    <View pointerEvents="none" style={[styles.track, styles.done, { width: KNOB / 2 + part * room, backgroundColor: theme.gold }]} />
    {/* A tick at every whole hour. */}
    {[60, 120, 180].map(hour => <Text key={hour} accessible={false} style={[styles.tick, { left: KNOB / 2 + (hour - SHORTEST) / (LONGEST - SHORTEST) * room - 10, color: theme.muted, pointerEvents: 'none' }]}>{hour / 60}</Text>)}
    <View pointerEvents="none" style={[styles.knob, { left: part * room, borderColor: theme.gold }]} />
  </View>;
}
/** In a browser the page would scroll away under a drag. */
export const WEB_DRAG = Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none' } as object : null;
/** A mouse press moves the focus off the open card, and react-native-web ends a drag inside whatever loses the focus: leave it where it is. */
export const KEEP_FOCUS = Platform.OS === 'web' ? { onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } as object : null;

const styles = StyleSheet.create({
  bar: { height: 58, justifyContent: 'flex-start' },
  track: { position: 'absolute', left: 0, right: 0, top: 17, height: 10, borderRadius: 5, borderWidth: 1 },
  done: { right: undefined, borderWidth: 0 },
  knob: { position: 'absolute', top: 8, width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 2, backgroundColor: '#FFF9EC' },
  tick: { position: 'absolute', top: 38, width: 20, textAlign: 'center', fontSize: 11.5, lineHeight: 16 },
});
