import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactionKind } from '../../../services/messageReactions';

/** How long a new 👎 may be taken back before the reasons and Block are offered. */
export const DISLIKE_ASK_MS = 3000;

/**
 * A new 👎 on a message shows at once and can be taken back at once: for its first three seconds it is only kept here, so
 * taking it back never waits for the server. Left alone it is saved, and the sheet with the reasons and Block opens.
 * Leaving the flower sooner (`flower` changes) saves it and opens nothing; nor does it when `quiet` (another dialog is up).
 */
export function useDislike(react: (id: string, next: ReactionKind | null) => unknown, flower: string | undefined, quiet: boolean) {
  const [waiting, setWaiting] = useState<string | null>(null);
  const pending = useRef<{ id: string; ask: () => void; timer: ReturnType<typeof setTimeout> } | null>(null);
  const latest = useRef({ react, quiet });
  useEffect(() => { latest.current = { react, quiet }; });
  const drop = useCallback(() => {
    const was = pending.current;
    if (was) { clearTimeout(was.timer); pending.current = null; setWaiting(null); }
    return was;
  }, []);
  const settle = useCallback((ask: boolean) => {
    const was = drop();
    if (!was) return;
    void latest.current.react(was.id, 'DISLIKE');
    if (ask && !latest.current.quiet) was.ask();
  }, [drop]);
  const press = useCallback((id: string, ask: () => void) => {
    if (pending.current?.id === id) { drop(); return; }
    settle(false);
    pending.current = { id, ask, timer: setTimeout(() => settle(true), DISLIKE_ASK_MS) };
    setWaiting(id);
  }, [drop, settle]);
  useEffect(() => () => settle(false), [flower, settle]);
  /** The message whose new 👎 can still be taken back, a tap on 👎, and taking it back without a tap on it. */
  return { waiting, press, cancel: drop };
}
