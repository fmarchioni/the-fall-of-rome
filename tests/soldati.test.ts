import { describe, expect, it } from 'vitest';
import { FOGLI } from '../src/battaglia/aoeManifest';
import { batteLoScudo, COMANDANTE, FAZIONI, messaggeroDi, ROMANI, siLancia, type TipoId } from '../src/battaglia/dati';
import { OCCIDENTE } from '../src/battaglia/luoghi';
import { nuovaBattaglia, passo } from '../src/battaglia/sim';
import { SOLDATI } from '../src/battaglia/soldatiManifest';
import { WEST } from '../src/core/scenario';
import { CONQUESTS } from '../src/data/conquests';
import { PROVINCES } from '../src/data/provinces';

const AZIONI = ['walk', 'attack', 'idle', 'death'];

describe('soldati originali', () => {
  it('coprono i Romani e ogni unità di tutti i popoli, con i fotogrammi e le direzioni di AoE', () => {
    const tutti = [...Object.values(ROMANI).map((id) => [id, 'romani']), ...FAZIONI.flatMap((f) => Object.keys(f.truppe).map((id) => [id, f.id]))];
    expect(FAZIONI).toHaveLength(13);
    for (const [id, chi] of tutti) for (const a of AZIONI) expect(SOLDATI[`${id}-${a}-${chi}`], `${id}-${a}-${chi}`).toMatchObject({ n: FOGLI[`${id}-${a}`].n, dir: FOGLI[`${id}-${a}`].dir });
  });
  it('coprono la scena del messaggero', () => {
    for (const [id, chi] of [[COMANDANTE, 'comandante'], ...FAZIONI.map((f) => [messaggeroDi(f.id), f.id])]) for (const a of ['walk', 'idle']) expect(SOLDATI[`${id}-${a}-${chi}`], `${id}-${a}-${chi}`).toBeDefined();
  });
  it('i fanti d’Occidente hanno il loro scudo, nelle stesse pose di quelli d’Oriente', () => {
    for (const id of ['longsword', 'hoplite']) for (const a of [...AZIONI, 'muro', 'tetto', 'esulta']) {
      const { n, dir } = SOLDATI[`${id}-${a}-romani`];
      expect(SOLDATI[`${id}-${a}-occidente`], `${id}-${a}`).toMatchObject({ n, dir });
    }
    const conquiste = Object.entries(CONQUESTS).filter(([, c]) => c.west).map(([n]) => n);
    expect([...OCCIDENTE].sort()).toEqual([...WEST.map((i) => PROVINCES[i].name), ...conquiste].sort());
  });
  it('i fanti barbari si lanciano di corsa, Romani ed eserciti regolari no', () => {
    for (const f of FAZIONI) for (const id of Object.keys(f.truppe) as TipoId[]) expect(!!SOLDATI[`${id}-corsa-${f.id}`], `${id} ${f.id}`).toBe(siLancia(id, f.id));
    const corsi = (fazione: string) => {
      const b = nuovaBattaglia({ scenario: 'campo', fazione, nemici: 50, romani: { mob: 14, stat: 10, aux: 12, cav: 6 }, seme: 7 }, { romani: true, nemici: true }), chi = new Set<string>();
      while (!b.esito && b.t < 60) { passo(b); for (const o of b.omini) if (o.corre) chi.add(o.lato); }
      return [...chi];
    };
    expect(corsi('allemani')).toEqual(['nemici']);
    expect(corsi('persii')).toEqual([]);
  });
  it('tutti i fanti nemici sanno battere l’arma sullo scudo', () => {
    for (const f of FAZIONI) for (const id of Object.keys(f.truppe) as TipoId[]) expect(!!SOLDATI[`${id}-batte-${f.id}`], `${id} ${f.id}`).toBe(batteLoScudo(id));
  });
  it('ogni fante nemico ha il caduto senza testa, e la testa', () => {
    for (const f of FAZIONI) for (const id of Object.keys(f.truppe) as TipoId[]) for (const a of ['decapitato', 'testa']) expect(!!SOLDATI[`${id}-${a}-${f.id}`], `${id}-${a} ${f.id}`).toBe(batteLoScudo(id));
  });
  it('ogni foglio ha la sua immagine', () => {
    const file = Object.keys(import.meta.glob('../soldati-originali/*.png')).map((f) => f.slice(f.lastIndexOf('/') + 1, -4)).sort();
    expect(Object.values(SOLDATI).map((s) => s.file).sort()).toEqual(file);
  });
  it('gli strumenti che li disegnano non leggono file di Age of Empires', () => {
    const codice = Object.values(import.meta.glob('../tools/soldati/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>);
    expect(codice.length).toBeGreaterThanOrEqual(6);
    for (const c of codice) expect(/from '[^']*(aoe\/|slp)|readFileSync|readPng|\.slp|aoe-locale/i.test(c)).toBe(false);
  });
});
