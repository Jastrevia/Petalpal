import { useSyncExternalStore } from 'react';
import type { Visit } from './critterVisits';

// The dogs whose holiday piece glows after dark, told by GardenCritters and drawn by HolidayGlow.tsx:
// their light belongs above the scene's night grade, the dogs themselves below it.
export type DogLight = { visit: Visit; look: 'star' | 'bell' };
const NONE: readonly DogLight[] = [];
let lights: readonly DogLight[] = NONE;
const listeners = new Set<() => void>();

export const dogLights = {
  get: () => lights,
  set(next: readonly DogLight[]) {
    if (!next.length && !lights.length) return;
    lights = next.length ? next : NONE;
    listeners.forEach(listener => listener());
  },
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
};
export const useDogLights = () => useSyncExternalStore(dogLights.subscribe, dogLights.get, dogLights.get);
