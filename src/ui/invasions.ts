// The enemies' movements of a turn, kept aside so that the map can show them one battle at a
// time. Presentation only: the engine has already moved them all.

import type { GameEvent } from '../core/events';
import { foeCount, setFoeCount } from '../core/pacts';
import { cloneState, type GameState } from '../core/state';
import { TRIBES, type FoeId } from '../data/foes';
import type { March } from './mapSoldiers';

export interface Invasion extends March {
  foe: FoeId;
  n: number;
}

export function invasions(events: readonly GameEvent[]): Invasion[] {
  return events.flatMap((e): Invasion[] => {
    if (e.type === 'tribeMigration') return [{ from: e.from, to: e.to, people: TRIBES[e.tribe].toLowerCase(), foe: { kind: 'tribe', tribe: e.tribe }, n: e.count }];
    if (e.type === 'armyMigration') return [{ from: e.from, to: e.to, people: e.empire, foe: { kind: 'empire', empire: e.empire }, n: e.count ?? 1 }];
    return [];
  });
}

/** The state with these movements undone, the last one first. Who has died meanwhile is not looked for. */
export function onTheWay(s: GameState, moves: readonly Invasion[]): GameState {
  if (!moves.length) return s;
  const before = cloneState(s);
  for (const { from, to, foe, n } of [...moves].reverse()) {
    setFoeCount(before.provinces[to], foe, Math.max(0, foeCount(before.provinces[to], foe) - n));
    setFoeCount(before.provinces[from], foe, foeCount(before.provinces[from], foe) + n);
  }
  return before;
}
