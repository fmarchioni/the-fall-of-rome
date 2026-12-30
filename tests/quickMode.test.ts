// Quick mode testing aid (src/ui/quickMode.ts).
import { describe, expect, it } from 'vitest';
import { foesPresent } from '../src/core/combat';
import { newGame, pendingDecision, submitCombatTarget } from '../src/core/engine';
import { createInitialState } from '../src/core/state';
import { evaluateIncome } from '../src/core/economy';
import { isQuickMode, quickConversion, quickIncomeDecisions, quickStep } from '../src/ui/quickMode';
import { P, stateWith, tribes } from './helpers';

describe('quick mode', () => {
  it('is enabled only by ?quickmode=true', () => {
    expect(isQuickMode('?quickmode=true')).toBe(true);
    expect(isQuickMode('?quickmode=false')).toBe(false);
    expect(isQuickMode('')).toBe(false);
  });

  it('converts half the mobile legions, rounded up', () => {
    const s = createInitialState(1);
    expect(quickConversion(s, P.ITALIA)).toBe(4); // 8 mobiles, money 25
    expect(quickConversion(s, P.BRITANNIA)).toBe(2); // 3 mobiles -> ceil(1.5)
    expect(quickConversion(s, P.ILLYRIA)).toBe(3); // 5 mobiles -> ceil(2.5)
  });

  it('is capped by money (2 per legion) and does nothing when no conversion is affordable', () => {
    // Italia income 25 - 90/5 = 7 -> at most 3 legions.
    expect(quickConversion(stateWith({ [P.ITALIA]: { tribes: tribes({ VANDALI: 90 }) } }), P.ITALIA)).toBe(3);
    // Income 25 - 120/5 = 1 -> nothing affordable.
    expect(quickConversion(stateWith({ [P.ITALIA]: { tribes: tribes({ VANDALI: 120 }) } }), P.ITALIA)).toBe(0);
  });

  it('spends the money left after conversion on extra troops', () => {
    // Italia turn 1: 25 money, convert 4 -> 21 - 4 statics - 4x3 mobiles = 5 left.
    // Best use of 5: a new legion (0 left) beats cavalry 1 (1 left) or auxilia 1 (2 left).
    const d = quickIncomeDecisions(createInitialState(1), P.ITALIA);
    expect(d).toMatchObject({ convert: 4, recruitLegion: true, cavalry: 0, auxilia: 0 });
    const ev = evaluateIncome(createInitialState(1), P.ITALIA, d);
    expect(ev.ok && ev.value.savings).toBe(0);
  });

  it('uses cavalry and auxilia when they spend more than a legion', () => {
    // Italia with 9 of savings has 14 left after conversion and upkeep: more than one legion's worth.
    const s = stateWith({ [P.ITALIA]: { savings: 9 } });
    const d = quickIncomeDecisions(s, P.ITALIA);
    const ev = evaluateIncome(s, P.ITALIA, d);
    expect(ev.ok).toBe(true);
    if (!ev.ok) return;
    // Nothing affordable is left on the table: any further unit would be refused.
    expect(ev.value.savings).toBeLessThan(3);
    expect(d.cavalry + d.auxilia).toBeGreaterThan(0);
  });

  it('plays income and movement by itself and stops at combat choices', () => {
    let s = newGame(3).state;
    let steps = 0;
    while (pendingDecision(s)) {
      const r = quickStep(s) ?? submitCombatTarget(s, foesPresent(s.provinces[s.province])[0]);
      if (!r.ok) throw new Error(r.error);
      if (s.phase === 'combat') expect(quickStep(s)).toBeNull();
      s = r.state;
      if (++steps > 2000) throw new Error('does not terminate');
    }
    expect(s.phase).toBe('over');
  });
});
