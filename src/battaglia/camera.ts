// L'inquadratura del campo: da sola tiene la battaglia nello spazio libero; con la rotellina ci si avvicina
// al punto sotto il puntatore, trascinando ci si sposta. Niente DOM: gli eventi li raccoglie campo.ts.
import type { Rettangolo } from './vedute';

/** Bordi dello schermo coperti da barre e pannelli: la battaglia si centra in ciò che resta. */
export interface Margini { su: number; giu: number; sinistra: number; destra: number }
/** Angolo in alto a sinistra, nel mondo, e pixel dello schermo per unità del mondo. */
export interface Inquadratura { x: number; y: number; k: number }

export class Camera {
  margini: Margini = { su: 0, giu: 0, sinistra: 0, destra: 0 };
  /** ingrandimento rispetto all'inquadratura automatica, e spostamento dal suo centro */
  private zoom = 1;
  private dx = 0;
  private dy = 0;
  private w = 1;
  private h = 1;
  private ora?: Inquadratura;

  /** `kMax`: oltre, gli sprite sgranano. */
  constructor(private scena: Rettangolo, private mondo: Rettangolo, private kMax: number) {}

  /** La tela ha cambiato misura: si riparte senza scivolare. */
  misura(w: number, h: number): void {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.ora = undefined;
  }

  /** Lo spazio libero: centro sullo schermo e scala automatica. */
  private libero(): { cx: number; cy: number; base: number; min: number } {
    const { scena: s, mondo: m, margini: g, w, h } = this, lw = Math.max(200, w - g.sinistra - g.destra), lh = Math.max(160, h - g.su - g.giu);
    const min = Math.max(w / m.w, h / m.h);
    return { cx: g.sinistra + lw / 2, cy: g.su + lh / 2, min, base: Math.max(min, Math.min(1.5, lw / s.w, lh / s.h)) };
  }

  /** Dove vuole arrivare, senza mai uscire dal mondo dipinto. */
  meta(): Inquadratura {
    const { scena: s, mondo: m, w, h } = this, { cx, cy, base, min } = this.libero();
    const k = Math.max(min, Math.min(Math.max(base, this.kMax), base * this.zoom));
    return {
      x: Math.min(m.x + m.w - w / k, Math.max(m.x, s.x + s.w / 2 + this.dx - cx / k)),
      y: Math.min(m.y + m.h - h / k, Math.max(m.y, s.y + s.h / 2 + this.dy - cy / k)),
      k,
    };
  }

  /** Porta la meta a `x, y` con la scala attuale; i bordi del mondo la fermano. */
  private punta(x: number, y: number): void {
    const { scena: s } = this, { cx, cy } = this.libero(), { k } = this.meta();
    this.dx = x + cx / k - s.x - s.w / 2;
    this.dy = y + cy / k - s.y - s.h / 2;
    // Si tiene solo lo spostamento possibile: tornando indietro la visuale risponde subito.
    const v = this.meta();
    this.dx = v.x + cx / k - s.x - s.w / 2;
    this.dy = v.y + cy / k - s.y - s.h / 2;
  }

  /** Avvicina (`fattore` > 1) o allontana, tenendo fermo il punto del mondo sotto `sx, sy`. */
  ingrandisci(fattore: number, sx: number, sy: number): void {
    const { base, min } = this.libero(), a = this.meta();
    this.zoom = Math.max(min, Math.min(Math.max(base, this.kMax), a.k * fattore)) / base;
    // Tornati alla veduta d'insieme, la battaglia si ricentra.
    if (fattore < 1 && this.zoom <= 1) { this.dx = this.dy = 0; return; }
    const { k } = this.meta();
    this.punta(a.x + sx / a.k - sx / k, a.y + sy / a.k - sy / k);
  }

  /** Trascina il campo di tanti pixel: segue la mano, senza ritardo. */
  trascina(px: number, py: number): void {
    const a = this.meta();
    this.punta(a.x - px / a.k, a.y - py / a.k);
    const b = this.meta();
    if (this.ora) this.ora = { x: this.ora.x + b.x - a.x, y: this.ora.y + b.y - a.y, k: this.ora.k };
  }

  /** Torna all'inquadratura automatica. */
  azzera(): void {
    this.zoom = 1;
    this.dx = this.dy = 0;
  }

  /** L'inquadratura di adesso: scivola verso la meta, non salta. */
  avanza(dt: number): Inquadratura {
    const m = this.meta(), a = this.ora;
    if (!a) return (this.ora = m);
    const u = 1 - Math.exp(-dt * 9), verso = (da: number, fin: number) => da + (fin - da) * u;
    // La scala si interpola come 1/k: così il punto sotto il puntatore resta fermo anche durante il movimento.
    return (this.ora = { x: verso(a.x, m.x), y: verso(a.y, m.y), k: 1 / verso(1 / a.k, 1 / m.k) });
  }
}
