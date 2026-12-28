import { useMemo, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MODAL_ORIENTATIONS } from '../../constants/orientation';
import { useBarClearance } from '../../hooks/useBarClearance';
import { usePanelTheme, type PanelTheme } from '../features/PanelTheme';

/** The quiet card for time with her (sitting, tea, the day-after question): one column that scrolls on a short screen. */
export function ComfortSheet({ testID, label, onClose, children }: { testID: string; label: string; onClose: () => void; children: ReactNode }) {
  const styles = useComfortStyles();
  const clear = useBarClearance(14);
  return <Modal supportedOrientations={MODAL_ORIENTATIONS} transparent visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
    <View style={[styles.backdrop, clear]}>
      <View testID={testID} accessibilityViewIsModal accessibilityLabel={label} style={styles.card}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>{children}</ScrollView>
      </View>
    </View>
  </Modal>;
}

export function ComfortButton({ title, onPress, quiet = false, disabled = false }: { title: string; onPress: () => void; quiet?: boolean; disabled?: boolean }) {
  const styles = useComfortStyles();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [quiet ? styles.quiet : styles.button, disabled && styles.waiting, pressed && styles.pressed, styles.focus]}>
    <Text style={quiet ? styles.quietText : styles.buttonText}>{title}</Text>
  </Pressable>;
}

/** One of several equal answers or things to do. */
export function ComfortChoice({ title, onPress }: { title: string; onPress: () => void }) {
  const styles = useComfortStyles();
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.choice, pressed && styles.pressed, styles.focus]}>
    <Text style={styles.choiceText}>{title}</Text>
  </Pressable>;
}

export function useComfortStyles() {
  const { theme, light } = usePanelTheme();
  return useMemo(() => makeStyles(theme, light), [theme, light]);
}
function makeStyles(theme: PanelTheme, light: boolean) {
  const hair = `${theme.gold}73`;
  return StyleSheet.create({
    backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B1F1BB3' },
    card: { width: '100%', maxWidth: 400, maxHeight: '100%', borderRadius: 28, overflow: 'hidden', backgroundColor: theme.background, borderWidth: 1, borderColor: hair },
    scroll: { flexGrow: 0, flexShrink: 1 },
    content: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 12, gap: 14, alignItems: 'center' },
    title: { fontFamily: 'serif', fontSize: 22, lineHeight: 31, color: theme.text, textAlign: 'center' },
    text: { fontFamily: 'serif', fontSize: 17, lineHeight: 27, color: theme.text, textAlign: 'center' },
    caption: { fontSize: 13, lineHeight: 19, color: theme.muted, textAlign: 'center' },
    portrait: { width: 88, height: 88, borderRadius: 44, borderWidth: 1, borderColor: theme.gold, backgroundColor: '#F2ECDD' },
    button: { alignSelf: 'stretch', minHeight: 48, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: theme.gold },
    buttonText: { fontFamily: 'serif', fontSize: 17, lineHeight: 24, color: light ? '#1E3A33' : theme.background, textAlign: 'center' },
    choice: { alignSelf: 'stretch', minHeight: 48, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 24,
      borderWidth: 1, borderColor: theme.gold, backgroundColor: theme.surface },
    choiceText: { fontFamily: 'serif', fontSize: 17, lineHeight: 24, color: theme.text, textAlign: 'center' },
    choices: { alignSelf: 'stretch', gap: 10 },
    quiet: { alignSelf: 'stretch', minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    quietText: { fontFamily: 'serif', fontSize: 15, color: theme.muted },
    waiting: { opacity: .5 },
    pressed: { opacity: .8 },
    focus: Platform.OS === 'web' ? { outlineColor: light ? '#416651' : '#D6C58B' } : {},
  });
}
