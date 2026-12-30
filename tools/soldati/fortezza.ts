// La città fortificata romana: tratto di mura, torre, porta, vessillo, e il loro sbriciolarsi pietra per pietra.
// Il modello sono le Mura Aureliane e Porta San Sebastiano: cortina di mattoni sottili, ocra e rossastri, basamento e
// cornici di travertino, finestrelle ad arco, torri tonde su base quadrata, merli stretti. Battenti di legno ferrati.
// Il metodo (pezzi che si staccano, volano e fanno mucchio) è lo stesso delle torri del gioco gemello Alto Medioevo.
// Assi: x a destra, y in alto, z verso chi guarda; metri. Il muro corre lungo A (scende verso destra); B guarda fuori.
import { VUOTO, croce, lungo, meno, per, piu, tra, verso, type Materia, type Solido, type V } from './render';
import { OTTONE, TAU, morbido, palla, rgb, tubo } from './mattoni';

export interface Pezzo { s: Solido; modo?: 'sparisce' }
/** caso ripetibile in [0, 1) */
export const caso = (...n: number[]): number => { let h = 2166136261; for (const v of n) { h = Math.imul(h ^ (Math.round(v * 1000) | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; } return (h >>> 0) / 4294967296; };

// ---- Materiali --------------------------------------------------------------------
const MATTONE = '#b0653c', TRAVERTINO = '#e6d7b0', MARMO = '#e4dac2';
/** I due estremi della cortina: dal mattone sbiadito a quello cotto. */
const OCRA = '#d8aa78', COTTO = '#c98250';
/** Una faccia di mattoni sottili: filari di 9 cm, ogni mattone di un tono suo. Il pezzo intero è ciò che si stacca nei crolli. */
function cortina(m: V, n: number): Materia {
  const u = caso(n, 1) ** 1.6, k = 0.93 + 0.13 * caso(n, 2);
  return { colore: per(tra(rgb(OCRA), rgb(COTTO), u), k), trama: (x, y, z, b) => {
    const q = [Math.abs(x), Math.abs(y), Math.abs(z)], f = q[0] >= q[1] && q[0] >= q[2] ? 0 : q[1] >= q[2] ? 1 : 2, a = f === 0 ? z * m[2] : x * m[0];
    if (f === 1) return per(b, 0.98 + 0.1 * caso(n, Math.floor(x * m[0] * 9), Math.floor(z * m[2] * 9)));
    const h = (y + 1) * m[1] / 0.09, r = Math.floor(h), t = caso(n, r, Math.floor(a / 0.26 + (r % 2) / 2));
    return h - r < 0.3 ? per(b, 0.8) : per(b, (0.9 + 0.24 * t) * (t > 0.93 ? 0.8 : 1));
  } };
}
/** Senza `base` è cortina di mattoni; con un colore, pietra squadrata: malta scura attorno, spigolo alto chiaro, grana. `m` le mezze misure del concio, `n` il suo numero. */
function pietra(m: V, n: number, base?: string): Materia {
  if (!base || base === MATTONE) return cortina(m, n);
  const t = caso(n, 1), k = 0.9 + 0.16 * caso(n, 2), c0 = rgb(base), c: V = [c0[0] * k * (1 + 0.05 * (t - 0.5)), c0[1] * k, c0[2] * k * (1 - 0.12 * (t - 0.5))];
  return { colore: c, trama: (x, y, z, b) => {
    const q = [Math.abs(x), Math.abs(y), Math.abs(z)], f = q[0] >= q[1] && q[0] >= q[2] ? 0 : q[1] >= q[2] ? 1 : 2, a = f === 0 ? 2 : 0, e = f === 1 ? 2 : 1;
    const da = (1 - q[a]) * m[a], de = (1 - q[e]) * m[e], g = 0.94 + 0.12 * caso(n, Math.floor(x * m[0] * 22), Math.floor(y * m[1] * 22), Math.floor(z * m[2] * 22));
    if (Math.min(da, de) < 0.016) return per(b, 0.68);
    if (f !== 1 && m[1] > 0.1 && de < 0.05) return per(b, (y > 0 ? 1.14 : 0.82) * g);
    return per(b, g * (f === 1 ? 1.05 : 1));
  } };
}
export const legno = (c: string, n: number): Materia => { const k = 0.82 + 0.34 * caso(n, 3); return { colore: per(rgb(c), k), trama: (x, y, z, b) => per(b, 0.9 + 0.13 * Math.sin((x * 5 + z * 4) * 2.6 + n) + 0.06 * Math.sin(x * 30 + y * 3)) }; };
const BUIO: Materia = { colore: rgb('#241c17') };

// ---- Solidi -----------------------------------------------------------------------
const R2 = Math.SQRT1_2;
export const A: V = [R2, 0, R2], B: V = [-R2, 0, R2];
/** Scatola orientata da `a` e `b` orizzontali, centro nelle loro coordinate. */
export const cubo = (a: V, b: V, c: V, m: V, mat: Materia): Solido => ({ forma: 'scatola', c: piu(piu(per(a, c[0]), [0, c[1], 0]), per(b, c[2])), X: per(a, m[0]), Y: [0, m[1], 0], Z: per(b, m[2]), k: 1, m: mat });
const specchio = (l: Solido[]): Solido[] => { const g = (v: V): V => [-v[0], v[1], v[2]]; return l.map((s) => ({ ...s, c: g(s.c), X: g(s.X), Y: g(s.Y), Z: g(s.Z) })); };
/** `no`: il muro scende verso destra. `ne`: lo stesso allo specchio. */
export type Verso = 'no' | 'ne';
export const volta = (l: Solido[], v: Verso) => (v === 'ne' ? specchio(l) : l);

/** Un merlo dalla cima tonda, orlata di travertino: piede in `c`, `X` lungo il muro e `Z` in fuori (versori), mezza larghezza `w`, alto `alto`. */
function merlo(l: Pezzo[], c: V, X: V, Z: V, w: number, sp: number, alto: number, n: number): void {
  const h = (alto - w) / 2, m: V = [w, h, sp / 2], mattoni = pietra(m, n), orlo = rgb('#cfb48c');
  l.push({ s: { forma: 'scatola', c: piu(c, [0, h, 0]), X: per(X, w), Y: [0, h, 0], Z: per(Z, sp / 2), k: 1, m: mattoni } });
  l.push({ s: { forma: 'tronco', c: piu(c, [0, 2 * h, 0]), X: per(X, w + 0.03), Y: per(Z, sp / 2 + 0.03), Z: [0, w + 0.03, 0], k: 1, taglio: (_x, _y, z) => z > -0.12, m: { colore: mattoni.colore, trama: (x, _y, z, b) => (x * x + z * z > 0.62 ? orlo : per(b, 0.95)) } } });
}

/** I corsi di un muro da y0 a y1, alti circa `h`. */
function corsi(y0: number, y1: number, h = 0.36): { y0: number; y1: number }[] {
  const n = Math.max(1, Math.round((y1 - y0) / h)), p = (y1 - y0) / n;
  return Array.from({ length: n }, (_, k) => ({ y0: y0 + k * p, y1: y0 + (k + 1) * p }));
}
/** Una finestrella ad arco sulla faccia di centro `c`: `X` lungo il muro, `Z` in fuori (versori). La ghiera è di mattoni. */
function finestra(l: Pezzo[], c: V, X: V, Z: V, r: number, alta: number): void {
  const metti = (g: number, fuori: number, m: Materia, modo?: Pezzo['modo']) => {
    const w = r + g, h = alta / 2 + g;
    l.push({ modo, s: { forma: 'scatola', c: piu(c, per(Z, fuori)), X: per(X, w), Y: [0, h, 0], Z: per(Z, 0.02), k: 1, m, taglio: (x, y) => { const v = y * h - (h - w); return v < 0 || (x * w) ** 2 + v * v < w * w; } } });
  };
  metti(0.09, 0, { colore: per(rgb(MATTONE), 0.92) }, 'sparisce');
  metti(0, 0.02, BUIO, 'sparisce');
}

/** Una fila di conci lungo il muro, da u0 a u1, col centro a `v` dalla mezzeria. */
function fila(l: Pezzo[], u0: number, u1: number, v: number, sp: number, y0: number, y1: number, seme0: number, largo: number, base?: string): void {
  const n = Math.max(1, Math.round((u1 - u0) / largo)), passo = (u1 - u0) / n, t = [u0];
  for (let i = 1; i < n; i++) t.push(u0 + i * passo + (caso(seme0, i, 5) - 0.5) * passo * 0.4);
  t.push(u1);
  for (let i = 0; i < n; i++) { const s = seme0 * 13 + i, m: V = [(t[i + 1] - t[i]) / 2, (y1 - y0) / 2, sp / 2]; l.push({ s: cubo(A, B, [(t[i] + t[i + 1]) / 2, (y0 + y1) / 2, v + Math.sign(v) * (caso(s, 9) - 0.4) * 0.03], m, pietra(m, s, base)) }); }
}

// ---- Il tratto di mura --------------------------------------------------------------
/** mezza lunghezza (la tessera è di 2,83 m) e mezzo spessore */
const L = Math.SQRT2, D = 0.8, DENTE = 0.16;
/** altezze: cornice, camminamento, parapetto, cima dei merli */
export const CAMMINO = 2.98;
const CORNICE = 2.8, PARAPETTO = 3.4, CIMA = 4.05;
function giro(l: Pezzo[], fuori: number, sp: number, y0: number, y1: number, riga: number, largo: number, base?: string): void {
  const da = -L - (riga % 2 ? DENTE : 0);
  for (const s of [1, -1]) fila(l, da, L, s * (fuori - sp / 2), sp, y0, y1, 100 + riga * 7 + s, largo, base);
  // la testata di destra (quella di sinistra non si vede mai)
  const w = fuori - sp, n = Math.max(2, Math.round((2 * w) / largo));
  for (let i = 0; i < n; i++) { const m: V = [sp / 2, (y1 - y0) / 2, w / n]; l.push({ s: cubo(A, B, [L - sp / 2, (y0 + y1) / 2, -w + (2 * i + 1) * (w / n)], m, pietra(m, 5000 + riga * 11 + i, base)) }); }
}
/** Parapetto e merli di un lato: s = 1 quello verso il nemico. */
function parapetto(l: Pezzo[], s: number): void {
  fila(l, -L, L, s * (D - 0.05), 0.26, CORNICE + 0.14, PARAPETTO, 230 + s, 0.55);
  for (const j of [-1, 0, 1]) {
    merlo(l, piu(piu(per(A, (j * 2 * L) / 3), [0, PARAPETTO, 0]), per(B, s * (D - 0.05))), A, B, 0.25, 0.26, CIMA - PARAPETTO, 900 + j * 3 + s);
  }
}
function trattoIntero(): Pezzo[] {
  const l: Pezzo[] = [];
  giro(l, D + 0.1, 0.36, 0, 0.36, 1, 0.8, TRAVERTINO);
  giro(l, D + 0.06, 0.36, 0.36, 0.7, 2, 0.8, TRAVERTINO);
  corsi(0.7, CORNICE).forEach((c, r) => giro(l, D, 0.32, c.y0, c.y1, 3 + r, 0.6));
  for (const s of [-1, 1]) for (const u of [-L / 2, L / 2]) finestra(l, piu(piu(per(A, u), [0, 2.2, 0]), per(B, s * (D + 0.02))), A, per(B, s), 0.13, 0.5);
  giro(l, D + 0.12, 0.4, CORNICE, CORNICE + 0.14, 21, 0.75, MARMO);
  for (const s of [-1, 1]) parapetto(l, s);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const m: V = [L / 5, 0.05, 0.31]; l.push({ s: cubo(A, B, [-L + (2 * i + 1) * (L / 5), CAMMINO - 0.05, (j - 0.5) * 0.62], m, pietra(m, 1200 + i * 5 + j, '#c2ae8c')) }); }
  return l;
}
/** Il riempimento fra le due facce: si vede solo quando il muro si apre. */
function sacco(): Pezzo[] {
  const l: Pezzo[] = [];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 7; k++) {
    const n = 7000 + i * 40 + j * 9 + k, m: V = [0.17 + 0.05 * caso(n, 1), 0.17 + 0.05 * caso(n, 2), 0.17 + 0.06 * caso(n, 3)];
    l.push({ s: gira(cubo(A, B, [0, 0, 0], m, pietra(m, n, k % 4 === 3 ? MATTONE : '#9d8d6e')), n, 0.05, piu(piu(per(A, -L + 0.2 + i * 0.28), [0, 0.2 + k * 0.36, 0]), per(B, (j - 1) * 0.33)), 1) });
  }
  return l;
}
/** Il tratto accanto, dietro: non si disegna, ma toglie il bordo scuro dove il muro continua. */
const accanto = (danno: number): Solido[] => {
  const m: Materia = { colore: VUOTO }, alto = danno > 1 ? 1.4 : CORNICE;
  return [cubo(A, B, [-L - DENTE - 0.6, alto / 2, 0], [0.6, alto / 2, D], m), ...(danno < 2 ? [-1, 1].map((s) => cubo(A, B, [-L - 0.6, (CORNICE + PARAPETTO) / 2, s * (D - 0.05)], [0.6, (PARAPETTO - CORNICE) / 2, 0.13], m)) : [])];
};
function trattoRotto(danno: number): Pezzo[] {
  if (!danno) return trattoIntero();
  /** fin dove arriva il muro: uno squarcio a V che si allarga */
  const resta = (s: Solido): number => {
    const u = s.c[0] * A[0] + s.c[2] * A[2], v = s.c[0] * B[0] + s.c[2] * B[2], salto = caso(Math.floor(u * 3.2), v > 0 ? 1 : 0, danno) - 0.5, x = Math.abs(u + 0.12) / L;
    return danno === 2 ? 1.8 + 1.1 * x ** 1.2 + 0.45 * salto - 0.12 * v : 0.7 + 1.7 * x ** 1.25 + 0.4 * salto - 0.18 * v;
  };
  const l = [...trattoIntero(), ...(danno > 1 ? sacco() : [])].filter(({ s }, i) => {
    const y = s.c[1];
    if (s.taglio) return danno < 2;
    if (danno === 1) return y > PARAPETTO ? caso(Math.round(s.c[0] * 9), Math.round(s.c[2] * 9), 3) > 0.45 : y > CORNICE + 0.2 ? caso(i, 77) > 0.2 : y < 0.4 || caso(i, 77) > 0.06;
    return !(y > CORNICE && (danno === 3 || lungo(s.Y) < 0.06)) && y + 0.5 * lungo(s.Y) < resta(s) && (y < 0.4 || caso(i, 78) > 0.05);
  });
  for (let i = 0; i < [0, 12, 26, 40][danno]; i++) {
    const g = 0.09 + 0.09 * caso(i, 3), m: V = [g, g * 0.75, g], u = (caso(i, 1) - 0.5) * 2 * L * (danno > 1 ? 0.75 : 0.95), v = (i % 4 ? 1 : -1) * (D + 0.18 + 0.42 * caso(i, 2) ** 1.6);
    l.push({ s: gira(cubo(A, B, [0, 0, 0], m, pietra(m, 2000 + i, i % 3 ? undefined : MATTONE)), i, 1, piu(piu(per(A, u), [0, g * 0.7, 0]), per(B, v)), 1) });
  }
  return l;
}
/** Il tratto coi danni 0..3. */
export const tratto = (v: Verso, danno: number): Solido[] => volta([...trattoRotto(danno).map((p) => p.s), ...accanto(danno)], v);
/** Solo il parapetto verso il nemico: si ridisegna davanti agli arcieri sul camminamento. */
export function trattoDavanti(v: Verso): Solido[] { const l: Pezzo[] = []; parapetto(l, 1); return volta([...l.map((p) => p.s), cubo(A, B, [-L - 0.6, (CORNICE + PARAPETTO) / 2, D - 0.05], [0.6, (PARAPETTO - CORNICE) / 2, 0.13], { colore: VUOTO })], v); }
export const crolloTratto = (v: Verso, t: number): Solido[] => volta(crollo(trattoRotto(3), t, { largo: 1.9, alto: 0.6, cima: 2.6 }), v);

// ---- La torre ------------------------------------------------------------------------
/** Un corso di conci in quadrato: mezza larghezza `w`, spessore `sp`; gli angoli si legano a corsi alterni. */
function quadro(l: Pezzo[], w: number, sp: number, y0: number, y1: number, riga: number, largo: number, base?: string, lati = [0, 1, 2, 3]): void {
  const h = (y1 - y0) / 2, yc = (y0 + y1) / 2;
  for (const lato of lati) {
    const lungoX = lato % 2 === 0, mezzo = (riga + lato) % 2 === 0 ? w : w - sp, s = lato < 2 ? 1 : -1, n = Math.max(2, Math.round((2 * mezzo) / largo)), tagli = [-mezzo];
    for (let i = 1; i < n; i++) tagli.push(-mezzo + (2 * mezzo * i) / n + (caso(riga, lato, i, w) - 0.5) * largo * 0.4);
    tagli.push(mezzo);
    for (let i = 0; i < n; i++) {
      const seme = riga * 97 + lato * 31 + i + w * 7, m: V = [(tagli[i + 1] - tagli[i]) / 2, h, sp / 2], v = s * (w - sp / 2 + (caso(seme, 9) - 0.4) * 0.03), u = (tagli[i] + tagli[i + 1]) / 2, g: V = [m[2], m[1], m[0]];
      l.push({ s: lungoX ? cubo(A, B, [u, yc, v], m, pietra(m, seme, base)) : cubo(A, B, [v, yc, u], g, pietra(g, seme, base)) });
    }
  }
}
/** Mezza larghezza della base, raggio del fusto; altezze: basamento, dado di mattoni, piano, parapetto, merli. */
const TW = 1.36, TR = 1.32, TB = 1.75, TQ = 3.45, TC = 6.1, TP = TC + 0.7, TM = TP + 0.62;
/** il piano della torre, dove sta l'arciere */
export const PIANO = TC + 0.2;
/** Un corso in tondo di `n` pezzi, raggio esterno `r`; `vedi` sceglie gli angoli (0 a destra, TAU/4 verso chi guarda). */
function tondo(l: Pezzo[], r: number, sp: number, y0: number, y1: number, riga: number, n: number, base?: string, vedi: (a: number) => boolean = () => true): void {
  for (let i = 0; i < n; i++) {
    const a = ((i + (riga % 2) / 2) / n) * TAU, Z: V = [Math.cos(a), 0, Math.sin(a)], X: V = [-Z[2], 0, Z[0]], seme = riga * 53 + i, m: V = [r * Math.tan(Math.PI / n) + 0.004, (y1 - y0) / 2, sp / 2];
    if (vedi(a)) l.push({ s: cubo(X, Z, [0, (y0 + y1) / 2, r - sp / 2], m, pietra(m, seme, base)) });
  }
}
function merliTorre(l: Pezzo[], vedi?: (a: number) => boolean): void {
  const r = TR + 0.1;
  tondo(l, r, 0.24, TC + 0.16, TP, 26, 18, undefined, vedi);
  for (let i = 0; i < 11; i++) {
    const a = ((i + 0.25) / 11) * TAU, Z: V = [Math.cos(a), 0, Math.sin(a)], X: V = [-Z[2], 0, Z[0]];
    if (vedi && !vedi(a)) continue;
    merlo(l, piu(per(Z, r - 0.12), [0, TP, 0]), X, Z, 0.22, 0.24, TM - TP, 1000 + i);
  }
}
function torreIntera(): Pezzo[] {
  const l: Pezzo[] = [];
  // il basamento di travertino e la sua cornice
  quadro(l, TW + 0.14, 0.4, 0, 0.3, 1, 0.9, TRAVERTINO);
  corsi(0.3, TB, 0.48).forEach((c, r) => quadro(l, TW + 0.07, 0.4, c.y0, c.y1, 3 + r, 0.85, TRAVERTINO));
  quadro(l, TW + 0.15, 0.4, TB, TB + 0.13, 30, 0.9, MARMO);
  // il dado di mattoni
  corsi(TB + 0.13, TQ).forEach((c, r) => quadro(l, TW, 0.36, c.y0, c.y1, 40 + r, 0.62));
  for (let lato = 0; lato < 2; lato++) for (const u of [-0.55, 0.55]) finestra(l, piu(piu(per(lato ? B : A, u), [0, 2.75, 0]), per(lato ? A : B, TW + 0.02)), lato ? B : A, lato ? A : B, 0.14, 0.56);
  quadro(l, TW + 0.09, 0.9, TQ, TQ + 0.12, 31, 0.9, MARMO);
  // il fusto tondo, con le finestre in alto
  corsi(TQ + 0.12, TC).forEach((c, r) => tondo(l, TR, 0.34, c.y0, c.y1, 50 + r, 18));
  for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * Math.PI, Z: V = [Math.cos(a), 0, Math.sin(a)]; finestra(l, piu(per(Z, TR + 0.03), [0, 5.2, 0]), [-Z[2], 0, Z[0]], Z, 0.17, 0.66); }
  tondo(l, TR + 0.14, 0.5, TC, TC + 0.16, 24, 18, MARMO);
  merliTorre(l);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const m: V = [0.3, 0.05, 0.3]; l.push({ s: cubo(A, B, [-0.9 + i * 0.6, TC + 0.13, -0.9 + j * 0.6], m, pietra(m, 1200 + i * 5 + j, '#c2ae8c')) }); }
  return l;
}
export function torre(danno: number): Solido[] {
  const l = torreIntera().filter(({ s }, i) => {
    const y = s.c[1];
    if (!danno || s.taglio) return true;
    return y > TP ? caso(Math.round(s.c[0] * 5), Math.round(s.c[2] * 5), danno) > 0.25 * danno : y > TC + 0.2 ? caso(i, 77) > 0.12 * danno : y < 0.5 || caso(i, 77) > 0.05 * danno;
  }).map((p) => p.s);
  // sotto i conci mancanti si vede il nucleo, non il vuoto
  const nucleo: Materia = { colore: rgb('#7d6448') };
  l.push(cubo(A, B, [0, TQ / 2, 0], [TW - 0.34, TQ / 2, TW - 0.34], nucleo), { forma: 'tronco', c: [0, (TQ + TC) / 2, 0], X: [TR - 0.3, 0, 0], Y: [0, (TC - TQ) / 2, 0], Z: [0, 0, TR - 0.3], k: 1, m: nucleo });
  for (let i = 0; i < danno * 12; i++) { const g = 0.1 + 0.09 * caso(i, 3), r = 1.75 + 0.4 * caso(i, 1), a = caso(i, 2) * TAU, m: V = [g, g * 0.75, g]; l.push(gira(cubo(A, B, [0, 0, 0], m, pietra(m, 2000 + i)), i, 1, [r * Math.cos(a), g * 0.7, r * Math.sin(a)], 1)); }
  return l;
}
export function torreDavanti(): Solido[] { const l: Pezzo[] = []; merliTorre(l, (a) => Math.sin(a) > 0.05); return l.map((p) => p.s); }
let mem: Pezzo[] | undefined;
export const crolloTorre = (t: number): Solido[] => crollo((mem ??= torreIntera()), t, { largo: 2.7, alto: 1.5, cima: TM });

// ---- La porta -------------------------------------------------------------------------
/** L'arco: mezza luce, imposta, spessore della ghiera; il muro: mezza lunghezza (fino alle torri), mezzo spessore, cornice. */
const LUCE = 2.05, IMPOSTA = 2.0, GHIERA = 0.42, GL = 2.96, GD = 0.6, GC = 5.55;
const nellArco = (u: number, y: number, r: number) => (y < IMPOSTA ? Math.abs(u) < LUCE + r : u * u + (y - IMPOSTA) ** 2 < (LUCE + r) ** 2);
function arcoIntero(): Solido[] {
  const l: Pezzo[] = [];
  // sotto travertino, sopra cortina di mattoni
  [...corsi(0, 4.52, 0.46), ...corsi(4.52, GC, 0.34)].forEach((c, r) => {
    const liscio = c.y1 < 4.53, n = liscio ? 8 : 10, passo = (2 * GL) / n, t = [-GL], h = (c.y1 - c.y0) / 2, y = (c.y0 + c.y1) / 2;
    for (let i = r % 2 ? 0.5 : 1; i < n; i++) t.push(-GL + i * passo + (caso(r, i, 6) - 0.5) * 0.14);
    t.push(GL);
    for (let i = 0; i < t.length - 1; i++) {
      const u = (t[i] + t[i + 1]) / 2, m: V = [(t[i + 1] - t[i]) / 2, h, GD + (liscio ? 0.04 : 0)];
      if (nellArco(Math.max(Math.abs(t[i]), Math.abs(t[i + 1])), c.y1, 0.2)) continue;
      const s = cubo(A, B, [u, y, 0], m, pietra(m, 8200 + r * 17 + i, liscio ? TRAVERTINO : undefined));
      s.taglio = (a, b) => !nellArco(u + a * m[0], y + b * m[1], 0.2);
      l.push({ s });
    }
  });
  const N = 19;
  for (let i = 0; i < N; i++) {
    const am = ((i + 0.5) / N) * Math.PI, chiave = i === N >> 1, r = LUCE + GHIERA / 2, T: V = piu(per(A, -Math.sin(am)), [0, Math.cos(am), 0]), R: V = piu(per(A, Math.cos(am)), [0, Math.sin(am), 0]), m: V = [(r * Math.PI) / N / 2 + 0.02, GHIERA / 2 + (chiave ? 0.08 : 0), GD + (chiave ? 0.12 : 0.07)];
    l.push({ s: { forma: 'scatola', c: piu(piu(per(A, r * Math.cos(am)), [0, IMPOSTA + r * Math.sin(am), 0]), [0, 0, 0]), X: per(T, m[0]), Y: per(R, m[1]), Z: per(B, m[2]), k: 1, m: pietra(m, 8700 + i, chiave ? MARMO : TRAVERTINO) } });
  }
  // la galleria di finestrelle sopra l'arco, le cornici, i merli
  for (let i = -3; i < 4; i++) finestra(l, piu(piu(per(A, i * 0.76), [0, 5.06, 0]), per(B, GD + 0.02)), A, B, 0.15, 0.58);
  fila(l, -GL, GL, GD, 0.16, 4.52, 4.62, 610, 0.75, MARMO);
  for (const s of [-1, 1]) {
    fila(l, -GL, GL, s * (GD + 0.13) / 2, GD + 0.13, GC, GC + 0.16, 620 + s, 0.75, MARMO);
    fila(l, -GL, GL, s * (GD - 0.05), 0.24, GC + 0.16, GC + 0.6, 640 + s, 0.6);
    for (let i = -3; i < 4; i++) merlo(l, piu(piu(per(A, i * 0.86), [0, GC + 0.6, 0]), per(B, s * (GD - 0.05))), A, B, 0.25, 0.24, 0.66, 660 + i * 3 + s);
  }
  return l.map((p) => p.s);
}
/** I due battenti: assi ferrate. `apri` li gira verso l'interno (0 chiusi, 1 spalancati); `rotti` toglie qualche asse. */
function battenti(apri = 0, rotti = 0): Pezzo[] {
  const l: Pezzo[] = [];
  for (const s of [-1, 1]) {
    const a = apri * 1.35, cardine = per(A, s * LUCE), X: V = piu(per(A, -s * Math.cos(a)), per(B, -Math.sin(a))), Z: V = piu(per(B, Math.cos(a)), per(A, -s * Math.sin(a)));
    const p = (u: number, y: number, v = 0): V => piu(piu(cardine, per(X, u)), piu([0, y, 0], per(Z, v)));
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.5) * (LUCE / 6), alto = IMPOSTA + Math.sqrt(Math.max(0, LUCE ** 2 - (LUCE - u) ** 2)), mancante = rotti && caso(i, s, 9) < 0.3;
      l.push({ s: { forma: 'scatola', c: p(u, (mancante ? 1.1 : alto) / 2 + 0.03), X: per(X, LUCE / 12 - 0.008), Y: [0, (mancante ? 1.1 : alto) / 2, 0], Z: per(Z, 0.07), k: 1, m: legno('#7d4f28', i * 3 + s) } });
    }
    for (const y of [0.45, 1.35, 2.25, 3.1]) { const larga = y < IMPOSTA ? LUCE : Math.sqrt(LUCE ** 2 - (y - IMPOSTA) ** 2); l.push({ s: { forma: 'scatola', c: p(LUCE - larga / 2, y, 0.08), X: per(X, larga / 2 - 0.02), Y: [0, 0.07, 0], Z: per(Z, 0.02), k: 1, m: { colore: rgb('#5b5a58'), lucido: 0.3 } } }); for (let i = 0; i < 5; i++) l.push({ s: palla(p(LUCE - larga + (i + 0.5) * (larga / 5), y, 0.11), 0.05, OTTONE) }); }
  }
  return l;
}
/** stato: 0 chiusa, 1 malconcia, 2 aperta */
export const porta = (v: Verso, stato: number): Solido[] => volta([...arcoIntero(), ...battenti(stato === 2 ? 1 : 0, stato === 1 ? 1 : 0).map((p) => p.s)], v);
/** Cedono solo i battenti: l'arco resta, e sotto si passa. */
export const crolloPorta = (v: Verso, t: number): Solido[] => volta([...arcoIntero(), ...crollo(battenti(0, 1), t, { largo: 1.8, alto: 0.25, cima: 6 })], v);

// ---- Il crollo ------------------------------------------------------------------------
/** Il solido girato attorno al suo centro di `giri`, portato in `c` e ingrandito di `k`. */
export function gira(s: Solido, n: number, giri: number, c: V, k: number): Solido {
  const u = verso([caso(n, 31) - 0.5, caso(n, 32) - 0.5, caso(n, 33) - 0.5]), a = giri * (0.6 + 0.8 * caso(n, 34)) * TAU, co = Math.cos(a), si = Math.sin(a);
  const g = (v: V): V => { const w = croce(u, v), d = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) * (1 - co); return [(v[0] * co + w[0] * si + u[0] * d) * k, (v[1] * co + w[1] * si + u[1] * d) * k, (v[2] * co + w[2] * si + u[2] * d) * k]; };
  return { ...s, c, X: g(s.X), Y: g(s.Y), Z: g(s.Z) };
}
/** Una scossa, poi i pezzi si staccano dall'alto in giù: ognuno vola in fuori girando, cade e si ferma nel mucchio. */
export function crollo(l: Pezzo[], t: number, { largo, alto, cima }: { largo: number; alto: number; cima: number }): Solido[] {
  const trema = Math.sin(t * 140) * 0.05 * Math.min(1, t * 12), cede = 0.55 * morbido(0.08, 0.62, t), fuori: Solido[] = [];
  l.forEach(({ s, modo }, n) => {
    const h = Math.min(1, s.c[1] / cima), via = 0.05 + 0.4 * (1 - h) ** 1.15 + 0.13 * caso(n, 41), dura = 0.24 + 0.17 * h + 0.07 * caso(n, 42), u = Math.min(1, (t - via) / dura), y0 = s.c[1] * (1 - cede * 0.5 * h);
    if (u <= 0) { fuori.push({ ...s, c: [s.c[0] + trema * h, y0, s.c[2]] }); return; }
    if (modo === 'sparisce') return;
    const a = Math.atan2(s.c[2], s.c[0]) + (caso(n, 43) - 0.5) * 2.2, r = largo * (0.9 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5)) * caso(n, 44) ** 0.78, y1 = 0.07 + alto * Math.max(0, 1 - (r / largo) ** 1.2) * (0.35 + 0.65 * caso(n, 45));
    const g = Math.max(lungo(s.X), lungo(s.Y), lungo(s.Z)), k = 1 - (1 - Math.min(0.82, 0.36 / g)) * morbido(0.25, 0.9, u), salto = (0.35 + 1.5 * caso(n, 46)) * (0.35 + h);
    fuori.push(gira(s, n, u * (s.forma === 'scatola' ? 1 : 0.7), [s.c[0] + (r * Math.cos(a) - s.c[0]) * u ** 0.8, y0 + (y1 - y0) * u * u + salto * (u - u * u) * 2, s.c[2] + (r * Math.sin(a) - s.c[2]) * u ** 0.8], k));
  });
  return fuori;
}

// ---- Il vessillo ----------------------------------------------------------------------
/** Il drappo rosso appeso alla traversa, con la frangia d'oro: `t` da 0 a 1 è un giro intero. */
export function vessillo(t: number): Solido[] {
  const w = TAU * t, l: Solido[] = [tubo([0, 0, 0], [0, 2.6, 0], 0.045, 0.035, { colore: rgb('#6b4a2b') }), palla([0, 2.68, 0], 0.1, OTTONE), tubo([-0.52, 2.35, 0.05], [0.52, 2.35, 0.05], 0.035, 0.035, OTTONE)], N = 14;
  const p = (s: number): V => [0.09 * s * Math.sin(w + 2 * s) + 0.12 * s, 2.33 - 1.15 * s, 0.1 + 0.16 * s * Math.sin(2 * w - 4 * s)];
  for (let i = 0; i < N; i++) {
    const a = p(i / N), b = p((i + 1) / N), d = meno(b, a), orlo = i >= N - 2;
    l.push({ forma: 'scatola', c: tra(a, b, 0.5), X: [0.46, 0, 0.05 * Math.sin(w - i * 0.4)], Y: per(d, 0.53), Z: [0, 0, 0.012], k: 1, m: { colore: rgb('#b3201a'), trama: (x, _y, _z, q) => (orlo ? (Math.sin(x * 40) > 0 ? rgb('#e6b84a') : rgb('#b98a2c')) : Math.abs(x) > 0.86 ? rgb('#e6b84a') : Math.abs(Math.hypot(x * 0.46, (i - 6) * 0.082) - 0.2) < 0.045 ? rgb('#e6b84a') : per(q, 0.92 + 0.12 * Math.sin(x * 6 + i * 0.5 + w))) } });
  }
  return l;
}
