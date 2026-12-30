// Commander mode, rule R-32: enemies on their way into a province still free of them can be met
// in the open. Mobile troops only; the fort keeps at least one legion, so the province cannot be
// lost there. Enemies not beaten walk in, and from then on the province can only be defended. If they
// won, they may go on against the fort at once: the chance is the share of them still standing.

import type { ForcesSnapshot } from './events';
import { evenFor } from './diplomacy';
import { fieldFoes, fieldForces, foeCount } from './pacts';
import { isRoman, type GameState, type Movers } from './state';

/** Roman provinces without a people at war inside, before anybody moves. */
export const freeProvinces = (s: GameState): number[] => s.provinces.flatMap((p, i) => (isRoman(p) && !fieldFoes(s, i).length ? [i] : []));

/** The most a province can send out: one legion, mobile or static, stays in the fort. */
export function maxSally(s: GameState, province: number): Movers {
  const { mob, stat, cav, aux } = s.provinces[province];
  return { mob: stat ? mob : Math.max(0, mob - 1), cav, aux };
}

export function canIntercept(s: GameState, province: number): boolean {
  const most = maxSally(s, province);
  return !!s.commander && s.phase === 'combat' && !!s.open?.includes(province) && isRoman(s.provinces[province])
    && fieldFoes(s, province).length > 0 && most.mob + most.cav + most.aux > 0;
}

/** Null when these troops can go out, or the reason why not. */
export function sallyError(s: GameState, province: number, sent: Movers): string | null {
  if (!canIntercept(s, province)) return 'The province can only be defended.';
  const most = maxSally(s, province), kinds = ['mob', 'cav', 'aux'] as const;
  if (kinds.some((k) => !Number.isInteger(sent[k]) || sent[k] < 0 || sent[k] > most[k]) || kinds.every((k) => !sent[k])) return 'Not enough troops for that.';
  return null;
}

/** Who meets in the open: the troops sent out and the peoples at war. */
export const sallyForces = (s: GameState, province: number, { mob, cav, aux }: Movers): ForcesSnapshot => ({ ...fieldForces(s, province), mob, cav, aux, stat: 0 });

/** Share of the enemies still standing after a battle, from 0 to 1, each people by its worth. */
export function standing(s: GameState, province: number, before: ForcesSnapshot, after: ForcesSnapshot): number {
  const worth = (f: ForcesSnapshot) => fieldFoes(s, province).reduce((n, foe) => n + foeCount(f, foe) / evenFor(foe), 0);
  return worth(before) ? worth(after) / worth(before) : 0;
}
