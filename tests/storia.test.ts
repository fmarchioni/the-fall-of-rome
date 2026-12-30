// Historical calibration (src/data/history.ts) and estimated fall of Rome (durata-impero.md).
import { describe, expect, it } from 'vitest';
import { beginHistory, historicalAssaults, peopleId } from '../src/core/assaults';
import { newGame } from '../src/core/engine';
import { migrateArmies, migrateTribes } from '../src/core/movement';
import { queueRng } from '../src/core/random';
import type { GameState } from '../src/core/state';
import { evaluateGame, outcomeOfFall } from '../src/core/victory';
import { ASSAULTS, HISTORY } from '../src/data/history';
import { PROVINCES } from '../src/data/provinces';
import { EMPTY, P, T, stateWith, tribes } from './helpers';

const EAST = ['PONTUS', 'ASIA', 'THRACIA', 'MACEDONIA', 'DACIA', 'ORIENTIS', 'AEGYPTUS'];
/** Game in 450 with only these provinces Roman; the disputed ones have Picts inside. */
function in450(roman: string[], disputed: string[] = []): GameState {
  const s = stateWith(Object.fromEntries(PROVINCES.map((_, i) => [i, structuredClone(EMPTY)])));
  for (const n of [...roman, ...disputed]) s.provinces[P[n]].stat = 1;
  for (const n of disputed) s.provinces[P[n]].tribes = tribes({ PICTI: 5 });
  return Object.assign(s, { year: 450, history: true });
}
const fall = (s: GameState) => evaluateGame(s).fall!;

describe('estimated fall of Rome', () => {
  it('the real map of 450 gives the real year, 476', () => {
    const s = in450([...EAST, 'ITALIA'], ['GALLIA', 'HISPANIA', 'ILLYRIA']);
    expect(fall(s)).toEqual({ year: 476, remaining: 26, delta: 0, factors: [] });
    expect(evaluateGame(s).outcome).toBe('HISTORIC RESULT');
  });

  it('every starting province kept: 476 + 145', () => {
    expect(fall(in450([...EAST, 'ITALIA', 'GALLIA', 'HISPANIA', 'ILLYRIA', 'AFRICA', 'BRITANNIA']))).toMatchObject({ year: 621, remaining: 171, delta: 145 });
  });

  it('adds what was saved and takes away what was lost; barbarian lands do not count', () => {
    const r = fall(in450([...EAST.filter((n) => n !== 'DACIA'), 'ITALIA', 'AFRICA', 'PERSIA']));
    expect(r.year).toBe(476 + 60 - 10);
    expect(r.factors).toEqual([{ province: P.AFRICA, years: 60 }, { province: P.DACIA, years: -10 }]);
  });

  it('never before 450 while a province stands; with none, the year the last one fell', () => {
    expect(fall(in450(['BRITANNIA']))).toMatchObject({ year: 450, remaining: 0, delta: -26 });
    expect(fall({ ...in450([]), year: 430 })).toMatchObject({ year: 430, remaining: 0 });
  });

  it('judges historical games by the year, the others by the original score', () => {
    expect([450, 465, 466, 486, 487, 526, 527].map(outcomeOfFall)).toEqual(['STRATEGIC DEFEAT', 'PARTIAL DEFEAT', 'HISTORIC RESULT', 'HISTORIC RESULT', 'PARTIAL SUCCESS', 'PARTIAL SUCCESS', 'STRATEGIC VICTORY']);
    const s = in450([...EAST, 'ITALIA']); // 165 points
    expect(evaluateGame({ ...s, history: undefined }).outcome).toBe('STRATEGIC VICTORY');
    expect(evaluateGame(s).outcome).toBe('HISTORIC RESULT');
  });
});

describe('calendar of the assaults', () => {
  /** Historical game in a given year, before the battles. Every draw is 0.5: no variation, chances above a half happen. */
  const at = (year: number, set: (s: GameState) => void = () => {}) => {
    const s = stateWith();
    beginHistory(s);
    s.year = year;
    set(s);
    const events: never[] = [];
    historicalAssaults(s, { next: () => 0.5 }, events);
    return s;
  };
  const in_ = (s: GameState, province: string, people: string) => s.provinces[P[province]].tribes[T[people]];

  it('names real provinces and peoples, inside the twelve turns', () => {
    for (const a of ASSAULTS) {
      expect(P[a.to], a.to).toBeLessThan(13);
      expect(peopleId(a.people)).not.toMatchObject({ tribe: -1 });
      for (const y of a.years) expect(y % 5 === 0 && y >= 395 && y <= 450).toBe(true);
    }
  });

  it('historical games start with the historical forces, the others with the original ones', () => {
    expect(at(396).provinces[P.GERMANIA].tribes[T.VANDALI]).toBe(HISTORY.start.VANDALI);
    expect(newGame(1).state.provinces[P.GERMANIA].tribes[T.VANDALI]).toBeGreaterThan(HISTORY.start.VANDALI);
  });

  it('no random migration in historical games, the original draw in the others', () => {
    const from = () => stateWith({ [P.HISPANIA]: { ...EMPTY, tribes: tribes({ PICTI: 90 }) } });
    const a = from(), b = Object.assign(from(), { history: true });
    migrateTribes(a, P.HISPANIA, queueRng([0.99, 0.99]), []); // two draws, as in the original
    expect(a.provinces[P.AFRICA].tribes[T.PICTI]).toBe(30);
    migrateTribes(b, P.HISPANIA, queueRng([]), []);
    migrateArmies(b, queueRng([]), []);
    expect(b.provinces[P.HISPANIA].tribes[T.PICTI]).toBe(90);
    const plain = stateWith();
    historicalAssaults(plain, queueRng([]), []);
    expect(plain).toEqual(stateWith());
  });

  it('Alaric enters the Balkans in 395 with the share of the horde that fights', () => {
    const s = at(395), n = Math.round(115 * HISTORY.engaged.MACEDONIA);
    expect(in_(s, 'MACEDONIA', 'VISIGOTHI')).toBe(n);
    expect(in_(s, 'MACEDONIA', 'VISIGOTHI') + in_(s, 'THRACIA', 'VISIGOTHI') + in_(s, 'MOESIA', 'VISIGOTHI')).toBe(200);
  });

  it('the horde moves on whole, federates stay', () => {
    const horde = (s: GameState) => { s.provinces[P.HISPANIA].tribes[T.VANDALI] = 150; s.provinces[P.GALLIA].tribes[T.VANDALI] = 20; };
    const free = at(430, horde);
    expect([in_(free, 'AFRICA', 'VANDALI'), in_(free, 'HISPANIA', 'VANDALI'), in_(free, 'GALLIA', 'VANDALI')]).toEqual([170, 0, 0]);
    const settled = at(430, (s) => { horde(s); s.pacts = [{ province: P.HISPANIA, foe: peopleId('VANDALI'), kind: 'foedus', until: 9999, price: 0, size: 150 }]; });
    expect(in_(settled, 'HISPANIA', 'VANDALI')).toBe(150);
  });

  it('Huns go home the turn after, unless they are paid every year', () => {
    const huns = (s: GameState) => { s.provinces[P.PONTUS].tribes[T.HUNNI] = 9; };
    expect(in_(at(400, huns), 'PONTUS', 'HUNNI')).toBe(0);
    const paid = at(400, (s) => { huns(s); s.pacts = [{ province: P.PONTUS, foe: peopleId('HUNNI'), kind: 'annual', until: 9999, price: 3, size: 9 }]; });
    expect(in_(paid, 'PONTUS', 'HUNNI')).toBe(9);
  });

  it('nobody marches from a homeland in Roman hands', () => {
    const s = at(395, (x) => { x.provinces[P.MOESIA].stat = 1; });
    expect(in_(s, 'MACEDONIA', 'VISIGOTHI')).toBe(0);
  });
});
