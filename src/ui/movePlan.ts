// The movement phase planned as a whole, as on a board: soldiers are moved from any
// province in any order, then the engine receives the orders province by province.
// Same result as deciding one province at a time: forces in transit arrive only at the
// end of the phase, so no order can depend on another.

import { submitMovement } from '../core/engine';
import type { GameEvent } from '../core/events';
import type { MoveOrder } from '../core/movement';
import type { GameState, Movers } from '../core/state';
import { isNeighbour } from '../data/provinces';

export type Kind = keyof Movers;
export const KINDS: readonly Kind[] = ['mob', 'cav', 'aux'];

export interface PlannedMove {
  from: number;
  to: number;
  kind: Kind;
  n: number;
}

/** Units of a kind that can still be moved. Provinces the engine has already passed have none. */
export function available(s: GameState, plan: readonly PlannedMove[], from: number, kind: Kind): number {
  if (s.phase !== 'movement' || from < s.province) return 0;
  return s.provinces[from][kind] - plan.reduce((a, m) => a + (m.from === from && m.kind === kind ? m.n : 0), 0);
}

export function planned(plan: readonly PlannedMove[], from: number, to: number, kind: Kind): number {
  return plan.find((m) => m.from === from && m.to === to && m.kind === kind)?.n ?? 0;
}

/** The plan with exactly `n` units on a route (0 removes it), kept within neighbours and available units. */
export function setMove(s: GameState, plan: readonly PlannedMove[], move: PlannedMove): PlannedMove[] {
  const { from, to, kind } = move;
  const rest = plan.filter((m) => !(m.from === from && m.to === to && m.kind === kind));
  const n = isNeighbour(from, to) ? Math.min(Math.floor(move.n), available(s, rest, from, kind)) : 0;
  return n > 0 ? [...rest, { from, to, kind, n }] : rest;
}

/** Provinces left without legions by the plan: they stop being Roman. */
export function abandoned(s: GameState, plan: readonly PlannedMove[]): number[] {
  return [...new Set(plan.map((m) => m.from))].filter((id) => {
    const p = s.provinces[id];
    return p.mob > 0 && p.stat === 0 && available(s, plan, id, 'mob') === 0;
  });
}

export function ordersFrom(plan: readonly PlannedMove[], from: number): MoveOrder[] {
  const orders = new Map<number, MoveOrder>();
  for (const m of plan) {
    if (m.from !== from) continue;
    const o = orders.get(m.to) ?? { to: m.to, mob: 0, cav: 0, aux: 0 };
    o[m.kind] += m.n;
    orders.set(m.to, o);
  }
  return [...orders.values()];
}

/** Plays the rest of the movement phase with the plan. */
export function submitPlan(start: GameState, plan: readonly PlannedMove[]): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  let state = start;
  while (state.phase === 'movement' && state.year === start.year) {
    const r = submitMovement(state, ordersFrom(plan, state.province));
    if (!r.ok) throw new Error(r.error);
    state = r.state;
    events.push(...r.events);
  }
  return { state, events };
}
