import { describe, expect, it } from 'vitest';
import { FALL_OF_EAST, WEST, scenario } from '../src/core/scenario';
import { createInitialState, type GameState } from '../src/core/state';
import { PROVINCES } from '../src/data/provinces';

const id = (n: string) => PROVINCES.findIndex((p) => p.name === n);
/** Only these provinces are Roman, with these legions, and no foreigner is left inside. */
function world(legions: Record<string, number>): GameState {
  const s = createInitialState(1);
  s.year = 450;
  for (const p of s.provinces) Object.assign(p, { mob: 0, stat: 0, cav: 0, aux: 0, armenii: 0, persii: 0, tribes: p.tribes.map(() => 0) });
  for (const [n, k] of Object.entries(legions)) s.provinces[id(n)].stat = k;
  return s;
}
const EASTERN = { THRACIA: 9, MACEDONIA: 10, DACIA: 7, PONTUS: 10, ASIA: 12, ORIENTIS: 7, AEGYPTUS: 10 };

describe('scenario after 450 (R-34)', () => {
  it('Italy alone with its usual legions falls about 476', () => {
    expect(Math.abs(scenario(world({ ITALIA: 12 })).west[0].year - 476)).toBeLessThanOrEqual(1);
  });
  it('the same legions gathered in one place make it last longer', () => {
    const spread = scenario(world({ ITALIA: 6, GALLIA: 6 })), gathered = scenario(world({ AFRICA: 12 }));
    expect(gathered.west[0].year).toBeGreaterThan(spread.west[0].year);
    expect(scenario(world({ GALLIA: 24 })).west[0].year).toBeGreaterThan(scenario(world({ GALLIA: 12 })).west[0].year);
  });
  it('provinces that do not border are separate pieces, the longest-lived first', () => {
    const { west } = scenario(world({ BRITANNIA: 5, AFRICA: 8, HISPANIA: 10 }));
    expect(west.map((p) => p.provinces.map((i) => PROVINCES[i].name).sort())).toEqual([['AFRICA', 'HISPANIA'], ['BRITANNIA']]);
  });
  it('foreigners inside shorten it, and the West is then not whole', () => {
    const s = world({ ITALIA: 12, GALLIA: 12, BRITANNIA: 5, HISPANIA: 10, ILLYRIA: 8, AFRICA: 8 }), free = scenario(s);
    expect(free.wholeWest).toBe(true);
    expect(free.west[0].provinces).toHaveLength(WEST.length);
    s.provinces[id('GALLIA')].tribes[0] = 10;
    const { wholeWest, west } = scenario(s);
    expect(wholeWest).toBe(false);
    expect(west[0].year).toBeLessThan(free.west[0].year);
  });
  it('the East lives to 1453 only with Constantinople and Asia', () => {
    expect(scenario(world(EASTERN)).east!.year).toBe(FALL_OF_EAST);
    const { THRACIA: _, ...rest } = EASTERN;
    expect(scenario(world(rest)).east!.year).toBeLessThan(700);
    expect(scenario(world({ ITALIA: 3 })).east).toBeUndefined();
  });
});
