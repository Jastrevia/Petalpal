import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './api';

// The Year of the Goat lambs (lib/year-lambs.js). The server owns the day they open, which lamb comes
// and what is done; before that day, or with an older server (404), there is nothing to show.
export type LambId = 'white' | 'black' | 'blackface' | 'grey' | 'brown' | 'spotted';
export type LambGiftId = 'new-year' | 'spring-festival';
export type LambGoalId = 'check-in' | 'event' | 'journal' | 'tea';
export const LAMB_IDS: readonly LambId[] = ['white', 'black', 'blackface', 'grey', 'brown', 'spotted'];
export const GOAT_FRAME = 'goat-2027';
export interface YearLambs {
  open: true; total: number; lambs: { id: LambId; source: string; localDate: string }[];
  gifts: { id: LambGiftId; from: string; open: boolean; claimed: boolean }[];
  goals: { id: LambGoalId; needed: number; done: number; claimed: boolean }[];
  frame: { id: string; earned: boolean; worn: boolean };
}
export type LambSource = LambGiftId | LambGoalId;

const listeners = new Set<() => void>();
/** A lamb came (from a letter or the page) or the frame changed: whoever shows them loads again. */
export const lambsChanged = () => listeners.forEach(listener => listener());

export async function loadYearLambs(): Promise<YearLambs | null> {
  const state = await apiRequest<YearLambs | { open: false }>('/api/collection/lambs');
  return state.open ? state : null;
}
export async function claimLamb(source: LambSource) {
  const result = await apiRequest<YearLambs & { created: boolean; lamb: LambId | null }>(`/api/collection/lambs/${source}/claim`, 'POST', {});
  lambsChanged();
  return result;
}
export async function wearGoatFrame(worn: boolean) {
  await apiRequest<YearLambs>('/api/collection/lambs/frame', 'PUT', { worn });
  lambsChanged();
}
/** Lambs that can be welcomed now: a gift whose day has come, or a small thing that is done. */
export const lambsWaiting = (state: YearLambs) => state.gifts.filter(gift => gift.open && !gift.claimed).length
  + state.goals.filter(goal => goal.done >= goal.needed && !goal.claimed).length;

/** The owner's lambs, or null while there is nothing to show; loaded while `active`. */
export function useYearLambs(active: boolean) {
  const [state, setState] = useState<YearLambs | null>(null);
  const reload = useCallback(() => loadYearLambs().then(setState).catch(() => { /* what is loaded still shows */ }), []);
  useEffect(() => {
    if (!active) return;
    const again = () => { void reload(); };
    again();
    listeners.add(again);
    return () => { listeners.delete(again); };
  }, [active, reload]);
  return { state, reload };
}
