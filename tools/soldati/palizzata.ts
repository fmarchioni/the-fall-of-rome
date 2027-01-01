// Il fortino dei barbari: palizzata di tronchi appuntiti su un terrapieno, torri di legno con gli scudi appesi, porta
// di tronchi. Ha le stesse misure della città romana (fortezza.ts), così il gioco usa lo stesso campo e le stesse quote.
import { A, B, caso, crollo, cubo, gira, legno, PIANO, volta, type Pezzo, type Verso } from './fortezza';
import { FERRO, TAU, palla, rgb, tubo } from './mattoni';
import { per, piu, VUOTO, type Materia, type Solido, type V } from './render';

const L = Math.SQRT2, FRONTE = 0.62, CAMMINO = 2.98;
const TONI = ['#8a6238', '#7a5530', '#94703f', '#6f4c2b'];
const PUNTA = '#c9a56b';
const corteccia = (n: number): Materia => legno(TONI[Math.floor(caso(n, 7) * TONI.length)], n);
/** Un punto nelle coordinate del muro: `u` lungo, `v` in fuori. */
const p = (u: number, y: number, v: number): V => piu(piu(per(A, u), [0, y, 0]), per(B, v));

/** Un tronco piantato, con la punta chiara di ascia se `punta`. */
function palo(l: Pezzo[], u: number, v: number, da: number, a: number, r: number, n: number, punta = true): void {
  const storto = (caso(n, 11) - 0.5) * 0.06;
  l.push({ s: tubo(p(u, da, v), p(u + storto, a, v), r, r * 0.92, corteccia(n)) });
  if (punta) l.push({ s: tubo(p(u + storto, a, v), p(u + storto, a + 0.36, v), r * 0.92, 0.02, legno(PUNTA, n)) });
}
const trave = (a: V, b: V, r: number, n: number): Pezzo => ({ s: tubo(a, b, r, r, corteccia(n)) });
/** Le funi che legano i tronchi alle traverse. */
const fune = (u: number, y: number, v: number): Pezzo => ({ modo: 'sparisce', s: palla(p(u, y, v), 0.1, { colore: rgb('#cdb584') }) });

/** Il terrapieno: zolle ed erba ai piedi della palizzata. */
function terra(l: Pezzo[], u0: number, u1: number, fuori: number, seme: number): void {
  const n = Math.max(2, Math.round((u1 - u0) / 0.36));
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const k = seme + i * 2 + s, r = 0.26 + 0.12 * caso(k, 1);
    l.push({ s: palla(p(u0 + ((i + 0.5) * (u1 - u0)) / n, 0.02, s * (fuori + 0.1 * caso(k, 2))), r, { colore: per(rgb(caso(k, 3) < 0.4 ? '#6f7238' : '#7b6240'), 0.85 + 0.25 * caso(k, 4)) }) });
  }
}

const PALI = 10, PASSO = (2 * L) / PALI;
/** I tronchi del fronte: da `da` in su. */
function fronte(l: Pezzo[], da = 0): void {
  for (let i = 0; i < PALI; i++) palo(l, -L + (i + 0.5) * PASSO, FRONTE, da, 3.42 + 0.22 * caso(i, 21), PASSO / 2 + 0.005, 300 + i);
}
function trattoIntero(): Pezzo[] {
  const l: Pezzo[] = [];
  terra(l, -L, L, FRONTE + 0.22, 50);
  fronte(l);
  for (let i = 0; i < PALI; i++) palo(l, -L + (i + 0.5) * PASSO, -FRONTE, 0, CAMMINO - 0.12, PASSO / 2 + 0.005, 340 + i, false);
  for (const y of [0.95, 2.35]) for (const s of [1, -1]) {
    l.push(trave(p(-L, y, s * (FRONTE + 0.17)), p(L, y + 0.03, s * (FRONTE + 0.17)), 0.075, 380 + y * 10 + s));
    for (let i = 1; i < PALI; i += 3) l.push(fune(-L + (i + 0.5) * PASSO, y, s * (FRONTE + 0.2)));
  }
  // il camminamento di assi
  for (let i = 0; i < 9; i++) l.push({ s: cubo(A, B, [-L + (i + 0.5) * ((2 * L) / 9), CAMMINO - 0.05, -0.08], [L / 9 - 0.012, 0.05, FRONTE - 0.02], legno('#a5824f', 400 + i)) });
  // i puntelli interni
  for (const u of [-0.9, 0.5]) l.push(trave(p(u, 0, -FRONTE - 0.85), p(u, 2.2, -FRONTE - 0.12), 0.08, 420 + u * 10));
  return l;
}
const accanto = (danno: number): Solido[] => (danno < 2 ? [cubo(A, B, [-L - 0.5, 1.6, 0], [0.5, 1.6, FRONTE], { colore: VUOTO })] : []);
function trattoRotto(danno: number): Pezzo[] {
  const l = trattoIntero();
  if (!danno) return l;
  const fuori = l.flatMap((q, i): Pezzo[] => {
    const u = q.s.c[0] * A[0] + q.s.c[2] * A[2], y = q.s.c[1], colonna = Math.floor((u + L) / PASSO), t = caso(colonna, q.s.c[0] * B[0] + q.s.c[2] * B[2] > 0 ? 1 : 0, danno), centro = 1 - Math.abs(u) / L;
    if (y < 0.3) return [q];
    if (danno === 1) return y > 3.3 ? (t > 0.35 ? [q] : []) : [q];
    if (danno === 3 && y > 2.8) return [];
    if (y > 2.8) return centro > 0.45 || t < 0.4 ? [] : [q];
    if (q.modo) return danno < 2 ? [q] : [];
    // Tronchi spezzati: più corti verso il centro dello squarcio.
    const rotto = t < (danno === 2 ? 0.25 + 0.5 * centro : 0.55 + 0.45 * centro);
    if (!rotto || q.s.forma === 'scatola') return [q];
    const k = 0.25 + 0.45 * caso(i, 31), alto = q.s.c[1] * k;
    return Math.abs(q.s.Y[1]) + Math.abs(q.s.Z[1]) > 0.5 ? [{ s: { ...q.s, c: [q.s.c[0], alto, q.s.c[2]], X: q.s.X, Y: per(q.s.Y, Math.abs(q.s.Y[1]) > 0.5 ? k : 1), Z: per(q.s.Z, Math.abs(q.s.Z[1]) > 0.5 ? k : 1) } }] : [];
  });
  for (let i = 0; i < [0, 5, 11, 18][danno]; i++) {
    const m: V = [0.3 + 0.3 * caso(i, 1), 0.06, 0.07];
    fuori.push({ s: gira(cubo(A, B, [0, 0, 0], m, corteccia(700 + i)), i, 0.09, p((caso(i, 2) - 0.5) * 2 * L * 0.8, 0.12 + 0.1 * caso(i, 4), (i % 4 ? 1 : -1) * (FRONTE + 0.35 + 0.5 * caso(i, 3))), 1) });
  }
  return fuori;
}
export const trattoLegno = (v: Verso, danno: number): Solido[] => volta([...trattoRotto(danno).map((q) => q.s), ...accanto(danno)], v);
/** Le punte dei tronchi del fronte, da ridisegnare davanti agli arcieri. */
export function trattoLegnoDavanti(v: Verso): Solido[] { const l: Pezzo[] = []; fronte(l, CAMMINO - 0.1); return volta(l.map((q) => q.s), v); }
export const crolloTrattoLegno = (v: Verso, t: number): Solido[] => volta(crollo(trattoRotto(3), t, { largo: 1.7, alto: 0.4, cima: 2.6 }), v);

// ---- La torre ---------------------------------------------------------------------
const T = 1.18, SOTTO = 3.3, ALTO = PIANO - 0.12, CIMA = PIANO + 0.75;
const SCUDI = ['#9c2f22', '#d9b24a', '#2f5d7c', '#e4dac2', '#4d6b35'];
/** Uno scudo tondo appeso al parapetto: `Z` in fuori. */
function scudo(l: Pezzo[], c: V, X: V, Z: V, n: number): void {
  const colore = rgb(SCUDI[n % SCUDI.length]), altro = rgb(SCUDI[(n + 3) % SCUDI.length]);
  l.push({ s: { forma: 'tronco', c, X: per(X, 0.36), Y: per(Z, 0.05), Z: [0, 0.36, 0], k: 1, m: { colore, trama: (x, _y, z, b) => { const r = x * x + z * z; return r > 0.8 ? rgb('#5a4630') : (n % 2 ? x * z > 0 : r < 0.3) ? altro : b; } } } });
  l.push({ s: palla(piu(c, per(Z, 0.07)), 0.09, FERRO) });
}
function parapettoTorre(l: Pezzo[], lati: number[]): void {
  for (const lato of lati) {
    const s = lato < 2 ? 1 : -1, lungoA = lato % 2 === 0, X = lungoA ? A : B, Z = per(lungoA ? B : A, s), q = (u: number, y: number, v = 0): V => piu(piu(per(X, u), [0, y, 0]), per(Z, T + 0.12 + v));
    for (let i = 0; i < 9; i++) l.push({ s: tubo(q(-T + (i * 2 * T) / 8, PIANO - 0.1), q(-T + (i * 2 * T) / 8, PIANO + 0.5 + 0.12 * caso(i, lato)), 0.14, 0.11, corteccia(500 + lato * 10 + i)) });
    l.push({ s: tubo(q(-T - 0.12, PIANO + 0.32, 0.12), q(T + 0.12, PIANO + 0.32, 0.12), 0.06, 0.06, corteccia(560 + lato)) });
    if (s > 0) for (const u of [-0.62, 0.42]) scudo(l, q(u, PIANO + 0.2, 0.22), X, Z, lato * 2 + (u > 0 ? 1 : 0));
  }
}
function torreIntera(): Pezzo[] {
  const l: Pezzo[] = [];
  terra(l, -T - 0.2, T + 0.2, T + 0.28, 90);
  // sotto, un cassone di tronchi coricati
  for (let r = 0; r < 12; r++) {
    const y = 0.14 + r * 0.27, g = r % 2 ? 0.14 : 0;
    for (const s of [1, -1]) { l.push(trave(p(-T - 0.24, y, s * T), p(T + 0.24, y, s * T), 0.14, 600 + r * 4 + s)); l.push(trave(p(s * T, y + 0.13 - g * 0.3, -T - 0.24), p(s * T, y + 0.13 - g * 0.3, T + 0.24), 0.14, 640 + r * 4 + s)); }
  }
  // sopra, i quattro montanti incrociati
  for (const a of [-1, 1]) for (const b of [-1, 1]) l.push({ s: tubo(p(a * T, 0, b * T), p(a * (T - 0.02), CIMA, b * (T - 0.02)), 0.17, 0.14, corteccia(680 + a * 2 + b)) });
  for (const s of [1, -1]) {
    for (const v of [1, -1]) { l.push(trave(p(-v * T, SOTTO + 0.1, s * T), p(v * T, ALTO - 0.2, s * T), 0.08, 700 + s + v * 3)); l.push(trave(p(s * T, SOTTO + 0.1, -v * T), p(s * T, ALTO - 0.2, v * T), 0.08, 710 + s + v * 3)); }
    l.push(trave(p(-T - 0.3, ALTO - 0.1, s * T), p(T + 0.3, ALTO - 0.1, s * T), 0.12, 720 + s));
    l.push(trave(p(s * T, ALTO - 0.1, -T - 0.3), p(s * T, ALTO - 0.1, T + 0.3), 0.12, 724 + s));
  }
  for (let i = 0; i < 9; i++) l.push({ s: cubo(A, B, [-T - 0.12 + ((i + 0.5) * (2 * T + 0.24)) / 9, PIANO - 0.05, 0], [(T + 0.12) / 9 - 0.012, 0.05, T + 0.16], legno('#a5824f', 730 + i)) });
  parapettoTorre(l, [0, 1, 2, 3]);
  // la pelle di bue stesa sul fianco
  l.push({ s: cubo(A, B, [0.1, 4.75, T + 0.14], [0.62, 0.62, 0.03], { colore: rgb('#a9805a'), trama: (x, y, _z, b) => (Math.sin(x * 5 + 1) + Math.sin(y * 4) > 0.7 ? rgb('#e2d2b4') : b) }) });
  return l;
}
export function torreLegno(danno: number): Solido[] {
  const l = torreIntera().filter(({ s }, i) => !danno || (s.c[1] > PIANO + 0.05 ? caso(i, 77) > 0.22 * danno : s.c[1] < 0.5 || caso(i, 77) > 0.1 * danno)).map((q) => q.s);
  l.push(cubo(A, B, [0, SOTTO / 2, 0], [T - 0.12, SOTTO / 2, T - 0.12], { colore: rgb('#3a2a1a') }));
  for (let i = 0; i < danno * 8; i++) { const a = caso(i, 2) * TAU, r = 1.85 + 0.4 * caso(i, 1); l.push(gira(cubo(A, B, [0, 0, 0], [0.3 + 0.2 * caso(i, 5), 0.06, 0.07], corteccia(760 + i)), i, 0.09, [r * Math.cos(a), 0.12, r * Math.sin(a)], 1)); }
  return l;
}
export function torreLegnoDavanti(): Solido[] { const l: Pezzo[] = []; parapettoTorre(l, [0, 1]); return l.map((q) => q.s); }
let mem: Pezzo[] | undefined;
export const crolloTorreLegno = (t: number): Solido[] => crollo((mem ??= torreIntera()), t, { largo: 2.5, alto: 1, cima: CIMA });

// ---- La porta ---------------------------------------------------------------------
const LUCE = 2.05, GL = 2.96, ARCHITRAVE = 4.15;
function telaio(): Pezzo[] {
  const l: Pezzo[] = [];
  for (const s of [-1, 1]) {
    terra(l, s > 0 ? LUCE + 0.1 : -GL, s > 0 ? GL : -LUCE - 0.1, 0.6, 130 + s);
    for (const v of [-0.42, 0.42]) palo(l, s * (LUCE + 0.24), v, 0, 5.05, 0.25, 800 + s + v * 4);
    for (let i = 0; i < 2; i++) palo(l, s * (LUCE + 0.62 + i * 0.28), 0, 0, 4.2 + 0.2 * caso(i, s), 0.16, 810 + i * 3 + s);
    // un teschio di bue su ogni montante
    const c = p(s * (LUCE + 0.24), 3.5, 0.72), osso: Materia = { colore: rgb('#e8dfc8') };
    l.push({ s: palla(c, 0.17, osso) }, { s: tubo(c, piu(c, piu([0, -0.34, 0], per(B, 0.06))), 0.13, 0.08, osso) });
    for (const k of [-1, 1]) l.push({ s: tubo(piu(c, per(A, k * 0.12)), piu(piu(c, per(A, k * 0.42)), [0, 0.24, 0]), 0.06, 0.015, osso) });
  }
  for (const v of [-0.42, 0.42]) for (const y of [ARCHITRAVE, ARCHITRAVE + 0.34]) l.push(trave(p(-GL + 0.1, y, v), p(GL - 0.1, y, v), 0.17, 830 + v * 3 + y));
  for (let i = 0; i < 13; i++) l.push(trave(p(-LUCE + (i * 2 * LUCE) / 12, ARCHITRAVE + 0.5, -0.7), p(-LUCE + (i * 2 * LUCE) / 12, ARCHITRAVE + 0.5, 0.7), 0.1, 850 + i));
  for (let i = 0; i < 3; i++) scudo(l, p(-1.2 + i * 1.2, ARCHITRAVE + 0.17, 0.66), A, B, i + 1);
  return l;
}
/** Ciò che resta dei montanti quando la porta viene giù con l'architrave: pali spezzati ai due lati. */
function monconi(): Solido[] {
  const l: Pezzo[] = [];
  for (const s of [-1, 1]) {
    for (const v of [-0.42, 0.42]) palo(l, s * (LUCE + 0.24), v, 0, 1 + 0.9 * caso(s, v, 5), 0.25, 800 + s + v * 4);
    for (let i = 0; i < 2; i++) palo(l, s * (LUCE + 0.62 + i * 0.28), 0, 0, 1.6 + 1.4 * caso(i, s, 6), 0.16, 810 + i * 3 + s);
  }
  return l.map((q) => q.s);
}
function battenti(apri = 0, rotti = 0): Pezzo[] {
  const l: Pezzo[] = [];
  for (const s of [-1, 1]) {
    const a = apri * 1.35, cardine = per(A, s * LUCE), X: V = piu(per(A, -s * Math.cos(a)), per(B, -Math.sin(a))), Z: V = piu(per(B, Math.cos(a)), per(A, -s * Math.sin(a)));
    const q = (u: number, y: number, v = 0): V => piu(piu(cardine, per(X, u)), piu([0, y, 0], per(Z, v)));
    for (let i = 0; i < 8; i++) {
      const u = (i + 0.5) * (LUCE / 8), alto = rotti && caso(i, s, 9) < 0.35 ? 1.3 : 3.55 + 0.12 * caso(i, s);
      l.push({ s: tubo(q(u, 0.05), q(u, alto), 0.13, 0.12, corteccia(900 + i * 3 + s)) });
      if (alto > 2) l.push({ s: tubo(q(u, alto), q(u, alto + 0.26), 0.12, 0.02, legno(PUNTA, i)) });
    }
    for (const y of [0.7, 2.8]) l.push({ s: tubo(q(0.05, y, 0.17), q(LUCE - 0.08, y, 0.17), 0.09, 0.09, corteccia(930 + y * 3 + s)) });
    l.push({ s: tubo(q(0.1, 0.75, 0.18), q(LUCE - 0.12, 2.75, 0.18), 0.08, 0.08, corteccia(940 + s)) });
  }
  return l;
}
/** stato: 0 chiusa, 1 malconcia, 2 aperta */
export const portaLegno = (v: Verso, stato: number): Solido[] => volta([...telaio().map((q) => q.s), ...battenti(stato === 2 ? 1 : 0, stato === 1 ? 1 : 0).map((q) => q.s)], v);
export const crolloPortaLegno = (v: Verso, t: number): Solido[] => volta([...monconi(), ...crollo([...telaio(), ...battenti(0, 1)], t, { largo: 2, alto: 0.25, cima: 5 })], v);
