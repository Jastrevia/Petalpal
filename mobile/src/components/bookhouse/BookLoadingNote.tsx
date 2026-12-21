import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { tt } from '../../services/treehouseCopy';
import { ParchmentButton } from './TreehouseArt';

// A book leaves its shelf only once all of its pictures and fonts are in (MonthBook / MonthlyReportBook). On a slow or
// failing connection that can take a while: this note says the book is on its way, and once it has taken too long it
// offers a way back (and, during the first-time tour, a way on), so nobody is ever left before a silent shelf.

const serif = Platform.select({ ios: 'Georgia', web: 'Georgia', default: 'serif' });

/** Nothing for a moment (a normal opening never flashes the note), then "opening", then "slow" with a way out. */
export const BOOK_NOTE_AFTER_MS = 700;
export const BOOK_SLOW_AFTER_MS = 12_000;
export type BookLoadingPhase = 'hidden' | 'opening' | 'slow';
export function bookLoadingPhase(elapsedMs: number): BookLoadingPhase {
  if (elapsedMs >= BOOK_SLOW_AFTER_MS) return 'slow';
  return elapsedMs >= BOOK_NOTE_AFTER_MS ? 'opening' : 'hidden';
}

/** `loading`: a book was chosen and is not drawn yet. `tour`: the first-time tour is waiting for this book. */
export function BookLoadingNote({ loading, tour, onGiveUp, bottom }: { loading: boolean; tour: boolean; onGiveUp: () => void; bottom: number }) {
  const [phase, setPhase] = useState<BookLoadingPhase>('hidden');
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- each new wait starts from nothing
    setPhase('hidden');
    if (!loading) return;
    const start = Date.now(), update = () => setPhase(bookLoadingPhase(Date.now() - start));
    const timers = [setTimeout(update, BOOK_NOTE_AFTER_MS), setTimeout(update, BOOK_SLOW_AFTER_MS)];
    return () => timers.forEach(clearTimeout);
  }, [loading]);
  if (!loading || phase === 'hidden') return null;
  return <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
    <View accessibilityLiveRegion="polite" style={styles.card}>
      <Text style={styles.text}>{tt(phase === 'slow' ? 'The connection is slow. Your book is still on its way…' : 'Opening your book…')}</Text>
      {phase === 'slow' && <ParchmentButton secondary label={tt(tour ? 'Skip this step for now' : 'Back to the shelf')} onPress={onGiveUp}
        style={{ marginTop: 10, alignSelf: 'center', paddingHorizontal: 18 }} />}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 2100, elevation: 2100 },
  card: { maxWidth: 360, backgroundColor: '#315E49F2', paddingHorizontal: 18, paddingVertical: 12, borderRadius: 20 },
  text: { fontFamily: serif, fontSize: 15, lineHeight: 21, color: '#FFF3D8', textAlign: 'center' },
});
