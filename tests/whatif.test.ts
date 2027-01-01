// RULE R-37: the peoples answer to a history that went differently (src/data/whatif.ts).
import { describe, expect, it } from 'vitest';
import { beginHistory, calendar, historicalAssaults, peopleId, recordBeaten, worldOf } from '../src/core/assaults';
import { openOffers } from '../src/core/diplomacy';
import type { GameEvent } from '../src/core/events';
import { revoltRisk } from '../src/core/pacts';
import type { GameState } from '../src/core/state';
import { evaluateGame } from '../src/core/victory';
import { ASSAULTS, HISTORY } from '../src/data/history';
import { DOMINOES, WHAT_IF } from '../src/data/whatif';
import { describeEvents } from '../src/ui/eventLog';
import { tidings } from '../src/ui/episodes';
import { P, T, stateWith } from './helpers';

const WEST = ['BRITANNIA', 'GALLIA', 'HISPANIA', 'ITALIA', 'ILLYRIA', 'AFRICA'], EAST = ['THRACIA', 'MACEDONIA', 'DACIA', 'ASIA', 'PONTUS', 'ORIENTIS', 'AEGYPTUS'];
/** A year with these provinces free (legions in each) and all the others of the empire lost. */
function world(year: number, legions: Record<string, number>, set: (s: GameState) => void = () => {}): GameState {
  const s = stateWith();
  beginHistory(s);
  for (const n of [...WEST, ...EAST]) Object.assign(s.provinces[P[n]], { mob: legions[n] ?? 0, stat: 0 });
  Object.assign(s, { year, commander: true, phase: 'combat' });
  set(s);
  return s;
}
const east = Object.fromEntries(EAST.map((n) => [n, 4]));
/** As it really went, more or less: the West has lost or shares what it had lost or shared by then. */
const real = (year: number) => world(year, { ...east, ITALIA: 4, GALLIA: 4, ...(year <= 470 ? { HISPANIA: 4 } : {}), ILLYRIA: 4, ...(year <= 410 ? { BRITANNIA: 3 } : {}), ...(year <= 435 ? { AFRICA: 4 } : {}) }, (s) => {
  if (year > 410) for (const n of ['GALLIA', 'HISPANIA', 'ILLYRIA'] as const) s.provinces[P[n]].tribes[T.BURGUNDII] = 3;
});
const plan = (s: GameState) => calendar(s, worldOf(s));
const who = (s: GameState, people: string, to: string) => plan(s).assaults.filter((a) => a.people === people && a.to === to).map((a) => Math.round(a.horde ? a.force * HISTORY.engaged[to] : a.force));
const beaten = (list: [string, string, number, boolean?][]) => (s: GameState) => { s.beaten = list.map(([people, province, year, open]) => ({ people, province, year, ...(open && { open }) })); };

describe('what if', () => {
  it('who follows the real history meets the real calendar', () => {
    for (let year = 395; year <= 475; year += 5) {
      const p = plan(real(year));
      expect(p.dominoes, `${year}`).toEqual([]);
      expect(p.assaults.filter((a) => WHAT_IF.includes(a)), `${year}`).toEqual([]);
    }
  });

  it('every domino changes assaults that exist, and names real places', () => {
    for (const d of DOMINOES) {
      for (const y of d.hits.years) expect(ASSAULTS.some((a) => a.people === d.hits.people && a.to === d.hits.to && a.years.includes(y)), `${d.id} ${y}`).toBe(true);
      if (d.instead?.to) expect(P[d.instead.to]).toBeLessThan(13);
    }
    for (const a of WHAT_IF) expect(P[a.to], a.to).toBeLessThan(13);
    expect(new Set(DOMINOES.map((d) => d.id)).size).toBe(DOMINOES.length);
  });

  it('Britain held: Saxons from the sea, unless Frisia is Roman; lost, they settle', () => {
    expect(who(world(440, { BRITANNIA: 4 }), 'SAXONES', 'BRITANNIA')).toEqual([22]);
    expect(who(world(440, { BRITANNIA: 4, FRISIA: 3 }, (s) => { s.provinces[P.FRISIA].mob = 3; }), 'SAXONES', 'BRITANNIA')).toEqual([]);
    expect(who(world(440, {}), 'SAXONES', 'BRITANNIA')).toEqual([25]);
  });

  it('Africa held: no Vandals in Italy, they turn on Spain in 460', () => {
    const w = (year: number) => world(year, { ITALIA: 4, AFRICA: 4, HISPANIA: 4 });
    for (const y of [440, 455, 460, 465]) expect(who(w(y), 'VANDALI', 'ITALIA'), `${y}`).toEqual([]);
    expect(who(w(460), 'VANDALI', 'HISPANIA')).toEqual([16]);
    expect(who(world(455, { ITALIA: 4 }), 'VANDALI', 'ITALIA')).toEqual([17]);
  });

  it('Alaric destroyed twice in the open: no Goths in the West, more Vandals in Africa', () => {
    const open = beaten([['VISIGOTHI', 'ITALIA', 400, true], ['VISIGOTHI', 'ITALIA', 405, true]]), walls = beaten([['VISIGOTHI', 'ITALIA', 400, true], ['VISIGOTHI', 'ITALIA', 405]]);
    for (const [y, to] of [[410, 'GALLIA'], [415, 'HISPANIA'], [425, 'GALLIA'], [460, 'GALLIA'], [470, 'HISPANIA'], [475, 'GALLIA'], [475, 'HISPANIA']] as const) {
      const held = { ITALIA: 4, GALLIA: 4, HISPANIA: 4 };
      expect(who(world(y, held, open), 'VISIGOTHI', to), `${y}`).toEqual([]);
    }
    expect(who(world(410, { GALLIA: 4 }, walls), 'VISIGOTHI', 'GALLIA')).toHaveLength(1);
    expect(who(world(430, { AFRICA: 4 }, open), 'VANDALI', 'AFRICA')).toEqual([68]);
    expect(who(world(430, { AFRICA: 4 }, walls), 'VANDALI', 'AFRICA')).toEqual([54]);
  });

  it('Attila beaten in all the Balkans: he never comes west, his Goths come early', () => {
    const s = world(450, { ITALIA: 4, GALLIA: 4, ILLYRIA: 4 }, beaten([['HUNNI', 'ILLYRIA', 440], ['HUNNI', 'DACIA', 440], ['HUNNI', 'THRACIA', 445], ['HUNNI', 'MACEDONIA', 445]]));
    expect([who(s, 'HUNNI', 'GALLIA'), who(s, 'HUNNI', 'ITALIA'), who(s, 'OSTRAGOTHI', 'ILLYRIA')]).toEqual([[], [], [16]]);
    expect(who(world(450, { GALLIA: 4 }), 'HUNNI', 'GALLIA')).toEqual([22]);
    expect(who(world(450, {}), 'HUNNI', 'GALLIA')).toEqual([17]);
  });

  it('Odoacer finds few followers only if Africa pays a strong army', () => {
    expect(who(world(475, { ITALIA: 8, AFRICA: 3 }), 'OSTRAGOTHI', 'ITALIA')).toEqual([10]);
    expect(who(world(475, { ITALIA: 7, AFRICA: 3 }), 'OSTRAGOTHI', 'ITALIA')).toEqual([28]);
    expect(who(world(475, { ITALIA: 8 }), 'OSTRAGOTHI', 'ITALIA')).toEqual([28]);
  });

  it('the army far from Italy: Alaric comes with everybody', () => {
    expect(who(world(405, { ITALIA: 2, BRITANNIA: 9 }), 'VISIGOTHI', 'ITALIA')).toEqual([18]);
    expect(who(world(405, { ITALIA: 3 }), 'VISIGOTHI', 'ITALIA')).toEqual([8]);
  });

  it('a domino is told once, then goes on silently', () => {
    const s = world(455, { ITALIA: 4, AFRICA: 4 }), first: GameEvent[] = [], second: GameEvent[] = [];
    historicalAssaults(s, { next: () => 0.5 }, first);
    expect(first).toContainEqual({ type: 'domino', id: 'africa-mare' });
    expect(describeEvents(first, 455, new Set()).some((l) => l.text.includes('Cartagine'))).toBe(true);
    for (const f of ['tribes'] as const) s.provinces[P.AFRICA][f].fill(0);
    s.year = 465;
    historicalAssaults(s, { next: () => 0.99 }, second);
    expect(second.some((e) => e.type === 'domino' && e.id === 'africa-mare')).toBe(false);
    expect(s.dominoes).toEqual([{ id: 'africa-mare', year: 455 }]);
  });

  it('the panel says why they come', () => {
    const s = world(440, { BRITANNIA: 4 });
    historicalAssaults(s, { next: () => 0.5 }, []);
    expect(tidings(s, P.BRITANNIA).whatIf).toContain('410');
    expect(tidings(real(405), P.BRITANNIA).whatIf).toBeUndefined();
  });

  it('remembers who was wiped out, and where', () => {
    const before = world(405, { ITALIA: 4 }, (s) => { s.provinces[P.ITALIA].tribes[T.VISIGOTHI] = 5; }), after = structuredClone(before);
    recordBeaten(after, before, P.ITALIA, 'lost');
    expect(after.beaten).toBeUndefined();
    recordBeaten(after, before, P.ITALIA, 'won', true);
    expect(after.beaten).toEqual([{ people: 'VISIGOTHI', province: 'ITALIA', year: 405, open: true }]);
  });
});

describe('talks after 455', () => {
  const guests = (year: number, at: string, people: string, legions = 4) => world(year, { ITALIA: 4, [at]: legions }, (s) => { s.provinces[P[at]].tribes[T[people]] = 16; s.provinces[P[at]].savings = 60; });
  const offers = (year: number, at: string, people: string) => openOffers(guests(year, at, people), P[at], peopleId(people as never));

  it('each people its own', () => {
    expect(offers(470, 'ITALIA', 'OSTRAGOTHI')).toEqual(['pass']);
    expect(offers(475, 'ITALIA', 'OSTRAGOTHI')).toEqual(['foedus']);
    expect(offers(405, 'ITALIA', 'OSTRAGOTHI')).toEqual(['huns']);
    expect(offers(455, 'ITALIA', 'VANDALI')).toEqual([]);
    expect(offers(465, 'THRACIA', 'HUNNI')).toEqual(['market']);
    expect(offers(475, 'THRACIA', 'OSTRAGOTHI')).toEqual(['office']);
    expect(offers(455, 'ILLYRIA', 'OSTRAGOTHI')).toEqual(['annual']);
    expect(offers(455, 'AFRICA', 'VANDALI')).toEqual(['market']);
  });

  it('Saxons settled in Britain keep quiet under three legions', () => {
    const pact = { province: P.BRITANNIA, foe: peopleId('SAXONES'), kind: 'foedus' as const, until: 9999, price: 0, size: 16, risk: 25, guard: 3 };
    expect([3, 2].map((n) => revoltRisk(guests(455, 'BRITANNIA', 'SAXONES', n), pact))).toEqual([5, 30]);
  });

  it('land to Odoacer: the empire keeps its name until 480, whatever else it holds', () => {
    const s = world(475, { ...east, ITALIA: 4, GALLIA: 4, AFRICA: 4 }, (x) => { x.provinces[P.ITALIA].tribes[T.OSTRAGOTHI] = 28; });
    expect(evaluateGame(s).fall!.year).toBeGreaterThan(480);
    s.pacts = [{ province: P.ITALIA, foe: peopleId('OSTRAGOTHI'), kind: 'foedus', until: 9999, price: 0, size: 28 }];
    expect(evaluateGame(s)).toMatchObject({ outcome: 'HISTORIC RESULT', fall: { year: 480 } });
  });
});
