// The senator's proposal in the first turn.
import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/engine';
import { EMPTY_PLAN, halfMobile, playIncome } from '../src/ui/incomePlan';
import { P, stateWith } from './helpers';

const units = (s: ReturnType<typeof stateWith>, plan = EMPTY_PLAN) => new Map([...playIncome(s, plan).stops].map(([id, { ev }]) => [id, ev.afterUpkeep]));

describe('half of the static legions made mobile', () => {
  it('in every province, rounded down, disbanding nobody the usual proposal keeps', () => {
    const s = newGame(1).state;
    const before = units(s);
    const half = halfMobile(s, EMPTY_PLAN);
    const now = units(s, half.plan);
    expect(now.get(P.ITALIA)).toMatchObject({ stat: 4, mob: 4 });
    let made = 0;
    for (const [id, a] of now) {
      const b = before.get(id)!;
      expect(a.mob - b.mob).toBeLessThanOrEqual(Math.floor(b.stat / 2));
      expect(a.mob + a.stat).toBe(b.mob + b.stat);
      made += a.mob - b.mob;
    }
    expect(half.legions).toBe(made);
    expect(half.provinces).toBeGreaterThan(5);
  });

  it('makes fewer where the money is short, and leaves alone what the player has changed', () => {
    const poor = stateWith({ [P.ITALIA]: { mob: 12 } }); // 25 - 24 = 1: only one can be mobile
    expect(units(poor, halfMobile(poor, EMPTY_PLAN).plan).get(P.ITALIA)).toMatchObject({ stat: 11, mob: 1 });
    const s = newGame(1).state;
    const mine = { convert: 7, recruitLegion: false, cavalry: 0, auxilia: 0, transfers: [] };
    expect(halfMobile(s, { ...EMPTY_PLAN, orders: { [P.ITALIA]: mine } }).plan.orders[P.ITALIA]).toBe(mine);
  });
});
