// Decoder degli sprite di Age of Empires DE (il primo AoE), dall'installazione locale.
// Grafica di Microsoft, per uso personale: le immagini estratte non vanno pubblicate.
// Formato verificato il 2026-12-24 (vedi docs/battaglie-aoe.md, sezione 2).
//
//   File "4.2P": intestazione di 8 byte ("4.2P" + lunghezza decompressa uint32 LE), poi un blocco LZ4 grezzo.
//   Decompresso: SLP "4.0X" (unità, edifici, proiettili) oppure "2.0N" (cartella classic/, grafica del 1997).
//
// Per vedere cosa c'è in un file: tools/aoe/galleria.ts.

import { readFileSync } from 'node:fs';
import type { Image } from '../png';

export const AOE = 'C:/XboxGames/Age of Empires Definitive Edition/Content/Assets';
export const SLP_DIR = `${AOE}/SLP`;
const PAL_DIR = `${AOE}/Palettes`;

export type Rgb = [number, number, number];

/** LZ4 a blocchi (senza la cornice dei frame LZ4). */
export function lz4(src: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size);
  let i = 0;
  let o = 0;
  while (i < src.length) {
    const t = src[i++];
    let lit = t >> 4;
    if (lit === 15) {
      let b: number;
      do { b = src[i++]; lit += b; } while (b === 255);
    }
    out.set(src.subarray(i, i + lit), o);
    i += lit;
    o += lit;
    if (i >= src.length) break;
    const off = src[i] | (src[i + 1] << 8);
    i += 2;
    let m = t & 15;
    if (m === 15) {
      let b: number;
      do { b = src[i++]; m += b; } while (b === 255);
    }
    m += 4;
    for (let k = 0; k < m; k++, o++) out[o] = out[o - off];
  }
  return out.subarray(0, o);
}

/** Il file decompresso (i "4.2P" sono LZ4, gli altri si leggono così come sono). */
export function apri(file: string): Buffer {
  const b = readFileSync(file);
  if (b.toString('latin1', 0, 4) !== '4.2P') return b;
  return Buffer.from(lz4(b.subarray(8), b.readUInt32LE(4)));
}

/** Una palette JASC-PAL di Assets/Palettes (256 colori). */
export function palette(nome: string): Rgb[] {
  return readFileSync(`${PAL_DIR}/${nome}`, 'latin1').split(/\r?\n/).slice(3).filter(Boolean)
    .map((l) => l.trim().split(/\s+/).map(Number) as Rgb);
}

/**
 * Palette dei colori, dal byte 2 di `props` del fotogramma (Palettes/palettes.conf):
 * 1 unità, 2 natura, 3-6 edifici (6 = romani), 55-62 colori dei giocatori.
 */
export const PALETTE_DI: Record<number, string> = {
  1: '01_units.pal', 2: '02_nature.pal', 3: '03_buildings_stonetool.pal', 4: '04_buildings_greek.pal',
  5: '05_buildings_babylon.pal', 6: '06_buildings_roman.pal', 7: '07_nature_tree_conifers.pal', 8: '08_nature_tree_palms.pal',
  9: '09_buildings_asian.pal', 10: '10_buildings_egypt.pal',
  55: 'playercolor_blue.pal', 56: 'playercolor_red.pal', 57: 'playercolor_yellow.pal', 58: 'playercolor_brown.pal',
  59: 'playercolor_orange.pal', 60: 'playercolor_green.pal', 61: 'playercolor_purple.pal', 62: 'playercolor_teal.pal',
};
/** I colori dei giocatori: i pixel della squadra sono indici in una di queste palette. */
export const GIOCATORI = ['blue', 'red', 'yellow', 'brown', 'orange', 'green', 'purple', 'teal', 'grey'] as const;
export type Giocatore = (typeof GIOCATORI)[number];

export interface Fotogramma {
  cmd: number;
  out: number;
  props: number;
  w: number;
  h: number;
  /** il punto d'appoggio (i piedi dell'unità, il centro della base di un edificio), dall'angolo in alto a sinistra */
  hx: number;
  hy: number;
}
export interface Slp {
  b: Buffer;
  versione: string;
  fotogrammi: Fotogramma[];
  /** v4: i fotogrammi secondari (ombre), uno per fotogramma */
  ombre: Fotogramma[];
}

function info(b: Buffer, p: number): Fotogramma {
  return {
    cmd: b.readUInt32LE(p), out: b.readUInt32LE(p + 4), props: b.readUInt32LE(p + 12),
    w: b.readInt32LE(p + 16), h: b.readInt32LE(p + 20), hx: b.readInt32LE(p + 24), hy: b.readInt32LE(p + 28),
  };
}

export function leggi(file: string): Slp {
  const b = apri(file);
  const versione = b.toString('latin1', 0, 4);
  if (versione.startsWith('4.')) {
    const n = b.readUInt16LE(4), main = b.readUInt32LE(16), sec = b.readUInt32LE(20);
    return {
      b, versione,
      fotogrammi: Array.from({ length: n }, (_, k) => info(b, main + k * 32)),
      ombre: sec ? Array.from({ length: n }, (_, k) => info(b, sec + k * 32)) : [],
    };
  }
  // 2.0N (classic/): 32 byte di intestazione, poi 32 byte per fotogramma
  const n = b.readUInt32LE(4);
  return { b, versione, fotogrammi: Array.from({ length: n }, (_, k) => info(b, 32 + k * 32)), ombre: [] };
}

/** I fotogrammi con pixel BGRA a 32 bit (fuoco, fumo, polvere): questo decoder non li legge ancora. */
export const a32bit = (f: Fotogramma) => (f.props & 0x08000000) !== 0;

/**
 * I pixel RGBA di un fotogramma a 8 bit. `colori` è la palette del fotogramma (PALETTE_DI[(props >> 16) & 255]),
 * `squadra` quella del giocatore. Con `maschera` i pixel della squadra escono in un secondo strato: R = 255, G = la loro luce
 * (l'indice nella palette del giocatore), per ritingerli nel gioco con un colore qualunque.
 */
export function rgba(s: Slp, f: Fotogramma, colori: Rgb[], squadra: Rgb[]): { px: Uint8Array; maschera: Uint8Array } {
  if (a32bit(f)) throw new Error('fotogramma a 32 bit: non ancora decodificato (vedi docs/battaglie-aoe.md)');
  const { b } = s;
  const px = new Uint8Array(f.w * f.h * 4);
  const maschera = new Uint8Array(f.w * f.h * 4);
  for (let y = 0; y < f.h; y++) {
    const sx = b.readUInt16LE(f.out + y * 4), dx = b.readUInt16LE(f.out + y * 4 + 2);
    if (sx === 0x8000 || dx === 0x8000) continue; // riga vuota
    let x = sx;
    let i = b.readUInt32LE(f.cmd + y * 4);
    const metti = (c: Rgb, a = 255) => {
      if (x < f.w) {
        const o = (y * f.w + x) * 4;
        px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = a;
      }
      x++;
    };
    const dellaSquadra = (v: number) => {
      if (x < f.w) {
        const o = (y * f.w + x) * 4;
        maschera[o] = 255; maschera[o + 1] = v; maschera[o + 3] = 255;
      }
      metti(squadra[v]);
    };
    for (;;) {
      const c = b[i++], lo = c & 0x0f;
      if (lo === 0x0f) break; // fine riga
      const n4 = () => (c >> 4) || b[i++];
      if ((c & 3) === 0) for (let k = c >> 2; k--;) metti(colori[b[i++]]); // pixel
      else if ((c & 3) === 1) x += c >> 2; // salta
      else if (lo === 0x02) { let n = ((c & 0xf0) << 4) + b[i++]; while (n--) metti(colori[b[i++]]); }
      else if (lo === 0x03) x += ((c & 0xf0) << 4) + b[i++];
      else if (lo === 0x06) { let n = n4(); while (n--) dellaSquadra(b[i++]); }
      else if (lo === 0x07) { let n = n4(); const v = b[i++]; while (n--) metti(colori[v]); }
      else if (lo === 0x0a) { let n = n4(); const v = b[i++]; while (n--) dellaSquadra(v); }
      else if (lo === 0x0b) { let n = n4(); while (n--) metti([0, 0, 0], 100); } // ombra trasparente
      else if (lo === 0x0e) { const e = c >> 4; if (e === 4 || e === 6) x++; else if (e === 5 || e === 7) x += b[i++]; } // contorni dietro gli edifici: non si disegnano
      else throw new Error(`comando 0x${c.toString(16)} non previsto`);
    }
  }
  return { px, maschera };
}

/** Le unità hanno 16 direzioni, da est in senso orario (0 est, 4 sud verso chi guarda, 8 ovest, 12 nord). */
export const DIREZIONI = 16;
export const perDirezione = (s: Slp) => s.fotogrammi.length / DIREZIONI;

/** Un foglio di prova: una riga per direzione, un fotogramma ogni `passo`, su un prato. */
export function foglio(file: string, giocatore: Giocatore = 'red', passo = 5): Image {
  const s = leggi(file);
  const dir = s.fotogrammi.length % DIREZIONI === 0 && s.fotogrammi.length >= DIREZIONI ? DIREZIONI : 1;
  const n = s.fotogrammi.length / dir;
  const cols = Math.ceil(n / passo);
  const cw = Math.max(...s.fotogrammi.map((f) => f.w)) + 4, ch = Math.max(...s.fotogrammi.map((f) => f.h)) + 4;
  const img: Image = { width: cw * cols, height: ch * dir, data: new Uint8Array(cw * cols * ch * dir * 4) };
  for (let p = 0; p < img.data.length; p += 4) img.data.set([90, 120, 70, 255], p);
  const squadra = palette(`playercolor_${giocatore}.pal`);
  for (let d = 0; d < dir; d++) for (let c = 0; c < cols; c++) {
    const f = s.fotogrammi[d * n + c * passo];
    if (!f || a32bit(f)) continue;
    const nome = s.versione.startsWith('4.') ? PALETTE_DI[(f.props >> 16) & 255] ?? '01_units.pal' : '01_units.pal';
    const { px } = rgba(s, f, palette(nome), squadra);
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const o = (y * f.w + x) * 4;
      if (px[o + 3] === 255) img.data.set(px.subarray(o, o + 3), ((d * ch + y + 2) * img.width + c * cw + x + 2) * 4);
    }
  }
  return img;
}

/** I fotogrammi BGRA senza palette (terreni, decalcomanie, rupi): si leggono con `rgba32`. */
export const diretto = (f: Fotogramma) => !a32bit(f) && (f.props & 7) === 7;

/**
 * Pixel RGBA di un fotogramma `diretto`. Stessi comandi degli altri, ma ogni pixel è BGRA: pieni con i comandi
 * normali, sfumati con 0x9e (colore già moltiplicato per l'opacità, e quarto byte = trasparenza).
 */
export function rgba32(s: Slp, f: Fotogramma): Uint8Array {
  const { b } = s, px = new Uint8Array(f.w * f.h * 4);
  for (let y = 0; y < f.h; y++) {
    const sx = b.readUInt16LE(f.out + y * 4);
    if (sx === 0x8000 || b.readUInt16LE(f.out + y * 4 + 2) === 0x8000) continue;
    let x = sx, i = b.readUInt32LE(f.cmd + y * 4);
    const metti = (sfumato: boolean) => {
      if (x < f.w) {
        const o = (y * f.w + x) * 4, a = sfumato ? 255 - b[i + 3] : 255;
        for (let q = 0; q < 3; q++) px[o + q] = a ? Math.min(255, (b[i + 2 - q] * 255) / a) : 0;
        px[o + 3] = a;
      }
      x++;
      i += 4;
    };
    for (;;) {
      const c = b[i++], lo = c & 0x0f;
      if (lo === 0x0f) break;
      let n: number;
      if ((c & 3) === 0) { for (n = c >> 2; n > 0; n--) metti(false); }
      else if ((c & 3) === 1) x += c >> 2;
      else if (lo === 0x02) { for (n = ((c & 0xf0) << 4) + b[i++]; n > 0; n--) metti(false); }
      else if (lo === 0x03) x += ((c & 0xf0) << 4) + b[i++];
      else if (c === 0x9e) { for (n = b[i++]; n > 0; n--) metti(true); }
      else if (lo === 0x07) { n = (c >> 4) || b[i++]; const da = i; for (; n > 0; n--) { i = da; metti(false); } i = da + 4; }
      else throw new Error(`comando 0x${c.toString(16)} non previsto (32 bit)`);
    }
  }
  return px;
}
