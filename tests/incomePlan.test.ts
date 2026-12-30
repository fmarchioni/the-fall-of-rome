import { describe, expect, it } from 'vitest';
import { beginHistory } from '../src/core/assaults';
import { evaluateIncome } from '../src/core/economy';
import { newGame, submitIncome } from '../src/core/engine';
import { PROVINCES } from '../src/data/provinces';
import { isRoman, type GameState } from '../src/core/state';
import { autoTurn } from '../src/ui/autoTurn';
import { EMPTY_PLAN, changed, fit, playIncome, startingDecisions, type IncomePlan, type Stop } from '../src/ui/incomePlan';
import { EMPTY, P, stateWith } from './helpers';

const stopFor = (s: GameState, part = {}): Stop => {
  const d = fit(s, s.province, { ...startingDecisions(s, s.province), ...part });
  const ev = evaluateIncome(s, s.province, d);
  if (!ev.ok) throw new Error(ev.error);
  return { state: s, d, ev: ev.value };
};
const after = (at: Stop, part: Parameters<typeof changed>[1]) => {
  const d = changed(at, part);
  return d && stopFor(at.state, d);
};

describe('income planned on the map', () => {
  it('first turn: every legion is proposed as static, and each one made mobile costs 1 more', () => {
    const at = stopFor(newGame(1).state); // Italia: 25 money, 8 legions
    expect(at.ev.afterUpkeep).toMatchObject({ stat: 8, mob: 0, money: 9 });
    const one = after(at, { convert: at.d.convert - 1 })!;
    expect(one.ev.afterUpkeep).toMatchObject({ stat: 7, mob: 1, money: 8 });
  });

  it('later turns: nothing is converted by itself, and old static legions stay static', () => {
    const s = { ...stateWith({ [P.ITALIA]: { mob: 2, stat: 3 } }), year: 400 };
    const at = stopFor(s);
    expect(at.d.convert).toBe(0);
    expect(changed(at, { convert: -1 })).toBeNull();
    expect(after(at, { convert: 1 })!.ev.afterUpkeep).toMatchObject({ stat: 4, mob: 1 });
  });

  it('refuses a mobile legion that would be disbanded at once, and spending more than there is', () => {
    const s = stateWith({ [P.ITALIA]: { mob: 12 } }); // 25 - 24 = 1: exactly one can be mobile
    const one = after(stopFor(s), { convert: 11 })!;
    expect(one.ev.savings).toBe(0);
    expect(changed(one, { convert: 10 })).toBeNull();
    expect(changed(one, { recruitLegion: true })).toBeNull();
  });

  it('gives up the auxilia that no longer have their mobile legions', () => {
    const at = stopFor(newGame(1).state, { convert: 6, auxilia: 1 });
    expect(at.d.auxilia).toBe(1);
    expect(after(at, { convert: 7 })!.d.auxilia).toBe(0);
  });

  it('drops money sent to a province that is no longer Roman', () => {
    const to = PROVINCES[P.ITALIA].neighbours[0];
    const s = stateWith({ [to]: EMPTY });
    expect(fit(s, P.ITALIA, { ...startingDecisions(s, P.ITALIA), transfers: [{ to, amount: 1 }] }).transfers).toEqual([]);
  });

  it('is the same as deciding one province at a time, and a decision never changes the others, in whole games', () => {
    for (let seed = 1; seed <= 6; seed++) {
      let s = newGame(seed).state;
      if (seed % 2) {
        s.commander = true;
        beginHistory(s);
      }
      for (let turn = 0; turn < 4 && s.phase === 'income'; turn++) {
        const plain = playIncome(s, EMPTY_PLAN);
        const plan: IncomePlan = { orders: {}, broken: [] };
        for (const [id, at] of plain.stops) {
          const to = PROVINCES[id].neighbours.find((n) => isRoman(at.state.provinces[n]));
          plan.orders[id] = { convert: (id + seed) % 3, recruitLegion: id % 2 === 0, cavalry: 1, auxilia: 2, transfers: to === undefined ? [] : [{ to, amount: 1 }] };
        }
        const played = playIncome(s, plan);
        for (const [id, at] of played.stops) expect(at.state.provinces[id]).toEqual(plain.stops.get(id)!.state.provinces[id]);
        let one = s;
        const events = [];
        for (const { d } of played.stops.values()) {
          const r = submitIncome(one, d);
          if (!r.ok) throw new Error(r.error);
          one = r.state;
          events.push(...r.events);
        }
        expect({ state: played.state, events: played.events }).toEqual({ state: one, events });
        // On to the next turn, with the battles left as they are.
        s = played.state;
        s = { ...s, phase: 'income', province: s.provinces.findIndex(isRoman), year: s.year + 5 };
        if (s.province < 0) break;
      }
    }
  });

  it('"Auto" keeps the provinces already changed', () => {
    const s = newGame(1).state;
    const orders = { [P.ITALIA]: { ...startingDecisions(s, P.ITALIA), convert: 7 } };
    const events = autoTurn(s, { orders, broken: [] }).events;
    expect(events).toContainEqual({ type: 'convert', province: P.ITALIA, count: 7 });
  });
});
