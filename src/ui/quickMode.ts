// Quick mode (?quickmode=true): a testing aid that plays the income and movement
// decisions automatically so the game reaches the battles at once. It only
// submits ordinary decisions to the engine; the rules are untouched.
//   Income: convert half the mobile legions (rounded up) to statics, as far as
//           money allows; then spend what is left on extra troops (new legion,
//           cavalry, auxilia), choosing the mix that leaves the least money
//           unspent and, on a tie, the strongest attack. No transfers.
//   Movement: no moves. Combat: manual.

import { NO_INCOME_DECISIONS, evaluateIncome, type IncomeDecisions } from '../core/economy';
import { submitIncome, submitMovement, type StepResult } from '../core/engine';
import type { GameState } from '../core/state';

export function isQuickMode(search: string = location.search): boolean {
  return new URLSearchParams(search).get('quickmode') === 'true';
}

/** Legions quick mode converts: ceil(mob / 2), capped by what the money allows. */
export function quickConversion(s: GameState, province: number): number {
  const base = evaluateIncome(s, province, NO_INCOME_DECISIONS);
  if (!base.ok) return 0;
  return Math.min(Math.ceil(s.provinces[province].mob / 2), base.value.convertMax);
}

/** Full income decisions: conversion, then all remaining money on extra troops. */
export function quickIncomeDecisions(s: GameState, province: number): IncomeDecisions {
  const convert = quickConversion(s, province);
  let best: { d: IncomeDecisions; savings: number; attack: number } | undefined;
  for (const recruitLegion of [false, true]) {
    const withLegion = evaluateIncome(s, province, { ...NO_INCOME_DECISIONS, convert, recruitLegion });
    if (!withLegion.ok) continue;
    // Cavalry first (attack 10 for 4), then auxilia (attack 5 for 3) with what is left.
    for (let cavalry = withLegion.value.cavalryMax; cavalry >= 0; cavalry--) {
      const withCav = evaluateIncome(s, province, { ...NO_INCOME_DECISIONS, convert, recruitLegion, cavalry });
      if (!withCav.ok) continue;
      const d: IncomeDecisions = { ...NO_INCOME_DECISIONS, transfers: [], convert, recruitLegion, cavalry, auxilia: withCav.value.auxiliaMax };
      const ev = evaluateIncome(s, province, d);
      if (!ev.ok) continue;
      const attack = (recruitLegion ? 1 : 0) + cavalry * 2 + d.auxilia;
      if (!best || ev.value.savings < best.savings || (ev.value.savings === best.savings && attack > best.attack)) {
        best = { d, savings: ev.value.savings, attack };
      }
    }
  }
  return best?.d ?? { ...NO_INCOME_DECISIONS, transfers: [], convert };
}

/** The automatic decision for the current step, or null when the player must decide. */
export function quickStep(s: GameState): StepResult | null {
  if (s.phase === 'income') return submitIncome(s, quickIncomeDecisions(s, s.province));
  if (s.phase === 'movement') return submitMovement(s, []);
  return null;
}
