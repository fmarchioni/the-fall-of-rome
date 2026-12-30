// Prepara la mappa moderna (docs/prompt-mappa.md); serve ImageMagick 7.
//   assets/mappa/mappa.jpeg     ->  src/ui/mappa.ts       (il dipinto, senza colori politici, incorporato)
//   assets/mappa/maschera.jpeg  ->  src/data/mapShapes.ts (sagome delle province, contatti, rotte)
//   npm run mappa
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { LABEL_ANCHORS, MAP_HEIGHT, MAP_ROWS, MAP_WIDTH } from '../src/data/mapGrid';
import { PROVINCES } from '../src/data/provinces';

const W = 1360, H = 765;
/** Unità della mappa del gioco: le stesse 248 caselle in larghezza della griglia originale. */
const U = MAP_WIDTH / W;
const MARE = -1, NEUTRO = -2;
/** Dove si scrive il nome della provincia (le pedine stanno sopra), in pixel su 1600x900. */
const NOMI: Record<string, [number, number]> = {
  ITALIA: [652, 484], GALLIA: [380, 500], BRITANNIA: [228, 265], HISPANIA: [200, 742], ILLYRIA: [729, 381], AFRICA: [570, 800],
  PONTUS: [1262, 342], ASIA: [1200, 471], THRACIA: [1005, 385], MACEDONIA: [950, 529], DACIA: [868, 406], ORIENTIS: [1452, 516],
  AEGYPTUS: [1290, 826], HIBERNIA: [70, 205], CALEDONIA: [160, 122], PHAZANIA: [570, 870], FRISIA: [465, 185], HELVETIA: [545, 240],
  GERMANIA: [826, 124], MORAVIA: [705, 205], MOESIA: [890, 235], BOSPORUS: [1010, 132], SARMATIA: [1316, 115], ARABIA: [1550, 610],
  ARMENIA: [1440, 150], PERSIA: [1545, 330],
};

const rgb = execFileSync('magick', ['assets/mappa/maschera.jpeg', '-resize', `${W}x${H}!`, '-depth', '8', 'rgb:-'], { maxBuffer: W * H * 3 + 1024 });
const px = (i: number) => [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
const scarto = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// 1. Colore di ogni provincia: quello al centro della sua sagoma originale.
const tinte = PROVINCES.map((p) => {
  const { x, y } = LABEL_ANCHORS[p.id];
  const c = px(Math.round((y + 0.5) / MAP_HEIGHT * H) * W + Math.round((x + 0.5) / U));
  if (Math.max(...c) < 60) throw new Error(`${p.name}: il colore non si trova nella maschera`);
  return c;
});
// 2. Ogni pixel va alla provincia di colore più simile, fra quelle che nella griglia originale sono lì vicino.
// Le isole sono state ridisegnate altrove: per loro si guarda più lontano.
const intorno = (raggio: number): Set<number>[] => MAP_ROWS.flatMap((_, y) => Array.from({ length: MAP_WIDTH }, (_, x) => {
  const s = new Set<number>();
  for (let j = Math.max(0, y - raggio); j <= Math.min(MAP_HEIGHT - 1, y + raggio); j++) for (const c of MAP_ROWS[j].slice(Math.max(0, x - raggio), x + raggio + 1)) if (c >= 'a') s.add(c.charCodeAt(0) - 97);
  return s;
}));
const vicine = [intorno(9), intorno(26)];
let mappa = new Int8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, c = px(i);
  if (Math.max(...c) < 60) { mappa[i] = MARE; continue; }
  let meglio = NEUTRO, d = scarto(c, [100, 100, 100]);
  const casella = Math.min(MAP_HEIGHT - 1, Math.floor(y / H * MAP_HEIGHT)) * MAP_WIDTH + Math.min(MAP_WIDTH - 1, Math.floor(x * U));
  for (const v of vicine) if (d > 45) for (const id of v[casella]) {
    const e = scarto(c, tinte[id]);
    if (e < d) { d = e; meglio = id; }
  }
  mappa[i] = meglio;
}
// 3. Via il rumore dei bordi (filtro di maggioranza) e gli isolotti troppo piccoli.
for (let giro = 0; giro < 3; giro++) {
  const n = mappa.slice();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const voti = new Map<number, number>();
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const v = mappa[(y + j) * W + x + i]; voti.set(v, (voti.get(v) ?? 0) + 1); }
    const [v, k] = [...voti].sort((a, b) => b[1] - a[1])[0];
    if (k >= 5) n[y * W + x] = v;
  }
  mappa = n;
}
const pezzo = new Int32Array(W * H).fill(-1), aree: number[] = [];
for (let s = 0; s < W * H; s++) {
  if (pezzo[s] >= 0 || mappa[s] < 0) continue;
  const coda = [s];
  pezzo[s] = aree.length;
  for (let q = 0; q < coda.length; q++) {
    const i = coda[q], x = i % W;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && pezzo[j] < 0 && mappa[j] === mappa[s]) { pezzo[j] = aree.length; coda.push(j); }
  }
  aree.push(coda.length);
  if (coda.length < 14) for (const i of coda) { mappa[i] = MARE; }
}
const tipo = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? MARE : mappa[y * W + x]);

// 4. Contorni: si seguono i lati dei pixel, poi si semplificano (il tratto dipinto copre lo scarto).
type P = [number, number];
function semplifica(p: P[], e: number): P[] {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p[p.length - 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let k = 0, m = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = l ? Math.abs((b[0] - a[0]) * (p[i][1] - a[1]) - (b[1] - a[1]) * (p[i][0] - a[0])) / l : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]);
    if (d > m) { m = d; k = i; }
  }
  return m <= e ? [a, b] : [...semplifica(p.slice(0, k + 1), e).slice(0, -1), ...semplifica(p.slice(k), e)];
}
function contorno(id: number): string {
  const lati = new Map<string, P[]>();
  const lato = (a: P, b: P) => lati.set(a.join(), [...(lati.get(a.join()) ?? []), b]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tipo(x, y) === id) {
    if (tipo(x, y - 1) !== id) lato([x, y], [x + 1, y]);
    if (tipo(x + 1, y) !== id) lato([x + 1, y], [x + 1, y + 1]);
    if (tipo(x, y + 1) !== id) lato([x + 1, y + 1], [x, y + 1]);
    if (tipo(x - 1, y) !== id) lato([x, y + 1], [x, y]);
  }
  let d = '';
  for (const [chiave, uscite] of lati) while (uscite.length) {
    const giro: P[] = [chiave.split(',').map(Number) as P];
    for (let k = chiave; ;) {
      const p = lati.get(k)!.pop()!;
      giro.push(p);
      k = p.join();
      if (k === chiave) break;
    }
    const mezzo = giro.length >> 1; // un anello chiuso si semplifica in due metà
    const s = [...semplifica(giro.slice(0, mezzo + 1), 0.7).slice(0, -1), ...semplifica(giro.slice(mezzo), 0.7).slice(0, -1)];
    if (s.length > 2) d += `M${s.map(([x, y]) => `${+(x * U).toFixed(2)} ${+(y * U).toFixed(2)}`).join('L')}Z`;
  }
  return d;
}

// 5. Chi si tocca via terra; per gli altri confini, il passaggio di mare più breve.
const contatti = new Map<string, number>(), coste: P[][] = PROVINCES.map(() => []);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const a = tipo(x, y);
  if (a < 0) continue;
  let bordo = false;
  for (const [i, j] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const b = tipo(x + i, y + j);
    if (b === a) continue;
    bordo = true;
    if (b >= 0 && b > a) contatti.set(`${a}-${b}`, (contatti.get(`${a}-${b}`) ?? 0) + 1);
  }
  if (bordo && aree[pezzo[y * W + x]] > 900) coste[a].push([x, y]);
}
const rotte: string[] = [];
for (const p of PROVINCES) for (const n of p.neighbours) {
  if (n < p.id || (contatti.get(`${p.id}-${n}`) ?? 0) > 5) continue;
  let da: P = [0, 0], a: P = [0, 0], d = Infinity;
  for (const u of coste[p.id]) for (const v of coste[n]) { const e = (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2; if (e < d) { d = e; da = u; a = v; } }
  d = Math.sqrt(d) || 1;
  // Uno stretto è quasi un punto: la rotta si allunga un poco sulle due rive.
  const oltre = Math.max(6, 26 - d / 2), v = [(a[0] - da[0]) / d * oltre, (a[1] - da[1]) / d * oltre];
  rotte.push(`  { a: ${p.id}, b: ${n}, from: [${[(da[0] - v[0]) * U, (da[1] - v[1]) * U].map((c) => +c.toFixed(1))}], to: [${[(a[0] + v[0]) * U, (a[1] + v[1]) * U].map((c) => +c.toFixed(1))}] }, // ${p.name} - ${PROVINCES[n].name}`);
}
for (const [k, n] of contatti) {
  const [a, b] = k.split('-').map(Number);
  if (n > 5 && !PROVINCES[a].neighbours.includes(b)) console.log(`si toccano ma non confinano: ${PROVINCES[a].name} - ${PROVINCES[b].name} (${n} pixel)`);
}

const forme = PROVINCES.map((p) => `  '${contorno(p.id)}', // ${p.name}`);
writeFileSync('src/data/mapShapes.ts', `// GENERATO da tools/mappa.ts (npm run mappa) dalla maschera della mappa: non modificare a mano.
/** Misure della mappa: ${MAP_WIDTH} caselle in larghezza, come la griglia originale. */
export const MAP_W = ${MAP_WIDTH};
export const MAP_H = ${+(H * U).toFixed(2)};
/** Sagoma di ogni provincia, come tracciato SVG (regola evenodd). */
export const SHAPES: readonly string[] = [
${forme.join('\n')}
];
/** Centro del nome di ogni provincia; le pedine stanno sopra. */
export const ANCHORS: readonly { x: number; y: number }[] = [
${PROVINCES.map((p) => { const [x, y] = NOMI[p.name]; return `  { x: ${+(x * MAP_WIDTH / 1600).toFixed(1)}, y: ${+(y * MAP_WIDTH / 1600).toFixed(1)} }, // ${p.name}`; }).join('\n')}
];
/** Province confinanti che sulla mappa non si toccano: rotte tratteggiate. */
export const SEA_LINKS: readonly { a: number; b: number; from: readonly [number, number]; to: readonly [number, number] }[] = [
${rotte.join('\n')}
];
`);
const webp = execFileSync('magick', ['assets/mappa/mappa.jpeg', '-quality', '80', '-define', 'webp:method=6', 'webp:-'], { maxBuffer: 1 << 24 });
writeFileSync('src/ui/mappa.ts', `// GENERATO da tools/mappa.ts (npm run mappa): la mappa dipinta, incorporata perché il gioco funzioni anche da un file solo.\nexport const MAPPA = 'data:image/webp;base64,${webp.toString('base64')}';\n`);
PROVINCES.forEach((p) => { let n = 0; for (const v of mappa) if (v === p.id) n++; if (n < 2000) console.log('piccola:', p.name, n); });
console.log(rotte.join('\n'), `\nsagome ${Math.round(forme.join('').length / 1024)} KB, mappa ${Math.round(webp.length / 1024)} KB`);
