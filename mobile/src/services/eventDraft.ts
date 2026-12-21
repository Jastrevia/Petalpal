import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PrimaryMood } from './events';

/**
 * An unfinished Event: what the owner had done before leaving the Event / planting flow on purpose
 * (closing Events, Cancel while planting). A draft is never a planted flower: a flower is planted
 * only when Plant succeeds and the server keeps its spot (lib/flower-placement.js).
 *
 * - editing: Event text and mood, not saved yet.
 * - review:  Event saved with Save & Analyze; its flower exists but has no spot.
 * - placing: the owner was choosing the flower's spot.
 *
 * Kept in memory for the signed-in owner only and dropped on any account change
 * (plantingPersistence.scopeFlowerPlacements). Unsaved Event text never touches device storage.
 * After a restart, a saved Event whose flower has no spot is found again from the server.
 *
 * The owner is asked about an unfinished Event once. Once they answer (Continue or Discard), the
 * Events still unfinished at that moment are never asked about again, also after a restart (their
 * flower ids, and nothing else, are kept on the device); such a flower can still be planted from the
 * Garden calendar. Text they chose to continue is put back silently the next time instead of asking.
 */
export type EventDraftStep = 'editing' | 'review' | 'placing';
export interface EventDraft {
  step: EventDraftStep;
  content: string;
  mood: PrimaryMood | null;
  eventId?: string;
  flowerId?: string;
}
export interface DraftSpot { worldX: number; worldY: number }

let owner: string | null = null;
let draft: EventDraft | null = null;
// The valid preview spot chosen for a flower before Plant, by flower id.
const previews = new Map<string, DraftSpot>();
// Flowers of unfinished Events the owner has already been asked about (Continue or Discard).
const answered = new Set<string>();
// The owner chose Continue for unsaved text: it is put back without asking until it is saved or emptied.
let editingAnswered = false;
const ANSWERED_KEY = 'petalpal.eventDraftAnswered.v1:';
const MAX_ANSWERED = 200;

export function scopeEventDraft(next: string | null) {
  if (next === owner) return;
  owner = next; draft = null; previews.clear(); answered.clear(); editingAnswered = false;
}
const mine = (ownerId: string | null | undefined) => Boolean(ownerId) && ownerId === owner;

export function loadEventDraft(ownerId: string | null | undefined): EventDraft | null {
  return mine(ownerId) && draft ? { ...draft } : null;
}
export function saveEventDraft(ownerId: string | null | undefined, next: EventDraft) {
  if (!ownerId) return;
  if (ownerId !== owner) scopeEventDraft(ownerId);
  if (next.step !== 'editing') editingAnswered = false; // The text was saved: later text is a new draft.
  draft = { ...next };
}
export function clearEventDraft(ownerId: string | null | undefined) {
  if (!mine(ownerId)) return;
  if (draft?.flowerId) previews.delete(draft.flowerId);
  if (!draft || draft.step === 'editing') editingAnswered = false;
  draft = null;
}

/** Reads the flowers already asked about from the device (best effort; nothing is lost if it fails). */
export async function loadAnsweredDrafts(ownerId: string | null | undefined): Promise<void> {
  if (!ownerId) return;
  if (ownerId !== owner) scopeEventDraft(ownerId);
  try {
    const raw = typeof AsyncStorage?.getItem === 'function' ? await AsyncStorage.getItem(ANSWERED_KEY + ownerId) : null;
    const ids: unknown = raw ? JSON.parse(raw) : [];
    if (owner === ownerId && Array.isArray(ids)) for (const id of ids) if (typeof id === 'string') answered.add(id);
  } catch { /* Unreadable: the owner may be asked once more, never less. */ }
}
/**
 * The owner answered the question (Continue or Discard): neither this draft nor any Event flower still
 * unplanted now is asked about again. `unplantedFlowerIds` are those flowers' ids.
 */
export function markDraftsAnswered(ownerId: string | null | undefined, current: EventDraft | null, unplantedFlowerIds: readonly string[]) {
  if (!ownerId) return;
  if (ownerId !== owner) scopeEventDraft(ownerId);
  if (current?.step === 'editing') editingAnswered = true;
  for (const id of [current?.flowerId, ...unplantedFlowerIds]) if (id) answered.add(id);
  const ids = [...answered].slice(-MAX_ANSWERED);
  if (typeof AsyncStorage?.setItem === 'function') void AsyncStorage.setItem(ANSWERED_KEY + ownerId, JSON.stringify(ids)).catch(() => undefined);
}
/** Whether this draft was already asked about. */
export function draftAnswered(ownerId: string | null | undefined, candidate: EventDraft): boolean {
  if (!mine(ownerId)) return false;
  return candidate.flowerId ? answered.has(candidate.flowerId) : candidate.step === 'editing' && editingAnswered;
}

export function rememberPlantingPreview(ownerId: string | null | undefined, flowerId: string, spot: DraftSpot | null) {
  if (!ownerId) return;
  if (ownerId !== owner) scopeEventDraft(ownerId);
  if (spot && Number.isFinite(spot.worldX) && Number.isFinite(spot.worldY)) previews.set(flowerId, { worldX: spot.worldX, worldY: spot.worldY });
  else previews.delete(flowerId);
}
export function plantingPreview(ownerId: string | null | undefined, flowerId: string): DraftSpot | null {
  const spot = mine(ownerId) ? previews.get(flowerId) : undefined;
  return spot ? { ...spot } : null;
}
/** The flower was planted (or deleted): nothing about it is a draft any more. */
export function settleDraftFlower(ownerId: string | null | undefined, flowerId: string) {
  if (!mine(ownerId)) return;
  previews.delete(flowerId);
  if (draft?.flowerId === flowerId) draft = null;
}

/** The latest saved Event whose flower has no spot yet: an unfinished Event found on the server. */
export function unfinishedEventFlower<T extends { id: string; sourceEventId?: string; createdAt: string; worldX?: number | null }>(flowers: readonly T[]): T | null {
  return unplantedEventFlowers(flowers).filter(flower => !answered.has(flower.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}
/** Every saved Event flower that has no spot yet. */
export function unplantedEventFlowers<T extends { id: string; sourceEventId?: string; worldX?: number | null }>(flowers: readonly T[]): T[] {
  return flowers.filter(flower => flower.sourceEventId && (flower.worldX === null || flower.worldX === undefined));
}
