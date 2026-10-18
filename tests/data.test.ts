// docs/test-cases.md §A
import { describe, expect, it } from 'vitest';
import { PROVINCES, findNeighbourByPrefix } from '../src/data/provinces';
import { createInitialState, isRoman } from '../src/core/state';
import { P, T } from './helpers';

describe('TC-A1 initial Roman provinces (confirmed by the turn-1 status screenshot)', () => {
  const expected: [string, number, number][] = [
    ['ITALIA', 25, 8], ['GALLIA', 25, 8], ['BRITANNIA', 10, 3], ['HISPANIA', 20, 6], ['ILLYRIA', 15, 5],
    ['AFRICA', 15, 5], ['PONTUS', 20, 6], ['ASIA', 25, 8], ['THRACIA', 25, 8], ['MACEDONIA', 20, 6],
    ['DACIA', 15, 5], ['ORIENTIS', 15, 5], ['AEGYPTUS', 20, 6],
  ];
  const s = createInitialState(1);
  it.each(expected)('%s: income %i, %i mobile legions, 0 static', (name, income, mob) => {
    const id = P[name];
    expect(PROVINCES[id].income).toBe(income);
    expect(s.provinces[id].mob).toBe(mob);
    expect(s.provinces[id].stat).toBe(0);
  });
  it('provinces 13–25 are not Roman', () => {
    for (let i = 13; i < 26; i++) expect(isRoman(s.provinces[i])).toBe(false);
  });
});

describe('TC-A2 initial enemies', () => {
  const s = createInitialState(1);
  it.each([
    ['HIBERNIA', 'SCOTI', 50], ['CALEDONIA', 'PICTI', 50], ['PHAZANIA', 'BERBERI', 50],
    ['FRISIA', 'SAXONES', 100], ['HELVETIA', 'ALLEMANI', 150], ['GERMANIA', 'VANDALI', 300],
    ['MORAVIA', 'BURGUNDII', 150], ['MOESIA', 'VISIGOTHI', 200], ['BOSPORUS', 'OSTRAGOTHI', 200],
    ['SARMATIA', 'HUNNI', 300], ['ARABIA', 'ARABI', 50],
  ] as const)('%s holds %s %i', (prov, tribe, n) => {
    expect(s.provinces[P[prov]].tribes[T[tribe]]).toBe(n);
  });
  it('armies and money', () => {
    expect(s.provinces[P.ARMENIA].armenii).toBe(5);
    expect(s.provinces[P.PERSIA].persii).toBe(15);
    const total = s.provinces.reduce(
      (a, p) => a + p.armenii + p.persii + p.armeniiMoney + p.persiiMoney + p.savings, 0);
    expect(total).toBe(20);
  });
});

describe('TC-A3 map graph', () => {
  it('has 26 provinces with 7 slots each', () => {
    expect(PROVINCES).toHaveLength(26);
    for (const p of PROVINCES) expect(p.slots).toHaveLength(7);
  });
  it('is symmetric and has no self-loops', () => {
    for (const p of PROVINCES) {
      expect(p.neighbours).not.toContain(p.id);
      for (const n of p.neighbours) expect(PROVINCES[n].neighbours).toContain(p.id);
    }
  });
  it('3-letter prefixes are unique among each province\'s neighbours (and globally)', () => {
    const prefixes = PROVINCES.map((p) => p.name.slice(0, 3));
    expect(new Set(prefixes).size).toBe(26);
    expect(findNeighbourByPrefix(P.ITALIA, 'gal')).toBe(P.GALLIA);
    expect(findNeighbourByPrefix(P.ITALIA, 'PERSIA')).toBeUndefined();
  });
  it('a few adjacencies read from L9060–9085', () => {
    expect([...PROVINCES[P.ITALIA].neighbours].sort()).toEqual([P.GALLIA, P.ILLYRIA, P.AFRICA, P.MACEDONIA].sort());
    expect(PROVINCES[P.PHAZANIA].neighbours).toEqual([P.AFRICA]);
    expect(PROVINCES[P.GERMANIA].neighbours).toContain(P.SARMATIA);
  });
});
