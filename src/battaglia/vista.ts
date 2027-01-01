// Fluidità: fra il motore (20 passi al secondo) e lo schermo (60). Interpola le posizioni,
// smorza gli spintoni della calca ed evita che direzione e posa cambino di continuo.
// Legge lo stato e non lo cambia mai: con o senza, la battaglia è la stessa.

import { PASSO, type Battaglia, type Omino } from './sim';

export type Posa = 'fermo' | 'cammina' | 'corre' | 'colpisce' | 'morto';
export interface Visto {
  x: number;
  y: number;
  /** direzione mostrata, 0-15 (0 est, in senso orario) */
  giro: number;
  posa: Posa;
  /** strada percorsa sullo schermo: dà il passo dell'animazione */
  strada: number;
  px: number;
  py: number;
  velocita: number;
  dx: number;
  dy: number;
  giratoA: number;
}

/** Quanto in fretta l'omino mostrato raggiunge quello vero (1/s). */
const PRESA = 16;
const PARTE = 15;
const SI_FERMA = 6;
/** Sotto questa velocità chi si lancia è preso nella calca, e torna al passo. */
const CORRE = 50, RALLENTA = 32;

export class Vista {
  /** `d`: come una direzione del piano appare sullo schermo (vedute.ts). */
  constructor(private d: (dx: number, dy: number) => { x: number; y: number } = (x, y) => ({ x, y })) {}
  private giroDi(dx: number, dy: number): number {
    const q = this.d(dx, dy);
    return (Math.atan2(q.y, q.x) / (Math.PI / 8) + 16) % 16;
  }
  private v = new Map<number, Visto>();
  /** il tempo mostrato, fra gli ultimi due passi del motore */
  t = 0;

  di(o: Omino): Visto {
    let v = this.v.get(o.id);
    if (!v) {
      const giro = this.giroDi(Math.cos(o.dir), Math.sin(o.dir));
      this.v.set(o.id, (v = { x: o.x, y: o.y, giro, posa: 'fermo', strada: o.passi, px: o.x, py: o.y, velocita: 0, dx: Math.cos(o.dir), dy: Math.sin(o.dir), giratoA: -9 }));
    }
    return v;
  }

  /** Da chiamare prima di ogni passo del motore. */
  ricorda(b: Battaglia): void {
    for (const o of b.omini) {
      const v = this.di(o);
      v.px = o.x;
      v.py = o.y;
    }
  }

  /** `quota`: a che punto siamo fra l'ultimo passo e il prossimo (0-1). `dt`: secondi di battaglia dall'ultimo quadro. */
  aggiorna(b: Battaglia, quota: number, dt: number): void {
    this.t = b.t - PASSO + quota * PASSO;
    if (dt <= 0) return;
    const presa = 1 - Math.exp(-dt * PRESA), lenta = 1 - Math.exp(-dt * 8);
    for (const o of b.omini) {
      const v = this.di(o);
      const x = v.x + (v.px + (o.x - v.px) * quota - v.x) * presa, y = v.y + (v.py + (o.y - v.py) * quota - v.y) * presa;
      const fatta = Math.hypot(x - v.x, y - v.y);
      v.x = x;
      v.y = y;
      if (o.azione === 'morto') { v.posa = 'morto'; continue; }
      v.velocita += (fatta / dt - v.velocita) * lenta;
      if (o.azione === 'colpisce') v.posa = 'colpisce';
      else {
        // Cammina chi si sposta davvero: chi è bloccato nella calca sta fermo, senza marciare sul posto.
        const correva = v.posa === 'corre', andava = correva || v.posa === 'cammina';
        v.posa = v.velocita <= (andava ? SI_FERMA : PARTE) ? 'fermo' : o.corre && v.velocita > (correva ? RALLENTA : CORRE) ? 'corre' : 'cammina';
        if (v.posa !== 'fermo') v.strada += fatta;
      }
      v.dx += (Math.cos(o.dir) - v.dx) * lenta;
      v.dy += (Math.sin(o.dir) - v.dy) * lenta;
      const giro = this.giroDi(v.dx, v.dy), scarto = Math.min(Math.abs(giro - v.giro), 16 - Math.abs(giro - v.giro));
      // Si volta solo per una svolta vera (più di 1,6 sedicesimi di giro) e non di continuo.
      if (scarto > 1.6 && this.t - v.giratoA > 0.25) { v.giro = giro; v.giratoA = this.t; }
    }
  }
}
