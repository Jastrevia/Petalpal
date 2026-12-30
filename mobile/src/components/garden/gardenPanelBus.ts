// Opens one of the Garden's panels (the HUD's features, e.g. 'events') from the Garden itself:
// tapping a lawn that has flowers opens Events.
const openers = new Set<(feature: string) => void>();
export function openGardenPanel(feature: string) { openers.forEach(open => open(feature)); }
// Tea made at the Garden's own tea table is over: she stays in her chair a while, or gets up for a stroll.
const teaOver = new Set<() => void>();
export function gardenTeaOver() { teaOver.forEach(over => over()); }
export function onGardenTeaOver(over: () => void) { teaOver.add(over); return () => { teaOver.delete(over); }; }
export function onOpenGardenPanel(open: (feature: string) => void) { openers.add(open); return () => { openers.delete(open); }; }
