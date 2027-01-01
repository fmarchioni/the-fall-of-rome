import { describe, expect, it } from 'vitest';
import { fallsOf, scenario } from '../src/core/scenario';
import { createInitialState, isRoman } from '../src/core/state';
import { PROVINCES } from '../src/data/provinces';
import esempio from '../src/theend/esempio.json';
import esempioPeggio from '../src/theend/esempio-peggio.json';
import { bilancio } from '../src/theend/bilancio';
import { disfatta, racconta, type Partita, type Racconto } from '../src/theend/racconto';

const id = (n: string) => PROVINCES.findIndex((p) => p.name === n);
function partita(legioni: Record<string, number>, altro: Partial<Partita> = {}): Partita {
  const state = createInitialState(1);
  state.year = 450;
  for (const p of state.provinces) Object.assign(p, { mob: 0, stat: 0, cav: 0, aux: 0, armenii: 0, persii: 0, tribes: p.tribes.map(() => 0) });
  for (const [n, k] of Object.entries(legioni)) state.provinces[id(n)].stat = k;
  return { state, ...altro };
}
const testo = (r: Racconto) => JSON.stringify(r);

describe('le parole del finale (theend.html)', () => {
  const media = esempio as unknown as Partita;
  it('la partita di esempio: Occidente fino al 482, ultima l’Illyria, Oriente fino al 1453', () => {
    const r = racconta(media);
    expect(r.occidente.at(-1)!.testo).toBe('482');
    expect(r.ultima.at(-1)!.testo).toBe('l’Illyria');
    expect(r.imprese.map((x) => x.testo)).toEqual(['In questa storia sei riuscito a', 'salvare l’Italia', 'contesa, ma nel 476 ancora romana', 'chiudere il Reno', 'che i Vandali passarono nel 406']);
    expect(r.rovesci.map((x) => x.testo)).toEqual(['Ma hai perduto', 'l’Hispania', 'nel 435, 38 anni prima che nella storia']);
    expect(r.esito).toBe('meglio');
    expect(r.tua.at(-1)!.testo).toBe('6 anni di più');
    expect(r.cadute.at(-1)).toEqual({ province: id('THRACIA'), year: 1453, ovest: false });
  });
  it('ogni provincia romana cade una volta, l’ultima nell’anno della sua parte d’impero', () => {
    const s = media.state, { west, east } = scenario(s);
    expect(racconta(media).cadute.map((c) => c.province).sort((a, b) => a - b)).toEqual(s.provinces.flatMap((p, i) => (isRoman(p) ? [i] : [])));
    for (const p of [...west, east!]) {
      const f = fallsOf(s, p);
      expect(f.at(-1)!.year).toBe(p.year);
      expect(f.every((x, i) => !i || x.year >= f[i - 1].year)).toBe(true);
    }
  });
  it('se cade l’Italia lo dice, con l’anno', () => {
    const p = partita({ GALLIA: 6, THRACIA: 9, ASIA: 12 });
    Object.assign(p.state, { history: true, year: 420 });
    const r = racconta(p);
    expect(r.inizio.map((x) => x.testo)).toEqual(['Anno del Signore', '420', 'L’Italia è caduta.']);
    expect(r.tua.at(-1)!.testo).toBe('420');
    expect(testo(r)).not.toMatch(/undefined|NaN|Infinity|:null/);
  });
  it('il bilancio: conquiste e province tenute contro la storia, perdite che la storia non ebbe', () => {
    const p = partita({ ITALIA: 6, AFRICA: 6, ARMENIA: 3, THRACIA: 5 });
    Object.assign(p.state, { history: true, year: 475, conquests: [{ province: id('ARMENIA'), from: 425, to: 475 }], annals: { feats: [], lost: PROVINCES.slice(0, 13).filter((x) => !['ITALIA', 'AFRICA', 'THRACIA'].includes(x.name)).map((x) => ({ province: x.id, year: x.name === 'BRITANNIA' ? 410 : 470 })) } });
    const b = bilancio(p.state);
    expect(b.imprese.map((x) => x.testo)).toEqual(['tenere l’Africa', 'conquistare l’Armenia']);
    expect(b.rovesci.map((x) => x.testo)).toEqual(['l’Aegyptus', 'l’Asia']);
    expect(b.comeAllora.map((i) => PROVINCES[i].name).sort()).toEqual(['BRITANNIA', 'GALLIA', 'HISPANIA']);
  });
  it('una vittoria contro le previsioni si ricorda, se la provincia non cade poco dopo', () => {
    const p = partita({ ITALIA: 6, PONTUS: 2 }), feats = [{ province: id('PONTUS'), year: 440, ratio: 0.6, against: [] }];
    Object.assign(p.state, { history: true, year: 475, annals: { feats, lost: [] } });
    expect(bilancio(p.state).imprese.map((x) => x.testo)).toContain('vincere in Pontus');
    p.state.annals!.lost.push({ province: id('PONTUS'), year: 445, back: 460 });
    expect(bilancio(p.state).imprese.map((x) => x.testo)).not.toContain('vincere in Pontus');
  });
  it('sceglie il filmato secondo l’esito', () => {
    const p = partita({ GALLIA: 6 });
    Object.assign(p.state, { history: true, year: 455 });
    expect(racconta(p).esito).toBe('peggio');
    Object.assign(p.state, { year: 475, result: { outcome: 'HISTORIC RESULT' } });
    expect(racconta(p).esito).toBe('simile');
  });
  it('la disfatta: quanto prima della storia, e un’impresa da ricordare', () => {
    const p = esempioPeggio as unknown as Partita, d = disfatta(p, racconta(p)), righe = (x: { testo: string }[]) => x.map((y) => y.testo);
    expect(racconta(p).esito).toBe('peggio');
    expect(righe(d.data)).toEqual(['Anno del Signore', '460']);
    expect(righe(d.stato)).toEqual(['L’Italia è caduta.']);
    expect(righe(d.anticipo)).toEqual(['Nella storia vera resistette altri', '16 anni']);
    for (const c of [partita({}), partita({ ITALIA: 1 })]) expect(JSON.stringify(disfatta(c, racconta(c)))).not.toMatch(/undefined|NaN|Infinity|:null/);
  });
  it('regge anche le storie estreme', () => {
    const casi = [partita({}), partita({ ITALIA: 12 }), partita({ BRITANNIA: 1 }), partita({ ASIA: 5 }), partita({ ITALIA: 12, ARMENIA: 3 }), partita(Object.fromEntries(PROVINCES.slice(0, 13).map((p) => [p.name, 10])))];
    for (const c of casi) expect(testo(racconta(c))).not.toMatch(/undefined|NaN|Infinity|:null/);
    expect(racconta(casi[0]).restano.at(-1)!.testo).toBe('più nulla');
    expect(racconta(casi[2]).ultima.map((x) => x.testo)).toEqual(['Sola, fino alla fine:', 'la Britannia']);
    expect(racconta(casi[5]).fineOvest.testo).toContain('intero');
  });
});
