import { useEffect, useState } from 'react';
import { getWorldTimePhase } from '../garden/world-time/WorldTimeProvider';

/** Whether it is dark at the tea table: the Garden's own hours (its lanterns are lit from 7 in the evening to 6 in the morning). */
export function useTeaNight() {
  const [night, setNight] = useState(isDark);
  useEffect(() => { const clock = setInterval(() => setNight(isDark()), 60_000); return () => clearInterval(clock); }, []);
  return night;
}
function isDark() {
  // The Garden's own development switch: ?phase=day, evening or night.
  const chosen = __DEV__ && typeof window !== 'undefined' && window.location?.search ? new URLSearchParams(window.location.search).get('phase') : null;
  return (chosen ?? getWorldTimePhase(new Date().getHours())) !== 'day';
}
