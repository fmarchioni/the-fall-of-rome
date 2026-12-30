// Enemy intelligence. As in the original, the player learns enemy numbers only
// from combat ("NUMBERS REPORTED"): the map and info panel show the figures of
// the last battle fought in each province, which may be out of date. Presence
// itself stays visible. UI-only: the engine always works on the true state.

import type { BattleReport } from '../core/events';

export interface EnemyReport {
  year: number;
  tribes: number[];
  armenii: number;
  persii: number;
}

/** Last report per province id. */
export type Intel = Record<number, EnemyReport>;

export function reportFrom(b: BattleReport): EnemyReport {
  return { year: b.year, tribes: [...b.after.tribes], armenii: b.after.armenii, persii: b.after.persii };
}
