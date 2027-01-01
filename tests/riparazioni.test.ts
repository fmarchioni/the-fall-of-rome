// Commander mode, rule R-35: a city gate broken in battle takes a coin from the next income.
import { describe, expect, it } from 'vitest';
import { battagliaDiCampagna, portoneSfondato } from '../src/battaglia/campagna';
import { NO_INCOME_DECISIONS, romanIncome } from '../src/core/economy';
import { continueFrom, submitBattle, submitIncome, submitMovement, type StepResult } from '../src/core/engine';
import { fieldForces } from '../src/core/pacts';
import type { GameState } from '../src/core/state';
import { EMPTY, P, stateWith, tribes } from './helpers';

const ok = (r: StepResult) => { if (!r.ok) throw new Error(r.error); return r; };
/** Only Gallia is Roman, with enemies at the walls. */
function siege(): GameState {
  const s = stateWith(Object.fromEntries(Object.values(P).map((i) => [i, EMPTY])));
  Object.assign(s.provinces[P.GALLIA], { stat: 5, tribes: tribes({ HUNNI: 4 }) });
  return continueFrom({ ...s, commander: true, phase: 'combat', province: 0 }).state;
}
const peace = (s: GameState) => ({ ...fieldForces(s, P.GALLIA), tribes: tribes({}) });

describe('repairs of the gate', () => {
  it('cost one coin of the next income, once', () => {
    const s = siege(), whole = ok(submitBattle(s, peace(s), 'won')).state, r = ok(submitBattle(s, peace(s), 'won', { gate: true }));
    expect(s.province).toBe(P.GALLIA);
    expect(r.events).toContainEqual({ type: 'gateBroken', province: P.GALLIA, cost: 1 });
    const income = (g: GameState) => romanIncome(g.provinces[P.GALLIA], P.GALLIA);
    expect(income(r.state)).toBe(income(whole) - 1);
    const paid = ok(submitIncome(r.state, NO_INCOME_DECISIONS)).state, free = ok(submitIncome(whole, NO_INCOME_DECISIONS)).state;
    expect(paid.provinces[P.GALLIA].savings).toBe(free.provinces[P.GALLIA].savings - 1);
    expect(paid.provinces[P.GALLIA].repairs).toBeUndefined();
    expect(paid.phase === 'movement' ? ok(submitMovement(paid, [])).state.provinces[P.GALLIA].repairs : undefined).toBeUndefined();
  });

  it('are not paid for a province that is lost, nor below zero', () => {
    const s = siege(), r = ok(submitBattle(s, { ...fieldForces(s, P.GALLIA), stat: 0 }, 'lost', { gate: true }));
    expect(r.events.some((e) => e.type === 'gateBroken')).toBe(false);
    expect(r.state.provinces[P.GALLIA].repairs).toBeUndefined();
    expect(romanIncome({ ...s.provinces[P.GALLIA], tribes: tribes({ HUNNI: 500 }), repairs: 1 }, P.GALLIA)).toBe(0);
  });

  it('come only from the gate of a Roman city', () => {
    const f = fieldForces(siege(), P.GALLIA), city = battagliaDiCampagna(f, 3), fort = battagliaDiCampagna({ ...f, stat: 0, mob: 5 }, 3, 1, true), open = battagliaDiCampagna({ ...f, stat: 0, mob: 5 }, 3);
    expect(portoneSfondato(city)).toBe(false);
    for (const b of [city, fort, open]) b.porta.hp = 0;
    expect([city, fort, open].map(portoneSfondato)).toEqual([true, false, false]);
  });
});
