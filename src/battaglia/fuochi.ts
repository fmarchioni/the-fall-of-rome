// Le frecce incendiarie: a terra la fiamma dura pochi secondi, su mura, palizzate e torri resta accesa.
// È solo disegno: il motore non ne sa nulla, e dove si pianta una freccia che manca il bersaglio lo si decide qui.
import { MURO_X, type Battaglia, type Proiettile } from './sim';

/**
 * `terra`: secondi (da, a) di una fiamma sul terreno; `spegne`: quanto ci mette a sparire. `vicine`: una freccia che cade così
 * vicino a una fiamma (unità del piano) la ravviva invece di accenderne un'altra; `cresce`: di quanto, fino a `grande`.
 * `torre`: fin dove una freccia che manca chi è sulle mura può finire su una torre.
 */
export const FUOCHI = { terra: [4, 7], spegne: 1.5, vicine: 34, cresce: 0.12, grande: 1.5, prende: 0.4, torre: 150 };

/** Dove si pianta una freccia: un punto del piano, più uno scarto sullo schermo (`dx`, `alto`). */
export interface Meta { x: number; y: number; dx: number; alto: number; /** sul camminamento o sulla faccia esterna del tratto `k`, o su una torre */ su?: { che: 'cammino' | 'tratto' | 'torre'; k: number } }
export interface Fiamma extends Meta { da: number; misura: number; seme: number; /** quando comincia a spegnersi */ via: number }

/** Tira frecce accese solo chi assedia: non chi difende le mura, e nessuno in campo aperto. */
export const infuocata = (b: Pick<Battaglia, 'difende'>, p: Pick<Proiettile, 'arma' | 'lato'>): boolean => p.arma === 'freccia' && b.difende !== undefined && p.lato !== b.difende;

export class Fuochi {
  fiamme: Fiamma[] = [];
  private inVolo = new Map<Proiettile, Meta>();
  private conta = 0;

  /** `cammino`: altezza del camminamento sullo schermo. */
  constructor(private cammino = 58) {}

  private caso = () => (this.conta++ * 0.618) % 1;
  /** Dove va a finire una freccia accesa che vola sulle mura; quelle per chi è a terra seguono il motore. */
  meta = (p: Proiettile): Meta | undefined => { const m = this.inVolo.get(p); return m?.su ? m : undefined; };

  /** `ora` è il tempo disegnato, un po' indietro rispetto al motore: la fiamma nasce quando si vede arrivare la freccia. */
  aggiorna(b: Battaglia, ora: number): void {
    for (const p of b.tiri) if (infuocata(b, p) && !this.inVolo.has(p)) this.inVolo.set(p, this.mira(b, p));
    for (const [p, m] of this.inVolo) if (ora >= p.a) { this.inVolo.delete(p); this.accendi(b, m, p.a); }
    // Ciò che crolla si porta via le sue fiamme.
    this.fiamme = this.fiamme.filter((f) => ora - f.via < FUOCHI.spegne && this.inPiedi(b, f));
  }

  private inPiedi = (b: Battaglia, m: Meta): boolean => !m.su || (m.su.che === 'torre' ? b.torri : b.tratti)[m.su.k].hp > 0;

  private mira(b: Battaglia, p: Proiettile): Meta {
    const k = b.omini[p.bersaglio]?.sopra, qui = { x: p.x1, y: p.y1, dx: 0, alto: 0 };
    if (k === undefined) return qui;
    if (p.danno) return { ...qui, alto: this.cammino, su: { che: 'cammino', k } };
    // Mancato: una volta su due nella torre più vicina, altrimenti nella faccia delle mura.
    const u = this.caso(), h = this.caso();
    const torre = b.torri.map((t, i) => ({ i, t, d: Math.abs(t.y - p.y1) })).filter(({ t, d }) => t.x === MURO_X && t.hp > 0 && d < FUOCHI.torre).sort((a, c) => a.d - c.d)[0];
    if (torre && u < 0.5) return { x: torre.t.x, y: torre.t.y, dx: -6 - 36 * u, alto: 30 + 60 * h, su: { che: 'torre', k: torre.i } };
    return { x: MURO_X + 20, y: p.y1, dx: 0, alto: 12 + 30 * h, su: { che: 'tratto', k } };
  }

  private accendi(b: Battaglia, m: Meta, a: number): void {
    if (!this.inPiedi(b, m)) return;
    const seme = this.caso(), via = m.su ? Infinity : a + FUOCHI.terra[0] + seme * (FUOCHI.terra[1] - FUOCHI.terra[0]);
    const c = this.fiamme.find((f) => f.via > a && f.su?.che === m.su?.che && f.su?.k === m.su?.k && Math.hypot(f.x - m.x + f.dx - m.dx, f.y - m.y, f.alto - m.alto) < FUOCHI.vicine * (m.su ? 0.6 : 1));
    if (c) { c.misura = Math.min(FUOCHI.grande, c.misura + FUOCHI.cresce); c.via = Math.max(c.via, via); return; }
    this.fiamme.push({ ...m, da: a, misura: 0.75 + seme * 0.4, seme, via });
  }

  /** Quanto è grande adesso: prende in fretta, si spegne piano. */
  static misura(f: Fiamma, ora: number): number {
    return f.misura * Math.min(1, Math.max(0, (ora - f.da) / FUOCHI.prende)) * Math.min(1, Math.max(0, 1 - (ora - f.via) / FUOCHI.spegne));
  }
}
