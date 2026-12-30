// Rule R-33: the barbarian lands that Rome could have taken (src/core/conquest.ts, docs/nuove-conquiste.md).
import { describe, expect, it } from 'vitest';
import { unitaPerConquistare } from '../src/battaglia/campagna';
import { beginHistory, historicalAssaults } from '../src/core/assaults';
import { comeHome, garrison, holds, recordConquests, seatOf } from '../src/core/conquest';
import { romanIncome } from '../src/core/economy';
import type { GameEvent } from '../src/core/events';
import { arriveForces } from '../src/core/movement';
import { totalTribes, type GameState } from '../src/core/state';
import { CONQUESTS } from '../src/data/conquests';
import { INITIAL_ROMAN_PROVINCES, PROVINCES } from '../src/data/provinces';
import { P, T, stateWith } from './helpers';

const land = Object.keys(CONQUESTS).filter((n) => CONQUESTS[n].land);
function game(year = 415): GameState {
  const s = stateWith();
  s.commander = true;
  beginHistory(s);
  s.year = year;
  return s;
}
function enter(s: GameState, name: string, mob = 9): GameEvent[] {
  const events: GameEvent[] = [];
  s.moving[P[name]].mob = mob;
  arriveForces(s, events);
  return events;
}
/** The fort has fallen. */
function take(s: GameState, name: string): void {
  enter(s, name);
  s.provinces[P[name]].tribes.fill(0);
  s.sieges = [];
}
const rng = (v: number) => ({ next: () => v });
const visigoths = { kind: 'tribe', tribe: T.VISIGOTHI } as const;

describe('conquests', () => {
  it('has a sheet for every barbarian land, and names that exist', () => {
    expect(Object.keys(CONQUESTS).sort()).toEqual(PROVINCES.slice(INITIAL_ROMAN_PROVINCES).map((p) => p.name).sort());
    for (const n of land) {
      expect(CONQUESTS[n].difficulty).toBeLessThanOrEqual(3);
      for (const to of [...CONQUESTS[n].land!.covers, ...CONQUESTS[n].land!.refuge]) expect(P[to]).toBeDefined();
    }
  });

  it('the people leaves a garrison and withdraws; nobody disappears', () => {
    const s = game(), fort = garrison(s, P.MOESIA), events = enter(s, 'MOESIA');
    expect(fort).toEqual([{ foe: visigoths, count: CONQUESTS.MOESIA.land!.garrison }]);
    expect(s.provinces[P.MOESIA].tribes[T.VISIGOTHI]).toBe(fort[0].count);
    expect(s.provinces[P.MORAVIA].tribes[T.VISIGOTHI]).toBe(200 - fort[0].count);
    expect(events).toContainEqual({ type: 'withdraw', province: P.MOESIA, foe: visigoths, to: P.MORAVIA });
    expect(seatOf(s, visigoths)).toBe(P.MORAVIA);
    expect(holds(s, P.MOESIA)).toBe(false); // still under siege
  });

  it('comes home when the legions fail', () => {
    const s = game();
    enter(s, 'MOESIA');
    s.provinces[P.MOESIA].mob = 0;
    comeHome(s);
    expect(s.provinces[P.MOESIA].tribes[T.VISIGOTHI]).toBe(200);
    expect(s.provinces[P.MORAVIA].tribes[T.VISIGOTHI]).toBe(0);
    expect(s.displaced).toEqual([]);
  });

  it('elsewhere, and in the other games, everybody fights', () => {
    const s = game();
    enter(s, 'MORAVIA');
    expect(s.provinces[P.MORAVIA].tribes[T.BURGUNDII]).toBe(100);
    const old = stateWith();
    enter(old, 'MOESIA');
    expect(totalTribes(old.provinces[P.MOESIA])).toBe(totalTribes(stateWith().provinces[P.MOESIA]));
  });

  it('a conquered land takes the blow in place of those behind it', () => {
    const s = game(420); // Rua against Thracia
    take(s, 'MOESIA');
    historicalAssaults(s, rng(0.99), []);
    expect(s.provinces[P.MOESIA].tribes[T.HUNNI]).toBeGreaterThan(0);
    expect(s.provinces[P.THRACIA].tribes[T.HUNNI]).toBe(0);
    const other = game(420);
    historicalAssaults(other, rng(0.99), []);
    expect(other.provinces[P.THRACIA].tribes[T.HUNNI]).toBeGreaterThan(0);
  });

  it('those driven out try to come back, and do not march into the empire all together', () => {
    const s = game(415); // the Visigoths go to Hispania
    take(s, 'MOESIA');
    historicalAssaults(s, rng(0), []);
    expect(s.provinces[P.HISPANIA].tribes[T.VISIGOTHI]).toBeLessThan(20);
    expect(s.provinces[P.MOESIA].tribes[T.VISIGOTHI]).toBe(CONQUESTS.MOESIA.land!.revenge.force);
    expect(s.provinces[P.MORAVIA].tribes[T.VISIGOTHI]).toBeGreaterThan(100);
  });

  it('with no refuge left they submit', () => {
    const s = game();
    take(s, 'HIBERNIA');
    const events = enter(s, 'CALEDONIA');
    expect(events.filter((e) => e.type === 'withdraw').every((e) => e.type === 'withdraw' && e.to === undefined)).toBe(true);
    expect(totalTribes(s.provinces[P.CALEDONIA])).toBeLessThanOrEqual(CONQUESTS.CALEDONIA.land!.garrison! + 1);
  });

  it('the northern lands yield little, only in historical games', () => {
    const s = game();
    take(s, 'CALEDONIA');
    expect(romanIncome(s.provinces[P.CALEDONIA], P.CALEDONIA, true)).toBe(CONQUESTS.CALEDONIA.land!.income);
    expect(romanIncome(s.provinces[P.CALEDONIA], P.CALEDONIA)).toBe(10);
  });

  it('remembers the years each land was held', () => {
    const s = game(410);
    take(s, 'FRISIA');
    for (const year of [410, 415]) { s.year = year; recordConquests(s); }
    s.provinces[P.FRISIA].mob = 0;
    s.year = 420; recordConquests(s);
    s.provinces[P.FRISIA].mob = 1;
    s.year = 425; recordConquests(s);
    expect(s.conquests).toEqual([{ province: P.FRISIA, from: 410, to: 415 }, { province: P.FRISIA, from: 425, to: 425 }]);
  });

  it('tells how many units are needed, more where it is harder', () => {
    const s = game(), units = (n: string) => unitaPerConquistare(garrison(s, P[n]));
    expect(units('BOSPORUS')).toBeLessThan(units('HELVETIA'));
    expect(units('HELVETIA')).toBeLessThan(units('MOESIA'));
    expect(units('GERMANIA')).toBeGreaterThan(100);
  });
});
