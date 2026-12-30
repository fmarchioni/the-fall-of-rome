import { describe, expect, it } from 'vitest';
import { nuovaBattaglia, passo } from '../src/battaglia/sim';
import { alterna, livelli, variaGrido, URLA_ATTESA } from '../src/battaglia/suoni';

const nuova = (cav: number) => nuovaBattaglia({ scenario: 'campo', fazione: 'visigothi', nemici: 40, romani: { mob: 20, stat: 0, aux: 8, cav }, seme: 7 }, { romani: true, nemici: true });

describe('suoni continui della battaglia', () => {
  it('le urla partono a volume medio, arrivano al massimo nello scontro e tacciono alla fine', () => {
    const b = nuova(6);
    expect(livelli(b).urla).toBe(URLA_ATTESA);
    let urla = 0, marcia = 0, cavalli = 0;
    while (!b.esito && b.t < 300) {
      passo(b);
      const l = livelli(b);
      for (const v of Object.values(l)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
      urla = Math.max(urla, l.urla); marcia = Math.max(marcia, l.marcia); cavalli = Math.max(cavalli, l.cavalli);
    }
    expect(urla).toBe(1);
    expect(marcia).toBeGreaterThan(0.7);
    expect(cavalli).toBeGreaterThan(0.5);
    expect(livelli(b)).toEqual({ marcia: 0, cavalli: 0, urla: 0 });
  });

  it('ogni grido è diverso e resta dentro il file', () => {
    const l = Array.from({ length: 200 }, () => variaGrido());
    expect(new Set(l.map((v) => v.tono.toFixed(3))).size).toBeGreaterThan(50);
    for (const v of l) { expect(v.a).toBeLessThan(2); expect(v.a - v.da).toBeGreaterThan(0.5); expect(v.sfuma).toBeLessThan(v.a - v.da); expect(v.volume).toBeLessThanOrEqual(1); }
  });

  it('i colpi alternano tutti i file senza ripetersi di fila', () => {
    const visti = new Set<number>();
    for (let i = 0, k: number | undefined; i < 200; i++) { const n = alterna(3, k); expect(n).not.toBe(k); visti.add(n); k = n; }
    expect([...visti].sort()).toEqual([0, 1, 2]);
    expect(alterna(1, 0)).toBe(0);
  });

  it('chi sta fermo non marcia', () => {
    const b = nuova(6);
    for (const o of b.omini) o.azione = 'fermo';
    expect(livelli(b)).toMatchObject({ marcia: 0, cavalli: 0 });
  });
});
