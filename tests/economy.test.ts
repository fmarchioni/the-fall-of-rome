// docs/test-cases.md §B
import { describe, expect, it } from 'vitest';
import {
  COST,
  NO_INCOME_DECISIONS,
  evaluateIncome,
  growTribes,
  romanIncome,
  runArmyEconomy,
  type IncomeDecisions,
} from '../src/core/economy';
import type { GameEvent } from '../src/core/events';
import { PROVINCES } from '../src/data/provinces';
import { queueRng } from '../src/core/random';
import { createInitialState } from '../src/core/state';
import { EMPTY, P, stateWith, tribes } from './helpers';

const decide = (d: Partial<IncomeDecisions>): IncomeDecisions => ({ ...NO_INCOME_DECISIONS, ...d });

describe('Income phase', () => {
  it('TC-B1 Italia turn 1, no action: 25 income, 24 upkeep, savings 1', () => {
    const r = evaluateIncome(createInitialState(1), P.ITALIA, NO_INCOME_DECISIONS);
    expect(r.ok && r.value.money).toBe(25);
    if (!r.ok) return;
    expect(r.value.afterUpkeep).toMatchObject({ money: 1, mob: 8, disbandedMob: 0 });
    expect(r.value.legionOffered).toBe(false);
    expect(r.value.cavalryOffered).toBe(false);
    expect(r.value.auxiliaOffered).toBe(false);
    expect(r.value.transferOffered).toBe(true);
    expect(r.value.savings).toBe(1);
  });

  it('TC-B2 savings after turn 1 without actions = income mod 3', () => {
    const s = createInitialState(1);
    const expected = [1, 1, 1, 2, 0, 0, 2, 1, 1, 2, 0, 0, 2];
    expected.forEach((savings, id) => {
      const r = evaluateIncome(s, id, NO_INCOME_DECISIONS);
      expect(r.ok && r.value.savings).toBe(savings);
    });
  });

  it('TC-B3 Italia converts 8 legions, then recruits one', () => {
    const r = evaluateIncome(createInitialState(1), P.ITALIA, decide({ convert: 8, recruitLegion: true }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.afterUpkeep).toMatchObject({ money: 9, mob: 0, stat: 8 });
    expect(r.value.afterLegion).toEqual({ money: 4, mob: 1, stat: 8 });
    expect(r.value.cavalryOffered).toBe(false);
    expect(r.value.auxiliaOffered).toBe(false);
    expect(r.value.savings).toBe(4);
  });

  it('TC-B4 conversion refused', () => {
    const a = stateWith({ [P.ITALIA]: { mob: 8, savings: 0 } });
    // Make income 10: Italia with tribes reducing income by 15 (75 tribes).
    a.provinces[P.ITALIA].tribes = tribes({ VANDALI: 75 });
    expect(romanIncome(a.provinces[P.ITALIA], P.ITALIA)).toBe(10);
    expect(evaluateIncome(a, P.ITALIA, decide({ convert: 6 }))).toEqual({
      ok: false, error: 'THERE IS NOT ENOUGH MONEY FOR THAT.',
    });
    const b = createInitialState(1);
    expect(evaluateIncome(b, P.BRITANNIA, decide({ convert: 4 }))).toEqual({
      ok: false, error: 'NOT ENOUGH MOBILE LEGIONS AVAILABLE.',
    });
  });

  it('TC-B5a upkeep disbands mobile legions silently (shown as events)', () => {
    const s = stateWith({ [P.ITALIA]: { mob: 8, tribes: tribes({ VANDALI: 25 }) } }); // income 25 - 5 = 20
    const r = evaluateIncome(s, P.ITALIA, NO_INCOME_DECISIONS);
    expect(r.ok && r.value.afterUpkeep).toEqual({ money: 2, mob: 6, stat: 0, disbandedMob: 2, disbandedStat: 0 });
  });

  it('TC-B5b statics are paid first; all mobiles disbanded', () => {
    // Income 3: Britannia (10) with 35 tribes -> 10 - 7 = 3.
    const s = stateWith({ [P.BRITANNIA]: { mob: 4, stat: 5, tribes: tribes({ SCOTI: 35 }) } });
    const r = evaluateIncome(s, P.BRITANNIA, NO_INCOME_DECISIONS);
    expect(r.ok && r.value.afterUpkeep).toEqual({ money: 0, mob: 0, stat: 3, disbandedMob: 4, disbandedStat: 2 });
  });

  it('RULE R-30: a static legion is recruited without touching the mobile ones, one per turn', () => {
    const s = createInitialState(1), L = PROVINCES.findIndex((x) => x.name === 'ITALIA');
    Object.assign(s.provinces[L], { mob: 3, stat: 2, savings: 0 });
    const r = evaluateIncome(s, L, { ...NO_INCOME_DECISIONS, recruitStatic: true }), base = evaluateIncome(s, L, NO_INCOME_DECISIONS);
    expect(r.ok && base.ok).toBe(true);
    if (!r.ok || !base.ok) return;
    expect(r.value.afterLegion).toMatchObject({ mob: 3, stat: 3 });
    expect(base.value.savings - r.value.savings).toBe(COST.staticLegion);
    expect(COST.staticLegion).toBeLessThanOrEqual(COST.legion);
  });

  it('TC-B6 cavalry and auxilia limits', () => {
    // Money 20 after upkeep with 6 mobiles: income 38 = 18 upkeep + 20.
    const s = stateWith({ [P.ITALIA]: { mob: 6, savings: 13 } }); // 25 + 13 = 38
    const base = { recruitLegion: true };
    const tooManyCav = evaluateIncome(s, P.ITALIA, decide({ ...base, cavalry: 3 }));
    expect(tooManyCav).toEqual({ ok: false, error: 'ONLY 1 CAVALRY TO 3 MOBILE LEGIONS.' });
    const tooExpensiveAux = evaluateIncome(s, P.ITALIA, decide({ ...base, cavalry: 2, auxilia: 3 }));
    expect(tooExpensiveAux).toEqual({ ok: false, error: 'THERE IS NOT ENOUGH MONEY FOR THAT.' });
    const ok = evaluateIncome(s, P.ITALIA, decide({ ...base, cavalry: 2, auxilia: 2 }));
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.value.afterUpkeep.money).toBe(20);
    expect(ok.value.afterLegion).toEqual({ money: 15, mob: 7, stat: 0 });
    expect(ok.value.cavalryMax).toBe(2);
    expect(ok.value.auxiliaMax).toBe(2); // 7/2 = 3 by ratio, but only 7 money left -> 2
    expect(ok.value.savings).toBe(1);
  });

  it('TC-B7 income shared with Persian armies; Persians cannot pay for both armies', () => {
    const s = stateWith({
      [P.ILLYRIA]: { mob: 4, stat: 2, persii: 2, persiiMoney: 0, tribes: tribes({ ALLEMANI: 23 }) },
    });
    expect(romanIncome(s.provinces[P.ILLYRIA], P.ILLYRIA)).toBe(7);
    const events: GameEvent[] = [];
    runArmyEconomy(s, P.ILLYRIA, 23, events);
    expect(s.provinces[P.ILLYRIA].persii).toBe(1);
    expect(s.provinces[P.ILLYRIA].persiiMoney).toBe(0);
  });

  it('TC-B8 negative income share is floored at 0', () => {
    const s = stateWith({ [P.GERMANIA]: { mob: 3 } }); // 300 Vandali: 10 - 60
    expect(romanIncome(s.provinces[P.GERMANIA], P.GERMANIA)).toBe(0);
  });

  it('TC-B9 enemy army economy, turn 1', () => {
    const s = createInitialState(1);
    runArmyEconomy(s, P.ARMENIA, 0, []);
    runArmyEconomy(s, P.PERSIA, 0, []);
    expect(s.provinces[P.ARMENIA]).toMatchObject({ armenii: 8, armeniiMoney: 1 });
    expect(s.provinces[P.PERSIA]).toMatchObject({ persii: 15, persiiMoney: 0 });
  });

  it('TC-B10 money transfers: only to adjacent Roman provinces', () => {
    const s = createInitialState(1);
    expect(evaluateIncome(s, P.ITALIA, decide({ transfers: [{ to: P.GALLIA, amount: 1 }] })).ok).toBe(true);
    expect(evaluateIncome(s, P.BRITANNIA, decide({ transfers: [{ to: P.HIBERNIA, amount: 1 }] }))).toEqual({
      ok: false, error: 'THAT PROVINCE IS NOT ROMAN!',
    });
    expect(evaluateIncome(s, P.ITALIA, decide({ transfers: [{ to: P.PERSIA, amount: 1 }] }))).toEqual({
      ok: false, error: 'DESTINATION TOO FAR',
    });
    expect(evaluateIncome(s, P.ITALIA, decide({ transfers: [{ to: P.GALLIA, amount: 2 }] }))).toEqual({
      ok: false, error: 'THERE IS NOT ENOUGH MONEY FOR THAT.',
    });
  });

  it('TC-B11 tribal growth x(0.95–1.15)', () => {
    for (const [r, expected] of [[0, 285], [0.5, 315], [0.999, 344]] as const) {
      const p = stateWith({ [P.GERMANIA]: { ...EMPTY, tribes: tribes({ VANDALI: 300 }) } }).provinces[P.GERMANIA];
      growTribes(p, queueRng([r]));
      expect(p.tribes[5]).toBe(expected);
    }
  });

  it('TC-B12 FIX B-08: armies in barbarian lands do not go into debt', () => {
    const s = stateWith({ [P.SARMATIA]: { persii: 2, persiiMoney: 0 } }); // 300 Hunni
    runArmyEconomy(s, P.SARMATIA, 300, []);
    expect(s.provinces[P.SARMATIA]).toMatchObject({ persii: 0, persiiMoney: 0 });
  });

  it('FIX B-03: an empire without armies keeps its money untouched', () => {
    const s = stateWith({ [P.ORIENTIS]: { persiiMoney: 4, persii: 0 } });
    runArmyEconomy(s, P.ORIENTIS, 0, []);
    expect(s.provinces[P.ORIENTIS].persiiMoney).toBe(4);
  });
});
