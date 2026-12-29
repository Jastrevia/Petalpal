import { useEffect } from 'react';
import { useAuth } from './auth';
import { clearReminders } from './classReminders';
import { forgetTeaBook } from './teaBook';
import { forgetTeaDay } from './teaDay';
import { forgetTimetable } from './timetable';

/** Signed out, this device keeps no timetable, no recipe book and no class reminder comes. A failed start (no connection) still has its identity, so it is not signed out. */
export function useSignedOutCleanup() {
  const { phase, identity } = useAuth(), signedOut = phase === 'signedOut' && !identity;
  useEffect(() => { if (signedOut) { void clearReminders(); void forgetTimetable(); void forgetTeaBook(); void forgetTeaDay(); } }, [signedOut]);
}
