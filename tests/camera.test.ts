import { describe, expect, it } from 'vitest';
import { Camera } from '../src/battaglia/camera';
import { VEDUTE } from '../src/battaglia/vedute';

const nuova = (s: 'campo' | 'fortino' = 'fortino') => {
  const c = new Camera(VEDUTE[s].scena, VEDUTE[s].mondo, 1.5 / VEDUTE[s].scala);
  c.misura(1600, 900);
  c.margini = { su: 50, giu: 120, sinistra: 0, destra: 0 };
  c.avanza(0);
  return c;
};
const sotto = (v: { x: number; y: number; k: number }, x: number, y: number) => [v.x + x / v.k, v.y + y / v.k];

describe('camera della battaglia', () => {
  it('zooma tenendo fermo il punto sotto il puntatore, anche durante il movimento', () => {
    const c = nuova(), prima = sotto(c.avanza(0), 1100, 300);
    c.ingrandisci(1.8, 1100, 300);
    for (let n = 0; n < 40; n++) {
      const [x, y] = sotto(c.avanza(1 / 60), 1100, 300);
      expect(x).toBeCloseTo(prima[0], 6);
      expect(y).toBeCloseTo(prima[1], 6);
    }
  });
  it('non esce mai dal mondo dipinto', () => {
    for (const s of ['campo', 'fortino'] as const) {
      const c = nuova(s), m = VEDUTE[s].mondo;
      for (const [f, px, py] of [[0.1, 9e3, 9e3], [9, -9e3, -9e3], [0.5, 9e3, -9e3], [0.01, 0, 0]]) {
        c.ingrandisci(f, 10, 890);
        c.trascina(px, py);
        const v = c.meta();
        expect(v.x).toBeGreaterThanOrEqual(m.x - 1e-6);
        expect(v.y).toBeGreaterThanOrEqual(m.y - 1e-6);
        expect(v.x + 1600 / v.k).toBeLessThanOrEqual(m.x + m.w + 1e-6);
        expect(v.y + 900 / v.k).toBeLessThanOrEqual(m.y + m.h + 1e-6);
      }
    }
  });
  it('trascinando il campo segue la mano, e dal bordo torna indietro subito', () => {
    const c = nuova();
    c.ingrandisci(2, 800, 450);
    for (let n = 0; n < 200; n++) c.avanza(0.1);
    const a = c.avanza(0);
    c.trascina(50, -30);
    const b = c.avanza(0);
    expect((a.x - b.x) * a.k).toBeCloseTo(50, 4);
    expect((a.y - b.y) * a.k).toBeCloseTo(-30, 4);
    c.trascina(1e5, 0);
    const bordo = c.meta().x;
    c.trascina(-40, 0);
    expect((c.meta().x - bordo) * a.k).toBeCloseTo(40, 4);
  });
  it('allontanandosi o azzerando torna alla veduta automatica', () => {
    const c = nuova(), auto = c.meta();
    c.ingrandisci(2, 200, 700);
    c.trascina(80, 20);
    c.azzera();
    expect(c.meta()).toEqual(auto);
    c.ingrandisci(2, 200, 700);
    c.ingrandisci(0.5, 1500, 100);
    expect(c.meta().k).toBeCloseTo(auto.k, 6);
    expect(c.meta().x).toBeCloseTo(auto.x, 4);
  });
});
