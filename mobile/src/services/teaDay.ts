import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { teaToday } from './eventReply';

// Three teas a day with her, then she waits for tomorrow (owner, 2026-12-29). The server counts them by the account's own
// day (lib/fairy-tea.js); without a connection this device's count stands in, by its own calendar.
export const TEAS_A_DAY = 3;
const PREFIX = 'petalpal.tea-day.v1:';
const dayOf = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
async function kept(owner: string): Promise<number> {
  try { const row = JSON.parse(await AsyncStorage.getItem(PREFIX + owner) ?? 'null'); return row?.day === dayOf() && Number.isInteger(row.count) ? row.count : 0; } catch { return 0; }
}
const keep = (owner: string, count: number) => AsyncStorage.setItem(PREFIX + owner, JSON.stringify({ day: dayOf(), count })).catch(() => undefined);
/** Signing out: nothing of it stays on the device. */
export async function forgetTeaDay() {
  const keys = (await AsyncStorage.getAllKeys().catch(() => [])).filter(key => key.startsWith(PREFIX));
  if (keys.length) await AsyncStorage.multiRemove(keys).catch(() => undefined);
}

/** How many teas they had today. `had` counts one more, or takes the server's own number; `full`: no more until tomorrow. */
export function useTeaDay(owner: string | undefined) {
  const [day, setDay] = useState({ count: 0, limit: TEAS_A_DAY }), [asked, setAsked] = useState(0);
  useEffect(() => {
    if (!owner) return;
    let live = true, midnight: ReturnType<typeof setTimeout> | undefined;
    void (async () => {
      const there = await teaToday(), count = there?.count ?? await kept(owner);
      if (!live) return;
      setDay({ count, limit: there?.limit ?? TEAS_A_DAY });
      if (there) void keep(owner, count);
      // Left open past midnight, the table is hers and yours again.
      const next = there?.nextAt ? Date.parse(there.nextAt) - Date.now() : NaN;
      if (next > 0 && next <= 86_400_000) midnight = setTimeout(() => { if (live) setAsked(now => now + 1); }, next + 1000);
    })();
    return () => { live = false; clearTimeout(midnight); };
  }, [owner, asked]);
  const had = useCallback((there?: { count: number; limit: number }) => setDay(now => {
    const next = there ?? { ...now, count: now.count + 1 };
    if (owner) void keep(owner, next.count);
    return next;
  }), [owner]);
  return { full: day.count >= day.limit, had };
}
