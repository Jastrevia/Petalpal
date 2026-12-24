import { useFrameCallback, useSharedValue, type FrameInfo } from 'react-native-reanimated';

/**
 * useFrameCallback for the Garden's own clocks. A Garden left alone is painted 30 times a second (gardenFrameGate.ts); on the
 * frames between, its clocks wait too: every animation hangs on them, and working them all out 60 times a second for 30
 * pictures took a Kirin 990 half of one core. The time waited is handed over with the next step, so nothing runs slower.
 * `step` must be a worklet. Where there is no gate (the web), it is called every frame.
 */
export function useGardenFrame(step: (frame: FrameInfo) => void, autostart: boolean) {
  const waited = useSharedValue(0);
  return useFrameCallback(frame => {
    'worklet';
    const gate = (globalThis as unknown as { __skiaFrameGate?: { ticks(): boolean } }).__skiaFrameGate;
    const since = waited.value + (frame.timeSincePreviousFrame ?? 0);
    if (gate && !gate.ticks()) { waited.value = since; return; }
    waited.value = 0;
    step(frame.timeSincePreviousFrame === null ? frame : { ...frame, timeSincePreviousFrame: since });
  }, autostart);
}
