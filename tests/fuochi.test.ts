import { describe, expect, it } from 'vitest';
import { Fuochi, FUOCHI, infuocata } from '../src/battaglia/fuochi';
import { MURO_X, type Battaglia, type Proiettile } from '../src/battaglia/sim';

const freccia = (x1: number, a: number, piu: Partial<Proiettile> = {}): Proiettile => ({ arma: 'freccia', x0: 0, y0: 0, x1, y1: 0, da: a - 1, a, lato: 'nemici', bersaglio: 0, danno: 0, ...piu });
const scena = (tiri: Proiettile[]) => ({ difende: 'romani', tiri, omini: [{}, { sopra: 0 }], tratti: [{ hp: 10 }], torri: [{ x: MURO_X, y: 20, hp: 10 }] }) as unknown as Battaglia;

describe('frecce incendiarie', () => {
  it('le tira solo chi assedia: non chi difende, e nessuno in campo aperto', () => {
    expect(infuocata({ difende: 'romani' }, { arma: 'freccia', lato: 'nemici' })).toBe(true);
    expect(infuocata({ difende: 'romani' }, { arma: 'freccia', lato: 'romani' })).toBe(false);
    expect(infuocata({}, { arma: 'freccia', lato: 'romani' })).toBe(false);
    expect(infuocata({}, { arma: 'pietra', lato: 'nemici' })).toBe(false);
  });
  it('a terra nasce all’arrivo, anche se il motore ha già tolto la freccia, e si spegne dopo pochi secondi', () => {
    const f = new Fuochi(), b = scena([freccia(100, 2)]);
    f.aggiorna(b, 1.5);
    expect(f.fiamme).toHaveLength(0);
    b.tiri = [];
    f.aggiorna(b, 2.1);
    expect(f.fiamme).toMatchObject([{ x: 100 }]);
    f.aggiorna(b, 2 + FUOCHI.terra[0] - 0.1);
    expect(f.fiamme).toHaveLength(1);
    f.aggiorna(b, 2.1 + FUOCHI.terra[1] + FUOCHI.spegne);
    expect(f.fiamme).toHaveLength(0);
  });
  it('le frecce vicine ravvivano la stessa fiamma', () => {
    const f = new Fuochi();
    f.aggiorna(scena([freccia(0, 1), freccia(5, 1)]), 2);
    expect(f.fiamme).toHaveLength(1);
  });
  it('su mura e torri resta accesa finché sono in piedi', () => {
    const f = new Fuochi(), b = scena(Array.from({ length: 12 }, () => freccia(MURO_X, 1, { bersaglio: 1 })));
    b.tiri.push(freccia(MURO_X, 1, { bersaglio: 1, danno: 5 }));
    f.aggiorna(b, 2);
    b.tiri = [];
    f.aggiorna(b, 500);
    expect(new Set(f.fiamme.map((x) => x.su?.che))).toEqual(new Set(['cammino', 'tratto', 'torre']));
    b.torri[0].hp = 0;
    f.aggiorna(b, 501);
    expect(new Set(f.fiamme.map((x) => x.su?.che))).toEqual(new Set(['cammino', 'tratto']));
    b.tratti[0].hp = 0;
    f.aggiorna(b, 502);
    expect(f.fiamme).toHaveLength(0);
  });
});
