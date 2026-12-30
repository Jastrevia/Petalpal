import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './api';
import { TEA_RECIPES } from './teaRecipes';

// Which recipes the owner has made (lib/tea-recipes.js). The server keeps them with the account; this device keeps them
// too, so a tea made without a connection, or with an older server, is in the book at once and is sent the next time.
const keyOf = (owner: string) => `petalpal.tea-recipes.v1:${owner}`, KNOWN = new Set(TEA_RECIPES.map(recipe => recipe.id));
const known = (ids: unknown): string[] => (Array.isArray(ids) ? [...new Set(ids.filter((id): id is string => KNOWN.has(id)))] : []);
const readKept = async (owner: string) => { try { return known(JSON.parse(await AsyncStorage.getItem(keyOf(owner)) ?? '[]')); } catch { return []; } };
const keep = (owner: string, made: string[]) => AsyncStorage.setItem(keyOf(owner), JSON.stringify(made)).catch(() => undefined);
/** Signing out: nothing of this book stays on the device. */
export async function forgetTeaBook() {
  const kept = (await AsyncStorage.getAllKeys().catch(() => [])).filter(key => key.startsWith(keyOf('')));
  if (kept.length) await AsyncStorage.multiRemove(kept).catch(() => undefined);
}
async function send(owner: string, made: string[]): Promise<string[]> {
  const all = known((await apiRequest<{ recipes: string[] }>('/api/fairy/tea/recipes', 'POST', { recipes: made })).recipes);
  const both = known([...all, ...made]);
  void keep(owner, both);
  return both;
}

/** The recipes made so far, the oldest first; null until this device has looked. `add` says whether the recipe is new. */
export function useTeaBook(owner: string | undefined) {
  const [book, setBook] = useState<{ owner: string; made: string[] } | null>(null);
  useEffect(() => {
    if (!owner) return;
    let live = true;
    const show = (more: string[]) => { if (live) setBook(now => ({ owner, made: known([...(now?.owner === owner ? now.made : []), ...more]) })); };
    void (async () => {
      const kept = await readKept(owner);
      show(kept);
      try {
        const there = known((await apiRequest<{ recipes: string[] }>('/api/fairy/tea/recipes')).recipes), missing = kept.filter(id => !there.includes(id));
        if (!live) return;
        show(there);
        if (missing.length) await send(owner, missing); else void keep(owner, there);
      } catch { /* the book on this device is what there is */ }
    })();
    return () => { live = false; };
  }, [owner]);
  const made = book && book.owner === owner ? book.made : null;
  const add = useCallback((id: string) => {
    if (!owner || !made || made.includes(id)) return false;
    const next = [...made, id];
    setBook({ owner, made: next });
    void keep(owner, next);
    void send(owner, next).catch(() => undefined);
    return true;
  }, [made, owner]);
  return { made, add };
}
