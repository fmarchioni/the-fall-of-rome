// What the game remembers for the finale (src/core/annals.ts).
import { describe, expect, it } from 'vitest';
import { battleNote, recordBattle, recordLosses } from '../src/core/annals';
import type { GameState } from '../src/core/state';
import { P, stateWith, tribes } from './helpers';

const gaul = (mob: number, year = 450): GameState => Object.assign(stateWith({ [P.GALLIA]: { mob, tribes: tribes({ HUNNI: 17 }) } }), { commander: true, history: true, phase: 'combat' as const, province: P.GALLIA, year, arrivals: [{ people: 'HUNNI' as const, to: 'GALLIA', who: 'Attila' }] });

describe('annals', () => {
  it('a victory over a known leader is kept, a defeat is not', () => {
    const s = gaul(20);
    recordBattle(s, battleNote(s, P.GALLIA), 'lost');
    expect(s.annals).toBeUndefined();
    recordBattle(s, battleNote(s, P.GALLIA), 'won');
    expect(s.annals!.feats).toMatchObject([{ province: P.GALLIA, year: 450, against: [{ people: 'HUNNI', who: 'Attila' }] }]);
  });
  it('so is one against the odds, with nobody famous; an easy one is not', () => {
    for (const [mob, kept] of [[1, 1], [40, 0]] as const) {
      const s = Object.assign(gaul(mob), { arrivals: [] });
      recordBattle(s, battleNote(s, P.GALLIA), 'won');
      expect(s.annals?.feats.length ?? 0).toBe(kept);
    }
  });
  it('losses with their year, and the year they were retaken', () => {
    const s = gaul(0, 430);
    recordLosses(s);
    s.year = 435;
    s.provinces[P.GALLIA].mob = 2;
    recordLosses(s);
    expect(s.annals!.lost.find((x) => x.province === P.GALLIA)).toEqual({ province: P.GALLIA, year: 430, back: 435 });
  });
  it('classic and modern games keep nothing', () => {
    const s = Object.assign(gaul(0), { history: false });
    recordLosses(s);
    recordBattle(s, battleNote(s, P.GALLIA), 'won');
    expect(s.annals).toBeUndefined();
  });
});
