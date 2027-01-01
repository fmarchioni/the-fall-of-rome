// Atlanti della demo d'assedio, dagli sprite di Age of Empires DE installato su questa macchina.
//   npm run aoe:atlanti  ->  aoe-locale/ (ignorata da git, fuori da public/: non finisce in dist/, zip o catalogo)
//                            src/battaglia/aoeManifest.ts (solo misure)
//   npx vite-node tools/aoe/atlanti.ts suoli  ->  rifà solo i terreni, senza toccare il resto
//   npx vite-node tools/aoe/atlanti.ts fuoco  ->  rifà solo le fiamme delle frecce incendiarie
// Una riga per direzione, una colonna per fotogramma. I colori sono cotti qui: da file:// non si leggono i pixel.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { COLORE_COMANDANTE, COLORE_ROMANO, COMANDANTE, FAZIONI, messaggeroDi, ROMANI, tipo, type Azione, type TipoId } from '../../src/battaglia/dati';
import { BARBARI, DECORI, SUOLI, SUOLO, type Decoro } from '../../src/battaglia/luoghi';
import { writePng, type Image } from '../png';
import { AOE, diretto, EFFETTI, leggi as leggiFile, palette as leggiPalette, PALETTE_DI, rgba, rgba32, SLP_DIR, type Fotogramma, type Rgb, type Slp } from './slp';

/** Lo stesso file serve a più fazioni, la stessa palette a ogni fotogramma: si leggono una volta sola. */
function unaVolta<T>(f: (k: string) => T): (k: string) => T {
  const visti = new Map<string, T>();
  return (k) => {
    if (!visti.has(k)) visti.set(k, f(k));
    return visti.get(k)!;
  };
}
const leggi = unaVolta(leggiFile);
const palette = unaVolta(leggiPalette);

const OUT = 'aoe-locale';
const LUCE = 1.12;
// I decay (cadaveri) hanno pixel che slp.ts non legge bene (escono a righe): a terra resta l'ultimo fotogramma della morte.
const AZIONI: Record<Azione, { file: string; n: number; dir: number[] }> = {
  walk: { file: 'walkA', n: 30, dir: [0, 2, 6, 8, 10, 14] },
  attack: { file: 'attackA', n: 30, dir: [0, 2, 6, 8, 10, 14] },
  idle: { file: 'idleA', n: 20, dir: [0, 8] },
  death: { file: 'deathA', n: 24, dir: [0, 8] },
};

interface Foglio { cw: number; ch: number; ax: number; ay: number; n: number; dir: number[] }
const manifesto: Record<string, Foglio> = {};
const grigi = palette('playercolor_grey.pal');

/** La palette della squadra in un colore qualunque: la luce viene dalla palette grigia di AoE. */
function squadra(hex: string): Rgb[] {
  const c = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
  const max = Math.max(...grigi.map((g) => g[1]));
  return grigi.map((g) => {
    const l = (g[1] / max) * 1.55;
    return c.map((v) => Math.min(255, Math.round(l <= 1 ? v * l : v + (255 - v) * (l - 1)))) as Rgb;
  });
}

function atlante(nome: string, colore: string, s: Slp, righe: Fotogramma[][], dir: number[], chiave: string): void {
  const tutti = righe.flat();
  const ax = Math.max(...tutti.map((f) => f.hx)) + 1, ay = Math.max(...tutti.map((f) => f.hy)) + 1;
  const cw = ax + Math.max(...tutti.map((f) => f.w - f.hx)) + 1, ch = ay + Math.max(...tutti.map((f) => f.h - f.hy)) + 1;
  const n = righe[0].length;
  const img: Image = { width: cw * n, height: ch * righe.length, data: new Uint8Array(cw * n * ch * righe.length * 4) };
  const tinta = squadra(colore);
  righe.forEach((riga, r) => riga.forEach((f, k) => {
    const px = diretto(f) ? rgba32(s, f) : rgba(s, f, palette(PALETTE_DI[(f.props >> 16) & 255] ?? '01_units.pal'), tinta).px;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const o = (y * f.w + x) * 4;
      if (!px[o + 3]) continue;
      const d = ((r * ch + ay - f.hy + y) * img.width + k * cw + ax - f.hx + x) * 4;
      for (let q = 0; q < 3; q++) img.data[d + q] = Math.min(255, px[o + q] * LUCE);
      img.data[d + 3] = px[o + 3];
    }
  }));
  writePng(`${OUT}/${nome}.png`, img);
  manifesto[chiave] = { cw, ch, ax, ay, n, dir };
}

/**
 * Un terreno che si ripete senza giunte: un periodo esatto (2560x1280 px di AoE), ridotto alla misura di SUOLO.
 * Ogni file t_* ha 256 rombi di 161x81 che formano un quadrato di 16x16:
 * il fotogramma r*16+c sta a destra-in basso di r e a destra-in alto di c (verificato confrontando i bordi).
 */
const SCALA_SUOLO = SUOLO.w / 2560;
function suolo(nome: string, file: string): void {
  const s = leggi(`${SLP_DIR}/${file}_x2.slp`), { w, h } = SUOLO;
  const gw = Math.ceil(w / SCALA_SUOLO) + 2, gh = Math.ceil(h / SCALA_SUOLO) + 2, grande = new Uint8Array(gw * gh * 3);
  for (let r = -24; r < 40; r++) for (let c = -40; c < 40; c++) {
    const X = (r + c) * 80 - 80, Y = (r - c) * 40 - 40;
    if (X >= gw || Y >= gh || X < -161 || Y < -81) continue;
    const f = s.fotogrammi[(((r % 16) + 16) % 16) * 16 + (((c % 16) + 16) % 16)], px = rgba32(s, f);
    for (let y = Math.max(0, -Y); y < f.h && Y + y < gh; y++) for (let x = Math.max(0, -X); x < f.w && X + x < gw; x++) {
      const o = (y * f.w + x) * 4;
      if (px[o + 3]) grande.set(px.subarray(o, o + 3), ((Y + y) * gw + X + x) * 3);
    }
  }
  const img: Image = { width: w, height: h, data: new Uint8Array(w * h * 4) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let q = 0; q < 4; q++) {
    if (q === 3) { img.data[(y * w + x) * 4 + 3] = 255; continue; }
    let v = 0;
    for (const dy of [0.25, 0.75]) for (const dx of [0.25, 0.75]) v += grande[(Math.floor((y + dy) / SCALA_SUOLO) * gw + Math.floor((x + dx) / SCALA_SUOLO)) * 3 + q];
    img.data[(y * w + x) * 4 + q] = v / 4;
  }
  writePng(`${OUT}/suolo-${nome}.png`, img);
}
/** Una fiamma che si ripete: `n` dei primi `per` fotogrammi, dalla misura x4 ridotta a metà, così i bordi sono morbidi. */
function fuoco(nome: string, file: string, per: number, n: number): void {
  const s = leggi(`${SLP_DIR}/${file}_x4.slp`), pal = palette(EFFETTI), ff = Array.from({ length: n }, (_, k) => s.fotogrammi[Math.floor((k * per) / n)]);
  const meta = (v: number) => Math.ceil(v / 2) + 1, max = (f: (x: Fotogramma) => number) => Math.max(...ff.map(f));
  const ax = meta(max((f) => f.hx)), ay = meta(max((f) => f.hy)), cw = ax + meta(max((f) => f.w - f.hx)), ch = ay + meta(max((f) => f.h - f.hy));
  const img: Image = { width: cw * n, height: ch, data: new Uint8Array(cw * n * ch * 4) };
  ff.forEach((f, k) => {
    const { px } = rgba(s, f, pal, pal);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const somma = [0, 0, 0];
      let pieni = 0;
      for (const dy of [0, 1]) for (const dx of [0, 1]) {
        const X = (x - ax) * 2 + dx + f.hx, Y = (y - ay) * 2 + dy + f.hy, o = (Y * f.w + X) * 4;
        // Pochi pixel alla base escono scuri o verdi: non sono fuoco.
        if (X < 0 || Y < 0 || X >= f.w || Y >= f.h || !px[o + 3] || px[o] < 150 || px[o] < px[o + 1]) continue;
        for (let q = 0; q < 3; q++) somma[q] += px[o + q];
        pieni++;
      }
      if (pieni) img.data.set([...somma.map((v) => Math.round(v / pieni)), Math.round((pieni / 4) * 255)], (y * img.width + k * cw + x) * 4);
    }
  });
  writePng(`${OUT}/${nome}.png`, img);
  manifesto[nome] = { cw, ch, ax, ay, n, dir: [0] };
}
function fuochi(): void {
  fuoco('fiamma', 'e_all_fire5small', 60, 30);
  fuoco('freccia-accesa', 'e_all_arrow_fire', 60, 15); // la prima direzione: verso destra
}
if (!existsSync(SLP_DIR)) throw new Error(`Age of Empires DE non trovato in ${AOE}`);
if (process.argv.includes('suoli')) {
  mkdirSync(OUT, { recursive: true });
  for (const [nome, { file }] of Object.entries(SUOLI)) suolo(nome, file);
  console.log('terreni rifatti');
  process.exit(0);
}
if (process.argv.includes('fuoco')) {
  fuochi();
  const file = 'src/battaglia/aoeManifest.ts', righe = readFileSync(file, 'utf8').split('\n').filter((r) => !Object.keys(manifesto).some((k) => r.startsWith(`  '${k}':`)));
  righe.splice(righe.findIndex((r) => r.startsWith('};')), 0, ...Object.entries(manifesto).map(([k, v]) => `  '${k}': ${JSON.stringify(v)},`));
  writeFileSync(file, righe.join('\n'));
  console.log('fiamme rifatte');
  process.exit(0);
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/suoni`, { recursive: true });

function unita(id: TipoId, fazione: string, colore: string, azioni = Object.keys(AZIONI) as Azione[]): void {
  for (const azione of azioni) {
    const a = AZIONI[azione];
    const s = leggi(`${SLP_DIR}/u_all_${id}_${tipo(id).file?.[azione] ?? a.file}_x2.slp`);
    // shortsword_walkA ne ha 969 (9 in più in coda): la parte intera dà i 60 giusti per direzione.
    const per = Math.floor(s.fotogrammi.length / 16);
    const n = Math.min(a.n, per);
    // La morte finisce sull'ultimo fotogramma (l'uomo a terra), i cicli no.
    const k = (i: number) => (azione === 'death' ? Math.round((i * (per - 1)) / (n - 1)) : Math.floor((i * per) / n));
    const righe = a.dir.map((d) => Array.from({ length: n }, (_, i) => s.fotogrammi[d * per + k(i)]));
    atlante(`${id}-${azione}-${fazione}`, colore, s, righe, a.dir, `${id}-${azione}`);
  }
}
for (const id of Object.values(ROMANI)) unita(id, 'romani', COLORE_ROMANO);
for (const f of FAZIONI) {
  for (const id of Object.keys(f.truppe) as TipoId[]) unita(id, f.id, f.colore);
  // Chi viene a trattare: se quel cavaliere non è già fra le truppe, bastano il passo e la sosta.
  if (!f.truppe[messaggeroDi(f.id)]) unita(messaggeroDi(f.id), f.id, f.colore, ['walk', 'idle']);
}
unita(COMANDANTE, 'comandante', COLORE_COMANDANTE, ['walk', 'idle']);

function edificio(nome: string, file: string, fotogrammi: readonly number[], colore = COLORE_ROMANO): void {
  const s = leggi(`${SLP_DIR}/${file}_x2.slp`);
  atlante(nome, colore, s, [fotogrammi.map((k) => s.fotogrammi[k])], [0], nome);
}
edificio('mura', 'b_rom_wall_medium', [2]);
edificio('mura-rotte', 'b_rom_wall_medium_damage2', [2]);
edificio('torre', 'b_rom_tower', [0]);
edificio('torre-crollo', 'b_rom_tower_destruction', Array.from({ length: 15 }, (_, k) => Math.round((k * 59) / 14)));
for (const [nome, [file, fotogrammi]] of Object.entries(DECORI)) edificio(nome, file, fotogrammi, BARBARI.includes(nome as Decoro) ? '#8a6a48' : COLORE_ROMANO);

for (const [nome, { file }] of Object.entries(SUOLI)) suolo(nome, file);

fuochi();

const SUONI: Record<string, string[]> = {
  freccia: [1, 2, 3, 4].map((k) => `archer_shot${k}`),
  pietra: [1, 2, 3].map((k) => `slinger_attack${k}`),
  spada: [1, 2, 3, 4, 5].map((k) => `shortswordsman_attack${k}`),
  clava: [1, 2, 3, 4].map((k) => `clubman_attack${k}`),
  cavallo: [1, 2, 3].map((k) => `cavalry_attack${k}`),
  morte: [1, 2, 3, 4, 6].map((k) => `soldier_die_0${k}`),
  crollo: [1, 2].map((k) => `building_destroyed${k}`),
};
const suoni: Record<string, number> = {};
for (const [nome, file] of Object.entries(SUONI)) {
  file.forEach((f, k) => copyFileSync(`${AOE}/Sounds/${f}.wav`, `${OUT}/suoni/${nome}${k}.wav`));
  suoni[nome] = file.length;
}

writeFileSync('src/battaglia/aoeManifest.ts', `// Generato da tools/aoe/atlanti.ts: solo le misure degli atlanti. Le immagini stanno in aoe-locale/ (ignorata da git).
export interface Foglio { cw: number; ch: number; ax: number; ay: number; n: number; dir: number[] }
export const FOGLI: Record<string, Foglio> = {
${Object.entries(manifesto).map(([k, v]) => `  '${k}': ${JSON.stringify(v)},`).join('\n')}
};
export const SUONI: Record<string, number> = ${JSON.stringify(suoni)};
`);
console.log(`${Object.keys(manifesto).length} fogli in ${OUT}/`);
