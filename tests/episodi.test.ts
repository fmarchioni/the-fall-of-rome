// Leaders and key moments told before a battle (src/data/episodes.ts, src/ui/episodes.ts).
import { describe, expect, it } from 'vitest';
import { beginHistory, historicalAssaults, peopleId } from '../src/core/assaults';
import { setFoeCount } from '../src/core/pacts';
import type { GameState } from '../src/core/state';
import { EPISODES } from '../src/data/episodes';
import { ASSAULTS } from '../src/data/history';
import { tidings } from '../src/ui/episodes';
import { P, stateWith } from './helpers';

function turn(year: number): GameState {
  const s = Object.assign(stateWith({ [P.GALLIA]: { mob: 4 }, [P.ITALIA]: { mob: 4 }, [P.HISPANIA]: { mob: 4 } }), { commander: true, phase: 'combat' as const });
  beginHistory(s);
  s.year = year;
  historicalAssaults(s, { next: () => 0.5 }, []);
  return s;
}

describe('historical episodes', () => {
  it('every episode is an assault of the calendar, with a known leader', () => {
    for (const e of EPISODES) expect(ASSAULTS.some((a) => a.people === e.people && a.to === e.to && a.years.includes(e.year) && a.who), `${e.year} ${e.to}`).toBe(true);
  });

  it('451: Attila at the Catalaunian Plains', () => {
    const s = turn(450), t = tidings(s, P.GALLIA);
    expect(t.coming).toContain('Gli Unni guidati da Attila stanno arrivando in Gallia.');
    expect(t.question).toMatch(/^Vuoi intercettare .+ ai Campi Catalaunici\?$/);
    expect(t.stories[0]).toContain('Ezio');
    // Dead, or at peace: nothing to tell.
    setFoeCount(s.provinces[P.GALLIA], peopleId('HUNNI'), 0);
    expect(tidings(s, P.GALLIA)).toEqual({ coming: [], stories: [], question: 'Vuoi intercettarli in campo aperto?' });
  });

  it('peoples that stand for others get their real name', () => {
    expect(tidings(turn(475), P.ITALIA).coming).toEqual(['I federati d’Italia guidati da Odoacre stanno arrivando in Italia.']);
    expect(tidings(turn(440), P.HISPANIA).coming).toEqual(['Gli Svevi guidati da Rechila stanno arrivando in Hispania.']);
  });

  it('two stories in the same year come in the order they happened', () => {
    const t = tidings(turn(405), P.ITALIA);
    expect(t.stories.map((x) => /\d{3}/.exec(x)![0])).toEqual(['406', '410']);
    expect(t.coming[0]).toContain('Radagaiso');
  });

  it('nothing for saves without arrivals', () => {
    const s = turn(450);
    delete s.arrivals;
    expect(tidings(s, P.GALLIA).coming).toEqual([]);
  });
});
