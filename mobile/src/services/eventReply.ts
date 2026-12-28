import { apiRequest } from './api';
import type { SafetyConcern } from './emotionalSafety';

// Her reply to an Event and the day-after question (lib/event-reply.js). A server from before these
// routes (404) or no network: no card at all, never an error over a saved Event.
export interface EventReply { eventId: string; source: 'PRESET' | 'AI' | 'SAFETY'; text: string; low: boolean; concern: SafetyConcern | null }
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
export type TeaDrink = 'flower-tea' | 'rose-tea' | 'honey-coffee';
export interface TeaSession { id: string; drink: TeaDrink; finishAfter: string }
/** null: no points for this one (she had tea a moment ago, or no connection). The tea itself is never refused. */
export async function startTea(drink: TeaDrink): Promise<TeaSession | null> {
  try { return (await apiRequest<{ session: TeaSession }>('/api/fairy/tea', 'POST', { drink })).session; }
  catch { return null; }
}
export async function finishTea(id: string): Promise<number> {
  try { return (await apiRequest<{ awarded: number }>(`/api/fairy/tea/${encodeURIComponent(id)}/finish`, 'POST', {})).awarded ?? 0; }
  catch { return 0; }
}
