// Le macchine d'assedio dei barbari e degli imperi orientali: l'ariete con la tettoia e l'onagro.
// Stesso spazio degli uomini: x avanti, y in alto, z a destra, metri. L'ariete è quello del gioco gemello Alto Medioevo.
import { per, piu, type Materia, type Solido, type V } from './render';
import { CUOIO, FERRO, LAMA, OTTONE, ROTOLA, STIVALE, TAU, morbido, palla, pelo, piede, rgb, ruotaY, sfera, stoffa, tubo, type AzioneId } from './mattoni';

const asse = (c: string): Materia => ({ colore: rgb(c), trama: (x, y, z, b) => per(b, 0.88 + 0.12 * Math.sin(y * 13 + Math.sin(Math.atan2(z, x) * 3) * 2)) });
const QUERCIA = asse('#946a3c'), SCURO = asse('#6e4a28'), CHIARO = asse('#b08850'), CORDA: Materia = { colore: rgb('#cdb98a'), trama: (_x, y, _z, b) => per(b, Math.sin(y * 30) > 0 ? 1 : 0.72) };
const scatola = (c: V, x: number, y: number, z: number, m: Materia): Solido => ({ forma: 'scatola', c, X: [x, 0, 0], Y: [0, y, 0], Z: [0, 0, z], k: 1, m });

/** Ruota piena di assi, cerchiata di ferro, girata di `giro`. */
function ruota(c: V, r: number, giro: number): Solido[] {
  const a = Math.cos(giro), b = Math.sin(giro), s = Math.sign(c[2]);
  return [{ forma: 'tronco', c, X: [r * a, -r * b, 0], Y: [0, 0, 0.05], Z: [r * b, r * a, 0], k: 1, m: { colore: rgb('#8a6236'), trama: (x, _y, z, q) => (Math.hypot(x, z) > 0.88 ? per(FERRO.colore, 0.75) : Math.abs(x) < 0.05 || Math.abs(Math.abs(x) - 0.5) < 0.04 ? per(q, 0.5) : Math.abs(z) < 0.13 ? per(q, 0.72) : q) } },
    tubo([c[0], c[1], c[2] - 0.03 * s], [c[0], c[1], c[2] + 0.12 * s], 0.075, 0.055, FERRO)];
}
/** Le gambe di chi spinge. */
const gambe = (x: number, z: number, q: number): Solido[] => { const p = piu(piede(q, 0.3, 0.12, z).p, [x, 0.07, 0]); return [tubo(p, [x + 0.05, 0.62, z * 0.95], 0.05, 0.075, stoffa(rgb('#6b5a42'))), sfera(piu(p, [0.05, -0.02, 0]), [0.12, 0, 0], [0, 0.05, 0], [0, 0, 0.05], STIVALE)]; };

function ariete(az: AzioneId, t: number): Solido[] {
  const va = az === 'walk', giro = va ? -t * TAU * 1.5 : 0, crolla = az === 'death' ? morbido(0.05, 0.6, t) : 0, su = va ? 0.012 * Math.cos(t * TAU * 6) : 0;
  const telaio: Solido[] = [], tetto: Solido[] = [], trave: Solido[] = [], ruote: Solido[] = [], y = 0.52 + su, L = 1.45;
  for (const s of [1, -1]) {
    telaio.push(scatola([0, y, 0.62 * s], L, 0.07, 0.07, QUERCIA));
    for (const x of [-1.2, 0, 1.2]) telaio.push(tubo([x, y, 0.62 * s], [x, 1.32, 0.6 * s], 0.055, 0.05, SCURO), tubo([x, 1.32, 0.6 * s], [x, 1.98, 0], 0.05, 0.045, SCURO));
    for (const x of [-0.95, 0.95]) ruote.push(...ROTOLA(ruota([x, 0.36, 0.78 * s], 0.36, giro + (x > 0 ? 0.4 : 0)), [x, 0, 0.78 * s], 'x', 1.35 * crolla * s, [0, 0.03 * crolla, 0.22 * crolla * s]));
    const giu: V = [0, -0.42, 0.45 * s], falda: Materia = { colore: rgb('#9a7142'), trama: (x, _y, z, b) => per(b, ((z + 1) * 5) % 1 < 0.12 ? 0.5 : 0.82 + 0.14 * Math.sin(Math.floor((z + 1) * 5) * 7.3 + x * 3)) };
    tetto.push({ forma: 'scatola', c: [0, 1.68, 0.4 * s], X: [L + 0.12, 0, 0], Y: [0, 0.022, 0.02 * s], Z: giu, k: 1, m: falda });
    for (const [x, r] of [[-0.85, 0.34], [0.05, 0.4], [0.92, 0.32]]) tetto.push({ ...scatola([x, 1.735, 0.44 * s], r, 0, 0, pelo(rgb(r > 0.38 ? '#a08a70' : '#7a5638'))), Y: [0, 0.02, 0.019 * s], Z: per(giu, 0.76), taglio: (X, _y, Z) => Math.abs(X) < 0.82 + 0.16 * Math.sin(Z * 6 + x * 5) && Math.abs(Z) < 0.86 + 0.12 * Math.sin(X * 7 + x) });
    if (va) for (const x of [-0.7, 0.35]) telaio.push(...gambe(x, 0.4 * s, t * 2 + (s > 0 ? 0 : 0.5) + x));
  }
  for (const x of [-1.2, 1.2]) telaio.push(tubo([x, y, -0.66], [x, y, 0.66], 0.06, 0.06, SCURO));
  tetto.push(tubo([-L - 0.2, 2.1, 0], [L + 0.2, 2.1, 0], 0.07, 0.07, QUERCIA));
  // La trave: indietro piano, avanti di colpo a metà del tempo.
  const v = az === 'attack' ? -0.55 * morbido(0.02, 0.36, t) * (1 - morbido(0.38, 0.5, t)) + 0.5 * morbido(0.38, 0.5, t) * (1 - morbido(0.54, 0.95, t)) : va ? 0.04 * Math.sin(t * TAU * 3) : 0, ty = 0.98 + 0.16 * v * v;
  trave.push(tubo([-1.5 + v, ty, 0], [1.72 + v, ty, 0], 0.15, 0.17, CHIARO), tubo([1.66 + v, ty, 0], [1.9 + v, ty, 0], 0.2, 0.19, FERRO), tubo([1.9 + v, ty, 0], [2.14 + v, ty, 0], 0.19, 0.06, { ...LAMA, colore: rgb('#a8afb8') }), tubo([1.6 + v, ty, 0], [1.68 + v, ty, 0], 0.215, 0.215, OTTONE));
  for (const x of [-0.8, 0.8]) for (const s of [1, -1]) trave.push(tubo([x + v, ty + 0.1, 0.08 * s], [x, 1.86, 0.06 * s], 0.02, 0.02, CORDA));
  if (!crolla) return [...telaio, ...tetto, ...trave, ...ruote];
  const siede = (l: Solido[], a: number, giu: number): Solido[] => ROTOLA(l, [0.4, 0.5, 0], 'z', a * crolla, [0, giu * crolla, 0]);
  return [...siede(ROTOLA(telaio, [0, 0.3, 0], 'x', 0.35 * crolla, [0, 0, 0]).map((o) => ({ ...o, c: [o.c[0], o.c[1] * (1 - 0.55 * crolla) + 0.03, o.c[2]] as V, Y: per(o.Y, 1 - 0.35 * crolla) })), 0.06, 0), ...ROTOLA(tetto, [0, 1.6, 0], 'x', 0.42 * crolla, [-0.1 * crolla, -0.98 * crolla, 0.2 * crolla]), ...siede(trave, -0.05, -0.78), ...ruote];
}

/** L'onagro: telaio basso su ruote, matassa ritorta, un braccio solo con la fionda che sbatte contro il cuscino. */
function onagro(az: AzioneId, t: number): Solido[] {
  const va = az === 'walk', giro = va ? -t * TAU * 1.5 : 0, crolla = az === 'death' ? morbido(0.05, 0.6, t) : 0, l: Solido[] = [], y = 0.55, PERNO: V = [0.1, y + 0.05, 0];
  for (const s of [1, -1]) {
    l.push(scatola([0, y, 0.5 * s], 1.4, 0.13, 0.09, QUERCIA), tubo([0.55, y, 0.5 * s], [0.72, 1.75, 0.46 * s], 0.09, 0.075, QUERCIA), tubo([1.3, y, 0.5 * s], [0.72, 1.6, 0.47 * s], 0.06, 0.055, SCURO));
    for (const x of [-1.0, 1.0]) l.push(...ROTOLA(ruota([x, 0.34, 0.68 * s], 0.34, giro + (x > 0 ? 0.4 : 0)), [x, 0, 0.68 * s], 'x', 1.35 * crolla * s, [0, 0.03 * crolla, 0.2 * crolla * s]));
    l.push(tubo([0.1, y, 0.56 * s], [0.1, y, 0.74 * s], 0.17, 0.17, FERRO));
    if (va) for (const x of [-1.5]) l.push(...gambe(x, 0.35 * s, t * 2 + (s > 0 ? 0 : 0.5)), tubo([x + 0.05, 0.62, 0.33 * s], [x + 0.22, 1.2, 0.3 * s], 0.13, 0.17, stoffa(rgb('#7a5a34'))), palla([x + 0.3, 1.42, 0.29 * s], 0.12, { colore: rgb('#d79a72') }), tubo([x + 0.25, 1.15, 0.3 * s], [-1.35, 0.85, 0.42 * s], 0.05, 0.04, { colore: rgb('#d79a72') }));
  }
  for (const x of [-1.25, 1.3]) l.push(tubo([x, y, -0.56], [x, y, 0.56], 0.075, 0.075, SCURO));
  l.push(tubo([0.1, y, -0.5], [0.1, y, 0.5], 0.15, 0.15, CORDA), tubo([0.72, 1.7, -0.56], [0.72, 1.7, 0.56], 0.085, 0.085, SCURO), tubo([0.62, 1.68, -0.32], [0.62, 1.68, 0.32], 0.15, 0.15, CUOIO));
  // Il braccio: giù all'indietro, scatta a metà del tempo, poi l'argano lo riporta.
  const BASSO = Math.PI * 0.97, ALTO = Math.PI * 0.6, scatto = morbido(0.42, 0.5, t), a = az === 'attack' ? BASSO + (ALTO - BASSO) * scatto * (1 - morbido(0.68, 0.98, t)) + (t > 0.5 ? 0.12 * Math.sin((t - 0.5) * 60) * Math.exp(-(t - 0.5) * 14) : 0) : BASSO;
  const cima = piu(PERNO, [1.65 * Math.cos(a), 1.65 * Math.sin(a), 0]), braccio: Solido[] = [tubo(PERNO, cima, 0.1, 0.065, CHIARO)], tasca = piu(cima, az === 'attack' && t > 0.45 && t < 0.72 ? [0.25, 0.1, 0] : [-0.12, -0.12, 0]);
  braccio.push(tubo(cima, tasca, 0.03, 0.03, CORDA), sfera(tasca, [0.18, 0, 0], [0, 0.09, 0], [0, 0, 0.16], CUOIO));
  if ((az === 'attack' && (t < 0.47 || t > 0.95)) || az === 'idle') braccio.push(sfera(piu(tasca, [0, 0.14, 0]), [0.17, 0, 0], [0, 0.15, 0], [0, 0, 0.16], { colore: rgb('#8f897e') }));
  l.push(...ROTOLA(braccio, PERNO, 'z', 0.12 * crolla, [0, 0, 0]));
  return crolla ? ROTOLA(l, [0, 0.2, 0], 'x', 0.22 * crolla, [0, 0, 0]).map((o) => ({ ...o, c: [o.c[0], o.c[1] * (1 - 0.5 * crolla) + 0.04, o.c[2] * (1 + 0.15 * crolla)] as V })) : l;
}

export type MacchinaId = 'ariete' | 'onagro';
/** `d`: direzione 0-15, 0 est, in senso orario. */
export const macchina = (id: MacchinaId, az: AzioneId, t: number, d: number): Solido[] => {
  const g = (v: V) => ruotaY(v, (d * Math.PI) / 8);
  return (id === 'ariete' ? ariete : onagro)(az, t).map((o) => ({ ...o, c: g(o.c), X: g(o.X), Y: g(o.Y), Z: g(o.Z) }));
};
