import type { ClosenessSource, ClosenessSummary } from '../../services/fairyCloseness';

// Our Bond says what is left to the next level as things to do, never as bare points: what is
// still open today (in this order, the ones that mean most first), or about how many ordinary
// days it takes (a check-in and one mood a day). Pure, so it is tested on its own.
export const STEP_ORDER: readonly ClosenessSource[] = ['CHECK_IN', 'EVENT', 'WEEKLY_READ', 'MOMENT_LIKE', 'FAIRY_TAP'];
export type BondStep = { source: ClosenessSource; times: number };
export type NextLevelPlan =
  | { kind: 'maxed' }
  | { kind: 'today'; level: number; steps: BondStep[] }
  | { kind: 'days'; level: number; days: number };

type Progress = Pick<ClosenessSummary, 'level' | 'maxed' | 'pointsIntoLevel' | 'pointsForNextLevel' | 'today'>;

export function nextLevelPlan(summary: Progress): NextLevelPlan {
  if (summary.maxed || !summary.pointsForNextLevel) return { kind: 'maxed' };
  const level = summary.level + 1;
  const left = Math.max(0, summary.pointsForNextLevel - summary.pointsIntoLevel);
  let need = left;
  const rows = new Map(summary.today.map(row => [row.source, row]));
  const steps: BondStep[] = [];
  for (const source of STEP_ORDER) {
    const row = rows.get(source);
    if (!row || need <= 0 || row.pointsEach <= 0) continue;
    const open = Math.max(0, row.dailyCap - row.count);
    const times = Math.min(open, Math.ceil(need / row.pointsEach));
    if (!times) continue;
    steps.push({ source, times });
    need -= times * row.pointsEach;
  }
  if (need <= 0) return { kind: 'today', level, steps };
  // An ordinary day: one check-in and one mood (points as the server gives them today).
  const perDay = (rows.get('CHECK_IN')?.pointsEach ?? 0) + (rows.get('EVENT')?.pointsEach ?? 0);
  return { kind: 'days', level, days: Math.max(2, Math.ceil(left / Math.max(1, perDay))) };
}
