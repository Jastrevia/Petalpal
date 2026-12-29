import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

const TUNE = require('@/assets/activities/tea/music-box.m4a'), PLAYS_MS = 25_000;

/** The music box on the tea table: open, it plays its tune once and closes again. A silenced phone stays silent, and the
 *  owner's own music goes on underneath. Without sound the dancer still turns. */
export function useMusicBox() {
  const [open, setOpen] = useState(false), player = useRef<AudioPlayer | null>(null);
  const toggle = useCallback(() => setOpen(now => !now), []);
  useEffect(() => {
    if (!open) return;
    let live = true;
    void (async () => {
      try {
        await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', allowsRecording: false, shouldPlayInBackground: false });
        if (!live) return;
        player.current ??= createAudioPlayer(TUNE);
        await player.current.seekTo(0).catch(() => undefined);
        if (live) player.current.play();
      } catch { /* no sound here */ }
    })();
    const end = setTimeout(() => setOpen(false), PLAYS_MS);
    return () => { live = false; clearTimeout(end); try { player.current?.pause(); } catch { /* already gone */ } };
  }, [open]);
  useEffect(() => () => { try { player.current?.remove(); } catch { /* already gone */ } player.current = null; }, []);
  return { open, toggle };
}
