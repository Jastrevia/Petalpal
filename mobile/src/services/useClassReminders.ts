import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { reminderState, turnRemindersOff, turnRemindersOn, type ReminderState, type ReminderVoice } from './classReminders';

/** Whether class reminders come on this device, and a way to turn them on or off. Null until known. */
export function useClassReminders(owner: string | undefined) {
  const [state, setState] = useState<ReminderState | null>(null);
  useEffect(() => {
    if (!owner) return;
    let live = true;
    const look = () => { void reminderState(owner).then(found => { if (live) setState(found); }, () => { if (live) setState('unavailable'); }); };
    look();
    // Back from the phone's settings, where notifications may have been allowed or not.
    const watching = AppState.addEventListener('change', now => { if (now === 'active') look(); });
    return () => { live = false; watching.remove(); };
  }, [owner]);
  const turn = useCallback(async (on: boolean, voice: ReminderVoice) => {
    if (!owner) return;
    if (on) setState(await turnRemindersOn(owner, voice).catch(() => 'off' as const));
    else { setState('off'); await turnRemindersOff(owner).catch(() => undefined); }
  }, [owner]);
  return { state, turn };
}
