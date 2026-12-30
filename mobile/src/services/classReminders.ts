import type { AppLocale } from './locale';
import type { Timetable } from './timetableTimes';

// Class reminders are made by the phone itself (classReminders.native.ts). A browser has none.
export type ReminderState = 'unavailable' | 'off' | 'on' | 'blocked';
export interface ReminderVoice { locale: AppLocale; fairy: string }
export const reminderState = async (_owner: string): Promise<ReminderState> => 'unavailable';
export const turnRemindersOn = async (_owner: string, _voice: ReminderVoice): Promise<ReminderState> => 'unavailable';
export const turnRemindersOff = async (_owner: string): Promise<void> => {};
export const layOutReminders = async (_owner: string, _timetable: Timetable, _voice: ReminderVoice): Promise<void> => {};
export const clearReminders = async (): Promise<void> => {};
