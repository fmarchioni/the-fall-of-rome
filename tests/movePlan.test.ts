import { describe, expect, it } from 'vitest';
import { newGame, submitIncome, submitMovement } from '../src/core/engine';
import { NO_INCOME_DECISIONS } from '../src/core/economy';
import { PROVINCES } from '../src/data/provinces';
import type { GameState } from '../src/core/state';
import { abandoned, available, ordersFrom, planned, setMove, submitPlan, type PlannedMove } from '../src/ui/movePlan';

function atMovement(seed: number): GameState {
  let s = newGame(seed).state;
  while (s.phase === 'income') {
    const r = submitIncome(s, { ...NO_INCOME_DECISIONS, transfers: [] });
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  return s;
}

describe('movement planned on the map', () => {
  const s = atMovement(7);
  const from = s.provinces.findIndex((p, i) => i >= s.province && p.mob >= 2);
  const [a, b] = PROVINCES[from].neighbours;
  const far = PROVINCES.findIndex((p) => p.id !== from && !PROVINCES[from].neighbours.includes(p.id));

  it('accepts only neighbours and the units present', () => {
    expect(from).toBeGreaterThanOrEqual(0);
    expect(setMove(s, [], { from, to: far, kind: 'mob', n: 1 })).toEqual([]);
    const all = setMove(s, [], { from, to: a, kind: 'mob', n: 99 });
    expect(planned(all, from, a, 'mob')).toBe(s.provinces[from].mob);
    expect(available(s, all, from, 'mob')).toBe(0);
    expect(setMove(s, all, { from, to: b, kind: 'mob', n: 1 })).toEqual(all);
    expect(setMove(s, all, { from, to: a, kind: 'mob', n: 0 })).toEqual([]);
  });

  it('warns about provinces left without legions', () => {
    const t = structuredClone(s);
    t.provinces[from].stat = 0;
    const all = setMove(t, [], { from, to: a, kind: 'mob', n: 99 });
    expect(abandoned(t, all)).toEqual([from]);
    t.provinces[from].stat = 1;
    expect(abandoned(t, all)).toEqual([]);
  });

  it('does not move from provinces the engine has already passed', () => {
    const t = { ...s, province: from + 1 };
    expect(available(t, [], from, 'mob')).toBe(0);
  });

  it('gives the same state and events as deciding one province at a time, whatever the order of the moves', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const start = atMovement(seed);
      let plan: PlannedMove[] = [];
      start.provinces.forEach((p, id) => {
        const n = PROVINCES[id].neighbours;
        if (p.mob > 0) plan = setMove(start, plan, { from: id, to: n[seed % n.length], kind: 'mob', n: 1 + (seed % 2) });
      });
      expect(plan.length).toBeGreaterThan(3);
      let one = start;
      const events = [];
      while (one.phase === 'movement') {
        const r = submitMovement(one, ordersFrom(plan, one.province));
        if (!r.ok) throw new Error(r.error);
        one = r.state;
        events.push(...r.events);
      }
      expect(submitPlan(start, [...plan].reverse())).toEqual({ state: one, events });
    }
  });
});
