import { describe, expect, it } from 'vitest';
import { FOGLI } from '../src/battaglia/aoeManifest';
import { COMANDANTE, FAZIONI, messaggeroDi, ROMANI } from '../src/battaglia/dati';
import { SOLDATI } from '../src/battaglia/soldatiManifest';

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
