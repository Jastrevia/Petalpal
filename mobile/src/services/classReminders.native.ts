import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { ReminderState, ReminderVoice } from './classReminders';
import { REMINDER_WORDS, reminderWords } from './classReminderWords';
import { reminderTimes, type Timetable } from './timetableTimes';

// "Class is over": notifications the phone lays out for itself from the timetable (timetableTimes.ts). Nothing is
// sent from a server, there is no push token, and the app asks for permission only when its owner turns this on.
// - Only the next two weeks are laid out, and again each time the Garden opens. Whoever stops coming stops being
//   reminded; that is meant.
// - This file also reaches 1.0.2 over the air, whose build has no notifications in it, and loading expo-notifications
//   there would throw: it is loaded only when the build has it.
export type { ReminderState, ReminderVoice };
type Notifications = typeof import('expo-notifications');
const CHANNEL = 'class-breaks';
const keyOf = (owner: string) => `petalpal.class-reminders.v1:${owner}`;

let loaded: Notifications | null | undefined;
function notifications(): Notifications | null {
  if (loaded === undefined) {
    try { loaded = requireOptionalNativeModule('ExpoNotificationScheduler') ? require('expo-notifications') as Notifications : null; }
    catch { loaded = null; }
  }
  return loaded;
}

const allowed = (api: Notifications, status: Awaited<ReturnType<Notifications['getPermissionsAsync']>>) =>
  status.granted || status.ios?.status === api.IosAuthorizationStatus.PROVISIONAL;
const wanted = (owner: string) => AsyncStorage.getItem(keyOf(owner)).then(value => value === 'on', () => false);

export async function reminderState(owner: string): Promise<ReminderState> {
  const api = notifications();
  if (!api) return 'unavailable';
  const [on, status] = await Promise.all([wanted(owner), api.getPermissionsAsync()]);
  if (allowed(api, status)) return on ? 'on' : 'off';
  return status.canAskAgain && !on ? 'off' : 'blocked';
}

export async function turnRemindersOn(owner: string, voice: ReminderVoice): Promise<ReminderState> {
  const api = notifications();
  if (!api) return 'unavailable';
  // Android 13 asks only once a channel exists. No sound: a class may run late.
  if (Platform.OS === 'android') await api.setNotificationChannelAsync(CHANNEL, { name: REMINDER_WORDS[voice.locale].channel,
    importance: api.AndroidImportance.DEFAULT, sound: null, vibrationPattern: [0, 160] });
  let status = await api.getPermissionsAsync();
  if (!allowed(api, status) && status.canAskAgain) status = await api.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: false } });
  if (!allowed(api, status)) return 'blocked';
  await AsyncStorage.setItem(keyOf(owner), 'on');
  return 'on';
}
export async function turnRemindersOff(owner: string) {
  await AsyncStorage.removeItem(keyOf(owner));
  await clearReminders();
}

// One at a time: two layings-out at once could leave every reminder twice.
let work: Promise<void> = Promise.resolve();
let laidOut = '';
const next = (step: () => Promise<void>) => (work = work.then(step).catch(() => { laidOut = ''; }));

/** Lays out the coming reminders in place of the ones there; nothing to do when they are the same. */
export const layOutReminders = (owner: string, timetable: Timetable, voice: ReminderVoice) => next(async () => {
  const api = notifications();
  if (!api) return;
  const times = await reminderState(owner) === 'on' ? reminderTimes(timetable, new Date()) : [];
  const plan = JSON.stringify([owner, voice, times.map(Number)]);
  if (plan === laidOut) return;
  laidOut = '';
  await api.cancelAllScheduledNotificationsAsync();
  for (const [index, at] of times.entries()) {
    await api.scheduleNotificationAsync({ identifier: `class-${at.getTime()}`, content: { ...reminderWords(at, index, voice.locale, voice.fairy), sound: false },
      trigger: { type: api.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL } });
  }
  laidOut = plan;
});

/** Signed out or turned off: nothing more comes. */
export const clearReminders = () => next(async () => {
  laidOut = '';
  await notifications()?.cancelAllScheduledNotificationsAsync();
});
