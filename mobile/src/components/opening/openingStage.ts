import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

// The opening of the phone app (StorybookOpening): a closed storybook covers the screen while the Garden loads
// underneath, then opens into it. Kept outside React so that whatever is underneath can say it is ready.
//   closed  -> the book waits
//   opening -> the Garden is drawn: the cover turns and its page grows into the Garden
//   leaving -> something else needs the visitor (an account page, a notice, a slow start): the book fades away
//   gone    -> nothing is covered; the web has its own first screen and starts here
export type OpeningStage = 'closed' | 'opening' | 'leaving' | 'gone';

let stage: OpeningStage = Platform.OS === 'web' ? 'gone' : 'closed';
const listeners = new Set<() => void>();
function to(next: OpeningStage) { stage = next; listeners.forEach(listener => listener()); }

export const openBook = () => { if (stage === 'closed') to('opening'); };
export const leaveBook = () => { if (stage === 'closed') to('leaving'); };
export const bookGone = () => { if (stage !== 'gone') to('gone'); };
export const openingStage = () => stage;
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useOpeningStage = () => useSyncExternalStore(subscribe, openingStage, openingStage);
