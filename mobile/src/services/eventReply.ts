import { ApiError, apiRequest } from './api';
import type { SafetyConcern } from './emotionalSafety';

// Her reply to an Event and the day-after question (lib/event-reply.js). A server from before these
// routes (404) or no network: no card at all, never an error over a saved Event.
/** `joy`: big good news (lib/event-feelings.js); an older server does not say. */
export interface EventReply { eventId: string; source: 'PRESET' | 'AI' | 'SAFETY'; text: string; low: boolean; joy?: boolean; concern: SafetyConcern | null }
export interface FollowUp { eventId: string; question: string }
export type FollowUpAnswer = 'BETTER' | 'SAME' | 'HARD' | 'LATER';

export async function requestEventReply(eventId: string): Promise<EventReply | null> {
  try { return await apiRequest<EventReply>(`/events/${encodeURIComponent(eventId)}/reply`, 'POST', {}); }
  catch { return null; }
}
export async function loadFollowUp(): Promise<FollowUp | null> {
  try { return (await apiRequest<{ followUp: FollowUp | null }>('/api/fairy/follow-up')).followUp; }
  catch { return null; }
}
export const answerFollowUp = (eventId: string, answer: FollowUpAnswer) =>
  apiRequest<{ answer: FollowUpAnswer; text: string | null }>(`/api/fairy/follow-up/${encodeURIComponent(eventId)}`, 'POST', { answer });

// Making tea with her (lib/fairy-tea.js): the server counts the teas and gives the Fairy Bond points.
export type TeaDrink = 'flower-tea' | 'black-tea' | 'milk-tea' | 'matcha' | 'coffee' | 'latte' | 'milk' | 'lemonade' | 'juice' | 'dark-brew';
export interface TeaSession { id: string; drink: TeaDrink; finishAfter: string }
/** Today's teas so far, when the next day's begin, or null (no connection). */
export async function teaToday(): Promise<{ count: number; limit: number; nextAt: string | null } | null> {
  try { const { todayCount, dailyLimit, nextAvailableAt } = await apiRequest<{ todayCount: number; dailyLimit: number; nextAvailableAt: string | null }>('/api/fairy/tea'); return { count: todayCount, limit: dailyLimit, nextAt: nextAvailableAt }; }
  catch { return null; }
}
/** 'full': today's three were used up meanwhile (another device); null: no connection. The pot already steeping is still theirs to drink, without points. */
export async function startTea(drink: TeaDrink): Promise<TeaSession | 'full' | null> {
  const ask = async (name: TeaDrink) => (await apiRequest<{ session: TeaSession }>('/api/fairy/tea', 'POST', { drink: name })).session;
  // A server from before the tea table only knows its flower tea. A dark brew never passes for one: without points, then.
  try { return await ask(drink).catch(error => { if (error instanceof ApiError && error.status === 400 && drink !== 'flower-tea' && drink !== 'dark-brew') return ask('flower-tea'); throw error; }); }
  catch (error) { return error instanceof ApiError && error.code === 'TEA_DAILY_LIMIT' ? 'full' : null; }
}
/** The points (one less for a dark brew), and how many of today's teas have counted (an older server does not say). */
export async function finishTea(id: string): Promise<{ awarded: number; today?: { count: number; limit: number } }> {
  try { const done = await apiRequest<{ awarded: number; today?: { count: number; limit: number } }>(`/api/fairy/tea/${encodeURIComponent(id)}/finish`, 'POST', {}); return { awarded: done.awarded ?? 0, today: done.today }; }
  catch { return { awarded: 0 }; }
}
