import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { MOCK_LETTERS, RELEASE_LETTERS, localizedLetter } from './mockLetters';
import { mailLetter } from './mailLetters';
import type { Letter } from './types';
import { confirmedReadLetters, ensureMailboxLoaded, hasUnclaimedGift, isLetterDeleted, mailDeliveries, subscribeMailbox } from '../../services/mailbox';

export const MAILBOX_LETTERS = __DEV__ ? MOCK_LETTERS : RELEASE_LETTERS;

// Which letters this device has opened, remembered across visits (letter ids only, no user
// data), so the Garden mailbox can glow brighter while something is still unread. Letters the
// owner deleted from their mailbox (services/mailbox.ts) are gone and never count as unread.
const KEY = 'petalpal.mailbox.readLetters.v1';
const readIds = new Set(MAILBOX_LETTERS.filter(letter => letter.read).map(letter => letter.id));
const listeners = new Set<() => void>();
// A personal letter glows until it is read and its gift opened.
const anyUnread = () => MAILBOX_LETTERS.some(letter => !readIds.has(letter.id) && !isLetterDeleted(letter.id))
  || mailDeliveries().some(item => !isLetterDeleted(item.id) && (!readIds.has(item.id) || hasUnclaimedGift(item.id)));
let unread = anyUnread();
const changed = () => {
  unread = anyUnread();
  listeners.forEach(listener => listener());
};
const save = () => { AsyncStorage.setItem(KEY, JSON.stringify([...readIds])).catch(() => undefined); };
AsyncStorage.getItem(KEY).then(value => {
  const ids: unknown = value ? JSON.parse(value) : [];
  if (Array.isArray(ids)) ids.forEach(id => { if (typeof id === 'string') readIds.add(id); });
  changed();
}).catch(() => undefined);
// What the server has as read (another device, an earlier sign-in) is read here too.
subscribeMailbox(() => {
  let added = false;
  for (const id of confirmedReadLetters()) if (!readIds.has(id)) { readIds.add(id); added = true; }
  if (added) save();
  changed();
});

export const isLetterRead = (id: string) => readIds.has(id);
/** The owner's mailbox in their language: personal letters newest first, then the shared ones; none they deleted. */
export function mailboxLetters(locale: string): Letter[] {
  const personal = [...mailDeliveries()].reverse().filter(item => !isLetterDeleted(item.id))
    .map(item => mailLetter(item, locale, readIds.has(item.id))).filter((letter): letter is Letter => letter !== null)
    .map(letter => ({ ...letter, mail: true }));
  const shared = MAILBOX_LETTERS.filter(letter => !isLetterDeleted(letter.id))
    .map(letter => ({ ...localizedLetter(letter, locale), read: readIds.has(letter.id) }));
  return [...personal, ...shared];
}
export function subscribeMailboxLetters(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function markLetterRead(id: string) {
  if (readIds.has(id)) return;
  readIds.add(id);
  save();
  changed();
}
// Wherever the unread glow is shown, the owner's server state is loaded once, so letters read or
// deleted on another device do not glow as unread here.
const subscribeUnread = (listener: () => void) => { void ensureMailboxLoaded(); return subscribeMailboxLetters(listener); };
export function useUnreadMail() {
  return useSyncExternalStore(subscribeUnread, () => unread, () => unread);
}
