import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { LAMB_IDS, useYearLambs, type LambId, type YearLambs } from './yearLambs';

// Which Year of the Goat lamb is out in the Garden: the one its owner chose on the lamb's card, else the lamb that came last.
// One at a time, so the Garden keeps only one lamb's pictures in memory. The choice is kept per account on this device.
export type GardenLambChoice = LambId | 'none' | null;
const keyOf = (owner: string) => `petalpal.garden.lamb.v1:${owner}`;
const listeners = new Set<(owner: string, choice: GardenLambChoice) => void>();
// Chosen since the app opened, so a choice whose saving failed still holds until then.
const chosen = new Map<string, GardenLambChoice>();

export const parseLambChoice = (value: string | null): GardenLambChoice => (value === 'none' || LAMB_IDS.includes(value as LambId) ? value as GardenLambChoice : null);
/** The lamb out in the Garden (null: none). `lambs` in the order they came. */
export function gardenLamb(lambs: YearLambs['lambs'] | undefined, choice: GardenLambChoice): LambId | null {
  if (!lambs?.length || choice === 'none') return null;
  return lambs.some(lamb => lamb.id === choice) ? choice as LambId : lambs[lambs.length - 1].id;
}
export function chooseGardenLamb(owner: string, choice: LambId | 'none') {
  chosen.set(owner, choice);
  listeners.forEach(listener => listener(owner, choice));
  AsyncStorage.setItem(keyOf(owner), choice).catch(() => undefined);
}

/** The owner's choice; undefined until it is read. */
export function useGardenLambChoice(owner: string | undefined) {
  const [read, setRead] = useState<{ owner: string; choice: GardenLambChoice } | null>(null);
  useEffect(() => {
    if (!owner) return;
    let live = true;
    const show = (of: string, choice: GardenLambChoice) => { if (live && of === owner) setRead({ owner, choice }); };
    listeners.add(show);
    if (chosen.has(owner)) queueMicrotask(() => show(owner, chosen.get(owner)!));
    else AsyncStorage.getItem(keyOf(owner)).catch(() => null).then(value => { if (!chosen.has(owner)) show(owner, parseLambChoice(value)); });
    return () => { live = false; listeners.delete(show); };
  }, [owner]);
  const choose = useCallback((choice: LambId | 'none') => { if (owner) chooseGardenLamb(owner, choice); }, [owner]);
  return { choice: owner && read?.owner === owner ? read.choice : undefined, choose };
}
/** The lamb out in the owner's Garden now, or null, and the owner's other lambs (one of whom sometimes comes to play with it);
 * asks the server for the lambs whenever the Garden becomes `active`. */
export function useGardenLamb(owner: string | undefined, active: boolean): { lamb: LambId | null; mates: readonly LambId[] } {
  const { state } = useYearLambs(Boolean(owner) && active), { choice } = useGardenLambChoice(owner);
  return useMemo(() => {
    const lamb = choice === undefined ? null : gardenLamb(state?.lambs, choice);
    return { lamb, mates: lamb ? (state?.lambs ?? []).map(l => l.id).filter(id => id !== lamb) : [] };
  }, [state, choice]);
}
