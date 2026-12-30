// The senator's proposals (src/ui/advice.ts) and the enemies on the way (src/ui/invasions.ts).
import { describe, expect, it } from 'vitest';
import { affidaAiLegati, battagliaDiCampagna, cronaca, esitoCampagna, ritmo } from '../src/battaglia/campagna';
import { newGame } from '../src/core/engine';
import type { ForcesSnapshot, GameEvent } from '../src/core/events';
import { INCOME_ADVICE, incomeAdvice, reinforceAdvice } from '../src/ui/advice';
import { EMPTY_PLAN, playIncome } from '../src/ui/incomePlan';
import { invasions, onTheWay } from '../src/ui/invasions';
import { available, submitPlan } from '../src/ui/movePlan';
import { listed, provinceFrom, provinceThe } from '../src/ui/text';
import { P, T, stateWith, tribes } from './helpers';

const NOBODY = new Set<number>();
const later = (p: Parameters<typeof stateWith>[0]) => ({ ...stateWith(p), year: 400 });
const at = (s: ReturnType<typeof later>, plan = EMPTY_PLAN) => playIncome(s, plan).stops;

describe('income proposals', () => {
  it('recruits where next turn too can be paid, and not where the player has chosen', () => {
    const s = later({ [P.ITALIA]: { mob: 4, stat: 4 }, [P.GALLIA]: { mob: 8, stat: 0 } });
    const a = incomeAdvice(s, EMPTY_PLAN, 'recruit', NOBODY)!;
    expect(a.plan.orders[P.ITALIA].recruitLegion).toBe(true);
    expect(a.plan.orders[P.GALLIA]).toBeUndefined(); // 24 of 25 already go in upkeep
    expect(incomeAdvice(s, EMPTY_PLAN, 'recruit', new Set([P.ITALIA]))?.plan.orders[P.ITALIA]).toBeUndefined();
  });

  it('makes static just enough legions to disband none', () => {
    const s = later({ [P.AFRICA]: { mob: 6, stat: 0 } }); // 15 coins, 18 of upkeep
    const a = incomeAdvice(s, EMPTY_PLAN, 'disband', NOBODY)!;
    expect(a.text).toContain('Africa');
    expect(at(s).get(P.AFRICA)!.ev.afterUpkeep.disbandedMob).toBe(1);
    expect(at(s, a.plan).get(P.AFRICA)!.ev.afterUpkeep).toMatchObject({ mob: 3, stat: 3, disbandedMob: 0, disbandedStat: 0 });
  });

  it('auxilia only where there are enemies', () => {
    const s = later({ [P.ITALIA]: { mob: 4, stat: 0, savings: 9 }, [P.GALLIA]: { mob: 4, stat: 0, savings: 9, tribes: tribes({ VANDALI: 5 }) } });
    const a = incomeAdvice(s, EMPTY_PLAN, 'auxilia', NOBODY)!;
    expect(Object.keys(a.plan.orders).map(Number)).toEqual([P.GALLIA]);
    expect(a.plan.orders[P.GALLIA].auxilia).toBe(2);
  });

  it('sends idle money towards the enemies', () => {
    const s = later({ [P.ITALIA]: { mob: 2, stat: 2, savings: 12 }, [P.GALLIA]: { mob: 4, stat: 4, tribes: tribes({ VANDALI: 20 }) } });
    const a = incomeAdvice(s, EMPTY_PLAN, 'send', NOBODY)!;
    expect(a.plan.orders[P.ITALIA].transfers).toEqual([{ to: P.GALLIA, amount: expect.any(Number) }]);
    expect(a.plan.orders[P.GALLIA]?.transfers ?? []).toEqual([]);
  });

  it('every proposal of a new game can be played, and nobody is disbanded because of it', () => {
    for (const commander of [false, true]) {
      const s = { ...newGame(3).state, commander };
      let plan = EMPTY_PLAN;
      for (const k of INCOME_ADVICE) plan = incomeAdvice(s, plan, k, NOBODY)?.plan ?? plan;
      const { stops, state } = playIncome(s, plan);
      expect(state.phase).toBe('movement');
      for (const { ev } of stops.values()) expect(ev.afterUpkeep.disbandedMob + ev.afterUpkeep.disbandedStat).toBe(0);
    }
  });

  it('nothing to say, no question', () => {
    const s = later({ [P.ITALIA]: { mob: 8, stat: 0 } });
    expect(incomeAdvice(s, EMPTY_PLAN, 'disband', NOBODY)).toBeNull();
  });
});

describe('reinforcements', () => {
  const s = { ...later({ [P.ILLYRIA]: { mob: 6, stat: 2 }, [P.DACIA]: { mob: 1, stat: 1, savings: 12, tribes: tribes({ VANDALI: 10 }) } }), phase: 'movement' as const };
  it('from a quieter neighbour, never leaving it empty, and the engine accepts them', () => {
    const only = new Set(Array.from({ length: 26 }, (_, i) => i).filter((i) => i !== P.DACIA));
    const a = reinforceAdvice(s, [], only)!;
    expect(a.about).toBe(P.DACIA);
    expect(a.plan).toHaveLength(1);
    expect(a.plan[0]).toMatchObject({ to: P.DACIA, kind: 'mob' });
    expect(available(s, a.plan, a.plan[0].from, 'mob')).toBeGreaterThanOrEqual(0);
    expect(submitPlan(s, a.plan).state.phase).not.toBe('movement');
    expect(reinforceAdvice(s, [], new Set([...only, P.DACIA]))).toBeNull();
  });
});

describe('texts', () => {
  it('uses articles and prepositions', () => {
    expect([P.DACIA, P.ITALIA, P.HISPANIA, P.PONTUS].map((p) => provinceThe(p, true))).toEqual(['La Dacia', 'L’Italia', 'L’Hispania', 'Il Pontus']);
    expect([P.DACIA, P.ILLYRIA, P.PONTUS].map(provinceFrom)).toEqual(['dalla Dacia', 'dall’Illyria', 'dal Pontus']);
    expect(listed(['a', 'b', 'c'])).toBe('a, b e c');
  });
});

describe('enemies on the way', () => {
  it('are shown where they came from until their battle', () => {
    const s = stateWith({ [P.GALLIA]: { tribes: tribes({ VANDALI: 12 }) }, [P.HELVETIA]: { tribes: tribes({ VANDALI: 3 }) } });
    const e: GameEvent[] = [{ type: 'tribeMigration', from: P.HELVETIA, to: P.GALLIA, tribe: T.VANDALI, count: 12 }];
    const seen = onTheWay(s, invasions(e));
    expect(seen.provinces[P.GALLIA].tribes[T.VANDALI]).toBe(0);
    expect(seen.provinces[P.HELVETIA].tribes[T.VANDALI]).toBe(15);
    expect(s.provinces[P.GALLIA].tribes[T.VANDALI]).toBe(12);
  });
});

describe('the battle of the legates told in bars', () => {
  it('ends as the one played at once, and nobody comes back to life', () => {
    const f: ForcesSnapshot = { mob: 4, stat: 2, cav: 1, aux: 2, tribes: tribes({ VANDALI: 10, PICTI: 6 }), armenii: 0, persii: 0 };
    const told = battagliaDiCampagna(f, 7), played = battagliaDiCampagna(f, 7);
    const { schiere, quadri, morale } = cronaca(told);
    expect(morale.length).toBe(quadri.length);
    affidaAiLegati(played);
    expect(esitoCampagna(told, f)).toEqual(esitoCampagna(played, f));
    expect(schiere.map((x) => x.chi).sort()).toEqual(['aux', 'cav', 'mob', 'picti', 'stat', 'vandali']);
    expect(quadri[0]).toEqual(schiere.map((x) => x.iniziali));
    for (let i = 1; i < quadri.length; i++) quadri[i].forEach((n, k) => expect(n).toBeLessThanOrEqual(quadri[i - 1][k]));
  });

  it('gives time to the losses, not to the manoeuvres', () => {
    const at = ritmo([[10], [10], [10], [10], [5], [5], [5], [0]]);
    expect(at.at(-1)).toBeCloseTo(1);
    expect(at[3]).toBeLessThan(0.15);
    expect(at[6] - at[4]).toBeLessThan(0.1);
  });
});
