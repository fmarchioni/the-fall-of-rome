// The income phase planned as a whole on the map: every province can be changed in any
// order, then the engine receives the decisions province by province, as in the original.
// Each change replays the phase from its start (playIncome), so what is shown is exactly
// what will be submitted. A decision never touches the money of a later province: money
// sent arrives at the end of the phase.

import { NO_INCOME_DECISIONS, evaluateIncome, type IncomeDecisions, type IncomeEvaluation } from '../core/economy';
import { submitDenounce, submitIncome } from '../core/engine';
import type { GameEvent } from '../core/events';
import { FIRST_YEAR, type GameState } from '../core/state';
import type { FoeId } from '../data/foes';

export interface IncomePlan {
  /** Provinces changed by the player; the others follow startingDecisions. */
  orders: Record<number, IncomeDecisions>;
  /** Commander mode: pacts torn up. */
  broken: { province: number; foe: FoeId }[];
}
export const EMPTY_PLAN: IncomePlan = { orders: {}, broken: [] };

/** A province as the engine meets it, with the decisions planned there and their effects. */
export interface Stop {
  state: GameState;
  d: IncomeDecisions;
  ev: IncomeEvaluation;
}

function evaluate(s: GameState, L: number, d: IncomeDecisions): IncomeEvaluation {
  const r = evaluateIncome(s, L, d);
  if (!r.ok) throw new Error(r.error);
  return r.value;
}

/** First turn: every legion is shown as static, and the player makes some mobile. Later: nothing changes by itself. */
export function startingDecisions(s: GameState, L: number): IncomeDecisions {
  const convert = s.year === FIRST_YEAR ? evaluate(s, L, NO_INCOME_DECISIONS).convertMax : 0;
  return { ...NO_INCOME_DECISIONS, convert, transfers: [] };
}

/** The decisions cut down to what the rules and the money allow, in the order of the original. */
export function fit(s: GameState, L: number, wanted: IncomeDecisions): IncomeDecisions {
  const d: IncomeDecisions = { ...NO_INCOME_DECISIONS, transfers: [] };
  d.convert = Math.min(wanted.convert, evaluate(s, L, d).convertMax);
  d.recruitLegion = wanted.recruitLegion && evaluate(s, L, d).legionOffered;
  if (wanted.recruitStatic && evaluate(s, L, d).staticOffered) d.recruitStatic = true;
  d.cavalry = Math.min(wanted.cavalry, evaluate(s, L, d).cavalryMax);
  d.auxilia = Math.min(wanted.auxilia, evaluate(s, L, d).auxiliaMax);
  for (const t of wanted.transfers) {
    const amount = Math.min(t.amount, evaluate(s, L, d).savings);
    const transfers = [...d.transfers, { to: t.to, amount }];
    if (evaluateIncome(s, L, { ...d, transfers }).ok) d.transfers = transfers;
  }
  return d;
}

const disbanded = (ev: IncomeEvaluation) => ev.afterUpkeep.disbandedMob + ev.afterUpkeep.disbandedStat;

/**
 * The decisions after a change made by the player, or null when it is not possible: more
 * than the money left, or a legion that would be disbanded at once. Troops that need the
 * mobile legions just made static are given up.
 */
export function changed({ state, d, ev }: Stop, part: Partial<IncomeDecisions>): IncomeDecisions | null {
  const L = state.province;
  const next = { ...d, ...part };
  if (next.convert < 0 || next.cavalry < 0 || next.auxilia < 0) return null;
  const saves = next.convert > d.convert || (d.recruitLegion && !next.recruitLegion) || (d.recruitStatic && !next.recruitStatic);
  const r = evaluateIncome(state, L, saves ? fit(state, L, next) : next);
  if (!r.ok || disbanded(r.value) > disbanded(ev)) return null;
  const fitted = fit(state, L, next);
  return fitted.convert === next.convert ? fitted : null;
}

/** The decision of the province the engine is waiting on, after tearing up the pacts chosen there. */
export function stopAt(s: GameState, plan: IncomePlan, fallback = startingDecisions): { stop: Stop; events: GameEvent[] } {
  const events: GameEvent[] = [];
  let state = s;
  const L = s.province;
  for (const b of plan.broken) {
    if (b.province !== L) continue;
    const r = submitDenounce(state, b.foe);
    if (!r.ok) continue;
    state = r.state;
    events.push(...r.events);
  }
  const d = plan.orders[L] ? fit(state, L, plan.orders[L]) : fallback(state, L);
  return { stop: { state, d, ev: evaluate(state, L, d) }, events };
}

/**
 * The senator's proposal in the first turn: half of the legions proposed as static (rounded
 * down) become mobile, fewer where the money is not enough. Provinces already changed by the
 * player stay as they are.
 */
export function halfMobile(s: GameState, plan: IncomePlan): { plan: IncomePlan; legions: number; provinces: number } {
  const orders = { ...plan.orders };
  let legions = 0;
  let provinces = 0;
  for (const [id, at] of playIncome(s, plan).stops) {
    if (plan.orders[id]) continue;
    for (let convert = Math.ceil(at.d.convert / 2); convert < at.d.convert; convert++) {
      const next = changed(at, { convert });
      if (!next) continue;
      orders[id] = next;
      legions += at.d.convert - convert;
      provinces++;
      break;
    }
  }
  return { plan: { ...plan, orders }, legions, provinces };
}

/** Plays the rest of the income phase with the plan. */
export function playIncome(start: GameState, plan: IncomePlan): { stops: Map<number, Stop>; state: GameState; events: GameEvent[] } {
  const stops = new Map<number, Stop>();
  const events: GameEvent[] = [];
  let state = start;
  while (state.phase === 'income' && state.year === start.year) {
    const at = stopAt(state, plan);
    stops.set(state.province, at.stop);
    const r = submitIncome(at.stop.state, at.stop.d);
    if (!r.ok) throw new Error(r.error);
    state = r.state;
    events.push(...at.events, ...r.events);
  }
  return { stops, state, events };
}
