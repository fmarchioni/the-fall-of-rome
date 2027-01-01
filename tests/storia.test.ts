// Historical calibration (src/data/history.ts) and estimated fall of Rome (durata-impero.md).
import { describe, expect, it } from 'vitest';
import { beginHistory, historicalAssaults, peopleId } from '../src/core/assaults';
import { growTribes, waning } from '../src/core/economy';
import { continueFrom, newGame } from '../src/core/engine';
import { migrateArmies, migrateTribes } from '../src/core/movement';
import { queueRng } from '../src/core/random';
import { LAST_HISTORICAL_YEAR, createInitialState, shownYear, type GameState } from '../src/core/state';
import { evaluateGame, outcomeOfFall } from '../src/core/victory';
import { ASSAULTS, HISTORY } from '../src/data/history';
import { PROVINCES } from '../src/data/provinces';
import { EMPTY, P, T, stateWith, tribes } from './helpers';

const EAST = ['PONTUS', 'ASIA', 'THRACIA', 'MACEDONIA', 'DACIA', 'ORIENTIS', 'AEGYPTUS'];
/** Game at its last turn with only these provinces Roman; the disputed ones have Picts inside. */
function atEnd(roman: string[], disputed: string[] = []): GameState {
  const s = stateWith(Object.fromEntries(PROVINCES.map((_, i) => [i, structuredClone(EMPTY)])));
  for (const n of [...roman, ...disputed]) s.provinces[P[n]].stat = 1;
  for (const n of disputed) s.provinces[P[n]].tribes = tribes({ PICTI: 5 });
  return Object.assign(s, { year: LAST_HISTORICAL_YEAR, history: true });
}
const fall = (s: GameState) => evaluateGame(s).fall!;

describe('fall of the West (R-36)', () => {
  it('Italy lost: it falls that year, whatever else is left', () => {
    expect(fall(atEnd([...EAST, 'GALLIA', 'AFRICA']))).toEqual({ year: 476, remaining: 0, delta: 0, factors: [] });
    expect(evaluateGame(atEnd(EAST)).outcome).toBe('HISTORIC RESULT');
    expect(fall({ ...atEnd(['BRITANNIA']), year: 430 })).toMatchObject({ year: 430, remaining: 0, delta: -46 });
  });

  it('Italy alone lasts to 488, disputed to 480, the whole West to 628', () => {
    expect(fall(atEnd([...EAST, 'ITALIA']))).toMatchObject({ year: 488, remaining: 12, delta: 12 });
    expect(fall(atEnd(EAST, ['ITALIA'])).year).toBe(480);
    expect(fall(atEnd([...EAST, 'ITALIA', 'GALLIA', 'HISPANIA', 'ILLYRIA', 'AFRICA', 'BRITANNIA'])).year).toBe(628);
  });

  it('the East lost or disputed takes years away, never before 477; barbarian lands add theirs', () => {
    const r = fall(atEnd([...EAST.filter((n) => n !== 'DACIA' && n !== 'PONTUS'), 'ITALIA', 'AFRICA', 'HELVETIA', 'PERSIA'], ['PONTUS']));
    expect(r.year).toBe(476 + 12 + 55 + 10 - 10 - 7);
    expect(r.factors.map((f) => [PROVINCES[f.province].name, f.years])).toEqual([['AFRICA', 55], ['ITALIA', 12], ['HELVETIA', 10], ['PONTUS', -7], ['DACIA', -10]]);
    expect(fall(atEnd(['ITALIA'])).year).toBe(477);
  });

  it('judges historical games by the year, the others by the original score', () => {
    expect([450, 465, 466, 486, 487, 526, 527].map(outcomeOfFall)).toEqual(['STRATEGIC DEFEAT', 'PARTIAL DEFEAT', 'HISTORIC RESULT', 'HISTORIC RESULT', 'PARTIAL SUCCESS', 'PARTIAL SUCCESS', 'STRATEGIC VICTORY']);
    const s = atEnd([...EAST, 'ITALIA']); // 165 points
    expect(evaluateGame({ ...s, history: undefined }).outcome).toBe('STRATEGIC VICTORY');
    expect(evaluateGame(s).outcome).toBe('PARTIAL SUCCESS');
  });

  /** Combat phase of a year with nobody left to fight, played to the next stop. */
  const endTurn = (s: GameState, year: number) => continueFrom({ ...s, commander: true, year, phase: 'combat', province: 0 });
  it('the turn after 450 is 455, the last one is shown as 476', () => {
    const peace = atEnd([...EAST, 'ITALIA']);
    expect(endTurn(peace, 450).state).toMatchObject({ year: 455, phase: 'income' });
    expect(endTurn({ ...peace, history: undefined }, 450).state.phase).toBe('over');
    expect(endTurn(peace, 475).events.at(-1)).toEqual({ type: 'gameOver', earlyEnd: false });
    expect([450, 470, 475].map(shownYear)).toEqual([450, 470, 476]);
  });
  it('without legions in Italy the game ends at once; plundered or disputed it goes on', () => {
    const lost = endTurn(atEnd([...EAST, 'GALLIA']), 410);
    expect(lost.events.at(-1)).toEqual({ type: 'gameOver', earlyEnd: false, italyLost: 410 });
    expect(lost.state.result!.fall!.year).toBe(410);
    const s = atEnd(EAST, ['ITALIA']);
    s.pacts = [{ province: P.ITALIA, foe: peopleId('PICTI'), kind: 'foedus', until: 9999, price: 0, size: 5 }];
    expect(endTurn(s, 410).state).toMatchObject({ year: 415, phase: 'income' });
    expect(endTurn({ ...atEnd([...EAST, 'GALLIA']), history: undefined }, 410).state.phase).toBe('income'); // not in the other modes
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

  it('names real provinces and peoples, inside the seventeen turns', () => {
    for (const a of ASSAULTS) {
      expect(P[a.to], a.to).toBeLessThan(13);
      expect(peopleId(a.people)).not.toMatchObject({ tribe: -1 });
      for (const y of a.years) expect(y % 5 === 0 && y >= 395 && y <= LAST_HISTORICAL_YEAR).toBe(true);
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

  it('Geiseric sails away from Italy the turn after', () => {
    const s = at(470, (x) => { x.provinces[P.ITALIA].tribes[T.VANDALI] = 9; });
    expect(in_(s, 'ITALIA', 'VANDALI')).toBe(0);
  });

  it('Odoacer rises in Italy in 476', () => {
    const africaLost = (s: GameState) => Object.assign(s.provinces[P.AFRICA], EMPTY, { tribes: tribes({ VANDALI: 40 }) });
    expect(in_(at(475, africaLost), 'ITALIA', 'OSTRAGOTHI')).toBe(28);
  });

  it('after Attila the Huns shrink, the others go on growing; not in the other modes', () => {
    const s = at(455), p = { ...createInitialState(1).provinces[P.PERSIA], tribes: tribes({ HUNNI: 100, PICTI: 100 }) };
    growTribes(p, { next: () => 0.5 }, waning(s));
    expect([p.tribes[T.HUNNI], p.tribes[T.PICTI]]).toEqual([55, 105]);
    expect(waning(at(450))).toBeUndefined();
    expect(waning({ ...s, history: undefined })).toBeUndefined();
  });

  it('nobody marches from a homeland in Roman hands', () => {
    const s = at(395, (x) => { x.provinces[P.MOESIA].stat = 1; });
    expect(in_(s, 'MACEDONIA', 'VISIGOTHI')).toBe(0);
  });
});
