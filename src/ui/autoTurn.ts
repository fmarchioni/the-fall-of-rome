// "Auto" button: plays the rest of the income and movement phases with reasonable,
// not optimal, choices, so the player goes straight to the talks and the battles.
// It only submits ordinary decisions to the engine; the rules are untouched.
//   First turn:  half the mobile legions become static, the money left buys auxilia.
//   Later turns: one new mobile legion where next turn's income can keep it, then a static one. The rest
//                stays in the province as savings.
//   Commander games: every province first puts aside the price of a treaty (talksReserve).
//   No transfers and no moves. Provinces already changed by the player keep those decisions.

import { COST, NO_INCOME_DECISIONS, evaluateIncome, type IncomeDecisions } from '../core/economy';
import { submitIncome, submitMovement } from '../core/engine';
import type { GameEvent } from '../core/events';
import { FIRST_YEAR, type GameState } from '../core/state';
import { tributeFor } from '../core/diplomacy';
import { fieldFoes, foeCount } from '../core/pacts';
import { EMPTY_PLAN, stopAt, type IncomePlan } from './incomePlan';
import { quickConversion } from './quickMode';

/** Most treaties cost 3 coins, some a little more: with 4 there is something to say to almost anyone. */
const RESERVE = 4;
/** Savings to keep for the talks. The invaders come after the income, so every province needs some; more where they already are. */
export function talksReserve(s: GameState, province: number): number {
  if (!s.commander) return 0; // no talks in the other modes
  return Math.max(RESERVE, fieldFoes(s, province).reduce((n, f) => n + tributeFor(f, foeCount(s.provinces[province], f)), 0));
}

export function autoIncomeDecisions(s: GameState, province: number): IncomeDecisions {
  const d: IncomeDecisions = { ...NO_INCOME_DECISIONS, transfers: [] };
  const evaluate = () => {
    const ev = evaluateIncome(s, province, d);
    if (!ev.ok) throw new Error(ev.error);
    return ev.value;
  };
  const reserve = talksReserve(s, province);
  if (s.year === FIRST_YEAR) {
    d.convert = quickConversion(s, province);
    d.auxilia = evaluate().auxiliaMax;
    while (d.auxilia > 0 && evaluate().savings < reserve) d.auxilia--;
    return d;
  }
  // Short of money: static legions cost less, better converted than disbanded.
  const lost = () => { const u = evaluate().afterUpkeep; return u.disbandedMob + u.disbandedStat; };
  const { convertMax, money } = evaluate();
  let best = 0, fewest = lost();
  for (d.convert = 1; fewest > 0 && d.convert <= convertMax; d.convert++) {
    const n = lost();
    if (n < fewest) { fewest = n; best = d.convert; }
  }
  d.convert = best;
  const { legionOffered, afterUpkeep: u } = evaluate();
  const income = money - s.provinces[province].savings;
  const nextUpkeep = u.stat * COST.staticUpkeep + (u.mob + 1) * COST.legionUpkeep;
  d.recruitLegion = legionOffered && u.money - COST.legion >= reserve && u.money - COST.legion + income >= nextUpkeep;
  // What is left may keep a static legion, that costs less (RULE R-30).
  const now = evaluate();
  const keep = now.afterLegion.stat * COST.staticUpkeep + now.afterLegion.mob * COST.legionUpkeep + COST.staticUpkeep;
  if (now.staticOffered && now.savings - COST.staticLegion >= reserve && now.savings - COST.staticLegion + income >= keep) d.recruitStatic = true;
  return d;
}

/** Plays every remaining income and movement decision of this turn, up to the first battle; `incomeOnly` stops before the moves. */
export function autoTurn(start: GameState, given: IncomePlan = EMPTY_PLAN, incomeOnly = false): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  let state = start;
  while (state.year === start.year && (state.phase === 'income' || (!incomeOnly && state.phase === 'movement'))) {
    const at = state.phase === 'income' ? stopAt(state, given, autoIncomeDecisions) : null;
    const r = at ? submitIncome(at.stop.state, at.stop.d) : submitMovement(state, []);
    if (!r.ok) throw new Error(r.error);
    state = r.state;
    events.push(...(at?.events ?? []), ...r.events);
  }
  return { state, events };
}
