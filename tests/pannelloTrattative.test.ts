// Negotiation panel (src/ui/treaties.ts): one group per people, with the money left.
import { describe, expect, it } from 'vitest';
import { submitTreaty } from '../src/core/engine';
import { TRIBES } from '../src/data/foes';
import { foeWithArticle } from '../src/ui/text';
import { talksHtml } from '../src/ui/treaties';
import { P, stateWith, tribes } from './helpers';

const foe = (n: (typeof TRIBES)[number]) => ({ kind: 'tribe' as const, tribe: TRIBES.indexOf(n) });
const scene = (savings: number) => ({ ...stateWith({ [P.GALLIA]: { mob: 2, savings, tribes: tribes({ VANDALI: 40, VISIGOTHI: 104 }) } }), phase: 'combat' as const, province: P.GALLIA, commander: true });

describe('negotiation panel', () => {
  it('lists each people with its units, what it can pay and the money left', () => {
    const html = talksHtml(scene(2), P.GALLIA);
    for (const t of ['Vandali', '40 unità', 'Visigothi', '104 unità', 'Corrompi generale', 'Ora non paghi: ti restano 2 denari']) expect(html).toContain(t);
    expect(html).not.toMatch(/dazio/i); // out of reach: not even mentioned
    expect(html.match(/data-bribe/g)).toHaveLength(2); // one button for each people
    expect(html).not.toContain('Chi resta senza patto');
  });

  it('after a treaty that people is gone and the other stays', () => {
    expect(talksHtml(scene(6), P.GALLIA)).toContain('Ti avanzerà 1 denaro'); // 6 - 5 for the Vandals
    const r = submitTreaty(scene(6), { kind: 'tribute', foe: foe('VANDALI') });
    if (!r.ok) throw new Error(r.error);
    expect(r.state).toMatchObject({ phase: 'combat', province: P.GALLIA });
    const html = talksHtml(r.state, P.GALLIA);
    expect(html).not.toContain('Vandali');
    expect(html).toContain('Visigothi');
  });

  it('one bribe button, with − and + only for who has two coins; none when the tribute is within reach, or with no money', () => {
    const bribes = (n: number) => [...talksHtml(scene(n), P.GALLIA).matchAll(/data-bribe="(\d)" data-foe="t(\d+)"/g)].map((m) => [Number(m[1]), TRIBES[Number(m[2])]]);
    expect(bribes(0)).toEqual([]);
    expect(bribes(1).map((b) => b[0])).toEqual([1, 1]);
    expect(talksHtml(scene(1), P.GALLIA)).not.toContain('data-step');
    expect(talksHtml(scene(2), P.GALLIA).match(/data-step/g)).toHaveLength(4);
    expect(bribes(6)).toEqual([[1, 'VISIGOTHI']]); // the Vandals ask 5
    expect(bribes(13)).toEqual([]);
  });

  it('uses the right article', () => {
    expect(['VANDALI', 'SAXONES', 'SCOTI', 'HUNNI', 'ALLEMANI'].map((n) => foeWithArticle(foe(n as 'VANDALI')).split(' ')[0])).toEqual(['i', 'i', 'gli', 'gli', 'gli']);
  });
});
