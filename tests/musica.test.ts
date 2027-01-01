/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import testo from '../musica/musica.js?raw';
import { leggiConfig, salita, sfuma } from '../src/musica';

describe('Musica', () => {
  it('la configurazione è valida e i brani elencati esistono', () => {
    const w: { MUSICA?: unknown } = {};
    new Function('window', testo)(w);
    const c = leggiConfig(w.MUSICA);
    expect(c.campagna.length).toBeGreaterThan(0);
    expect(c.battaglia.length).toBeGreaterThan(0);
    const file = Object.keys(import.meta.glob('../musica/*.mp3', { query: '?url' }));
    expect(c.guerra).toEqual(['war.mp3']);
    expect(c.attesa).toEqual({ 'Vanguard_of_the_Fallen.mp3': 38 });
    for (const f of Object.keys(c.attesa)) expect(c.battaglia).toContain(f);
    for (const f of [...c.campagna, ...c.guerra, ...c.battaglia, ...c.prova.preparazione, ...c.prova.battaglia, ...c.prova.picco, ...c.prova.avvio]) expect(file).toContain(`../musica/${f}`);
  });
  it('voci mancanti o sbagliate non rompono il gioco', () => {
    expect(leggiConfig(undefined)).toMatchObject({ campagna: [], guerra: [], battaglia: [], attesa: {}, dissolvenza: 2.5 });
    expect(leggiConfig({ attesa: { 'a.mp3': 38, 'b.mp3': 'x', 'c.mp3': -1 } }).attesa).toEqual({ 'a.mp3': 38 });
    expect(leggiConfig({ campagna: ['a.mp3', 3, ''], volumeCampagna: 9, dissolvenza: 'x' })).toMatchObject({ campagna: ['a.mp3'], volumeCampagna: 1, dissolvenza: 2.5 });
  });
  it('al picco la musica sale poco per volta, senza scatti', () => {
    const v = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((t) => salita(t, 0.3, 10));
    expect(v[0]).toBeCloseTo(0.3);
    expect(v[10]).toBe(1);
    expect(v[11]).toBe(1);
    for (let i = 1; i <= 10; i++) { expect(v[i]).toBeGreaterThan(v[i - 1]); expect(v[i] / v[i - 1]).toBeLessThan(1.15); }
  });
  it('la dissolvenza sale e scende nel tempo dato, senza uscire da 0-1', () => {
    let q = 0;
    for (let i = 0; i < 25; i++) q = sfuma(q, true, 0.1, 2.5);
    expect(q).toBeCloseTo(1);
    expect(sfuma(0.99, true, 1, 2.5)).toBe(1);
    expect(sfuma(0.01, false, 1, 2.5)).toBe(0);
    expect(sfuma(0, true, 0.1, 0)).toBe(1);
  });
});
