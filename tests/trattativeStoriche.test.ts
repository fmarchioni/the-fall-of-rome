// Historical games: every province has its own ways out of a battle (src/data/talks.ts).
import { describe, expect, it } from 'vitest';
import { bribesFor, openOffers, settlePacts, treatyPrice } from '../src/core/diplomacy';
import { submitTreaty } from '../src/core/engine';
import { atPeace, pactWith } from '../src/core/pacts';
import type { GameState } from '../src/core/state';
import type { FoeId } from '../src/data/foes';
import { TALKS } from '../src/data/talks';
import { talksHtml } from '../src/ui/treaties';
import { P, T, stateWith, tribes } from './helpers';

const foe = (n: string): FoeId => ({ kind: 'tribe', tribe: T[n] });
const scene = (at: string, here: Record<string, number>, o: Partial<GameState> = {}, savings = 30): GameState =>
  Object.assign(stateWith({ [P[at]]: { mob: 4, savings, tribes: tribes(here) } }), { phase: 'combat', province: P[at], commander: true, history: true }, o) as GameState;
const offers = (at: string, who: string, year = 395) => openOffers(scene(at, { [who]: 16 }, { year }), P[at], foe(who));
const sign = (s: GameState, t: Parameters<typeof submitTreaty>[1]) => { const r = submitTreaty(s, t); if (!r.ok) throw new Error(r.error); return r.state; };

describe('talks by province', () => {
  it('land in Gaul, gold in Thrace, only force in Asia', () => {
    expect(offers('GALLIA', 'VISIGOTHI')).toEqual(['foedus', 'huns']);
    expect(offers('ITALIA', 'VISIGOTHI')).toEqual(['huns', 'tribute']);
    expect(offers('THRACIA', 'HUNNI', 420)).toEqual(['annual']);
    expect(offers('ASIA', 'OSTRAGOTHI')).toEqual([]);
    expect(bribesFor(scene('ASIA', { OSTRAGOTHI: 16 }), P.ASIA, foe('OSTRAGOTHI'))).toEqual([]);
    for (const t of TALKS) if (!(t.at === 'ITALIA' && t.people === 'OSTRAGOTHI') && ['ITALIA', 'PONTUS', 'ASIA', 'THRACIA', 'MACEDONIA', 'DACIA', 'ORIENTIS', 'AEGYPTUS'].includes(t.at)) expect((t.terms ?? []).map((x) => x.kind), t.at).not.toContain('foedus');
  });

  it('they change with the years: no Huns for hire under Attila, no more gold in 450', () => {
    expect(offers('GALLIA', 'VISIGOTHI', 440)).toEqual(['foedus']);
    expect(offers('THRACIA', 'HUNNI', 450)).toEqual([]);
  });

  it('generals are easier to bribe in some places; other games keep the old odds', () => {
    const odds = (at: string, who: string, o: Partial<GameState> = {}) => bribesFor(scene(at, { [who]: 40 }, o, 2), P[at], foe(who)).map((b) => b.upTo);
    expect(odds('AFRICA', 'BERBERI')).toEqual([3, 5]);
    expect(odds('THRACIA', 'HUNNI', { year: 445 })).toEqual([1, 2]);
    expect(odds('ASIA', 'HUNNI', { history: undefined })).toEqual([2, 4]);
  });

  it('hired Huns kill half of them, once a turn', () => {
    const s = sign(scene('GALLIA', { VISIGOTHI: 17 }), { kind: 'huns', foe: foe('VISIGOTHI') });
    expect(s.provinces[P.GALLIA].tribes[T.VISIGOTHI]).toBe(8);
    expect(s).toMatchObject({ phase: 'combat', province: P.GALLIA, hunsHired: 395 });
    expect(openOffers(s, P.GALLIA, foe('VISIGOTHI'))).toEqual(['foedus']);
  });

  it('a Roman command: three turns of peace; the way out goes where history says', () => {
    const s = sign(scene('MACEDONIA', { VISIGOTHI: 16, HUNNI: 8 }), { kind: 'office', foe: foe('VISIGOTHI') });
    expect(atPeace({ ...s, year: 405 }, P.MACEDONIA, foe('VISIGOTHI'))).toBe(true);
    expect(atPeace({ ...s, year: 410 }, P.MACEDONIA, foe('VISIGOTHI'))).toBe(false);
    const g = scene('GALLIA', { VANDALI: 16, SAXONES: 8 });
    expect(submitTreaty(g, { kind: 'pass', foe: foe('VANDALI'), to: P.ITALIA }).ok).toBe(false);
    expect(sign(g, { kind: 'pass', foe: foe('VANDALI'), to: P.HISPANIA }).provinces[P.HISPANIA].tribes[T.VANDALI]).toBe(16);
  });

  it('a province shared by lot costs half the income, and says so', () => {
    const s = scene('HISPANIA', { VANDALI: 10, PICTI: 5 });
    expect(treatyPrice(s, P.HISPANIA, 'foedus', foe('VANDALI'))).toBe(0);
    expect(talksHtml(s, P.HISPANIA)).toMatch(/Spartite la provincia[^]*metà dell’entrata/);
    const after = sign(s, { kind: 'foedus', foe: foe('VANDALI') });
    settlePacts(after, P.HISPANIA, []);
    // Income 20, less 1 every 5 tribes (15 of them).
    expect(pactWith(after, P.HISPANIA, foe('VANDALI'))!.due).toBe(8);
  });

  it('Visigoths paid in grain strike whom the player chooses', () => {
    const s = scene('HISPANIA', { VISIGOTHI: 15, VANDALI: 30 });
    expect(talksHtml(s, P.HISPANIA)).toContain('contro Vandali');
    expect(sign(s, { kind: 'hire', foe: foe('VISIGOTHI'), to: P.HISPANIA, against: foe('VANDALI') }).provinces[P.HISPANIA].tribes[T.VANDALI]).toBe(25);
  });
});
