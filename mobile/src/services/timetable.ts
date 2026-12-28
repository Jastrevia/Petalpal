import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './api';
import type { Timetable } from './timetableTimes';

// The owner's class timetable (lib/class-timetable.js). The server keeps it; the last one seen is kept on this device
// too, so a break is still noticed without a connection. An older server (404) has none: then there is no timetable to show.
export interface TimetableGift { id: string; name: { en: string; 'zh-Hans': string }; note: { en: string; 'zh-Hans': string } }
export interface SavedTimetable extends Timetable { gift: TimetableGift | null }

const keyOf = (owner: string) => `petalpal.timetable.v1:${owner}`;
const listeners = new Set<(owner: string, saved: SavedTimetable) => void>();
let latest: { owner: string; saved: SavedTimetable } | null = null;
function publish(owner: string, saved: SavedTimetable) {
  latest = { owner, saved };
  listeners.forEach(listener => listener(owner, saved));
  AsyncStorage.setItem(keyOf(owner), JSON.stringify(saved)).catch(() => undefined);
}
/** Signing out: nothing of this timetable stays on the device. */
export async function forgetTimetable() {
  latest = null;
  const kept = (await AsyncStorage.getAllKeys().catch(() => [])).filter(key => key.startsWith(keyOf('')));
  if (kept.length) await AsyncStorage.multiRemove(kept).catch(() => undefined);
}

export async function saveTimetable(owner: string, next: Timetable): Promise<SavedTimetable & { given: boolean }> {
  const result = await apiRequest<SavedTimetable & { given: boolean }>('/api/activities/timetable', 'PUT', { classes: next.classes, endsOn: next.endsOn });
  publish(owner, { classes: result.classes, endsOn: result.endsOn, gift: result.gift });
  return result;
}

const readKept = async (owner: string): Promise<SavedTimetable | null> => {
  try {
    const kept = JSON.parse(await AsyncStorage.getItem(keyOf(owner)) ?? 'null');
    return Array.isArray(kept?.classes) ? kept : null;
  } catch { return null; }
};

/** The timetable; null until known, or with an older server. `asked`: the server has answered or failed. */
export function useTimetable(owner: string | undefined, active = true) {
  const [read, setRead] = useState<{ owner: string; saved: SavedTimetable } | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    if (!owner) return;
    setFailed(false);
    try { publish(owner, await apiRequest<SavedTimetable>('/api/activities/timetable')); }
    catch { setFailed(true); }
  }, [owner]);
  useEffect(() => {
    if (!owner || !active) return;
    let live = true;
    const show = (of: string, saved: SavedTimetable) => { if (live && of === owner) setRead({ owner, saved }); };
    listeners.add(show);
    if (latest?.owner === owner) { const { saved } = latest; queueMicrotask(() => show(owner, saved)); }
    else {
      void readKept(owner).then(kept => { if (kept && latest?.owner !== owner) show(owner, kept); });
      queueMicrotask(() => { if (live) void reload(); });
    }
    return () => { live = false; listeners.delete(show); };
  }, [owner, active, reload]);
  return { saved: read && read.owner === owner ? read.saved : null, failed, reload };
}
