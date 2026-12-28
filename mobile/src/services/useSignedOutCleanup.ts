import { useEffect } from 'react';
import { useAuth } from './auth';
import { clearReminders } from './classReminders';
import { forgetTimetable } from './timetable';

/** Signed out, this device keeps no timetable and no class reminder comes. A failed start (no connection) still has its identity, so it is not signed out. */
export function useSignedOutCleanup() {
  const { phase, identity } = useAuth(), signedOut = phase === 'signedOut' && !identity;
  useEffect(() => { if (signedOut) { void clearReminders(); void forgetTimetable(); } }, [signedOut]);
}
