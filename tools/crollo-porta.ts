// La porta che crolla con tutto l'arco: dal video di Gemini (assets/porta/crollo-porta.mp4) ai fogli del gioco.
//   npx vite-node tools/crollo-porta.ts <cartella con i fotogrammi 000.png, 001.png... a 24 al secondo>
// Il video ha un'altra pendenza e il suo terreno: qui si ferma l'inquadratura, si porta la porta sulla nostra
// prospettiva e si toglie lo sfondo per differenza. Le torri restano le nostre.
import { readPng, type Image } from './png';
import { scriviTavolozza } from './soldati/pngTavolozza';

const DA = process.argv[2], OUT = 'fortezza-romana';
/** punti del foglio per ogni punto degli altri pezzi della fortezza (36 per metro) */
const K = 1.5;
/** Cella, in punti della fortezza, e il punto della porta a terra (come 'porta-no': 95, 257). */
const L = 228, A = 350, AX = 127, AY = 255;
/** Il video è un po' più scuro e freddo delle nostre mura. */
const TINTA = [1.17, 1.12, 1.04];
const PRIMO = 86, ULTIMO = 164, PASSO = 2, COLONNE = 10;
const leggi = (n: number) => readPng(`${DA}/${String(n).padStart(3, '0')}.png`);

// ---- L'inquadratura si muove appena: due pezzi di torre, cercati in ogni fotogramma, dicono di quanto.
const base = leggi(0);
const luce = (i: Image, x: number, y: number) => { const o = (y * i.width + x) * 4; return i.data[o] * 0.3 + i.data[o + 1] * 0.59 + i.data[o + 2] * 0.11; };
const SEGNI = [{ x: 250, y: 90, w: 110, h: 260 }, { x: 910, y: 110, w: 110, h: 260 }];
function scarto(i: Image, s: (typeof SEGNI)[number], vx: number, vy: number): [number, number] {
  let meglio = 1e18, r: [number, number] = [0, 0];
  for (const [lato, passo] of [[14, 2], [2, 1]]) {
    const [cx, cy] = lato === 14 ? [vx, vy] : r;
    for (let dy = -lato; dy <= lato; dy += passo) for (let dx = -lato; dx <= lato; dx += passo) {
      let e = 0;
      for (let y = 0; y < s.h; y += 4) for (let x = 0; x < s.w; x += 4) { const d = luce(base, s.x + x, s.y + y) - luce(i, s.x + x + cx + dx, s.y + y + cy + dy); e += d * d; }
      if (e < meglio) { meglio = e; r = [cx + dx, cy + dy]; }
    }
  }
  return r;
}
/** Dal fotogramma 0 al fotogramma dato: scala e spostamento. */
function mossa(i: Image, v: number[]): { k: number; x: number; y: number; v: number[] } {
  const a = scarto(i, SEGNI[0], v[0], v[1]), b = scarto(i, SEGNI[1], v[2], v[3]), xa = SEGNI[0].x + 55, xb = SEGNI[1].x + 55, ym = 220 + 10;
  const k = (xb + b[0] - xa - a[0]) / (xb - xa);
  return { k, x: xa + a[0] - xa * k, y: (a[1] + b[1]) / 2 + ym - ym * k, v: [...a, ...b] };
}

// ---- Dal video alla nostra prospettiva (punti presi sul fotogramma 0: cornice a sinistra, cornice a destra, terra a sinistra).
const V = [[420, 270], [868, 305], [425, 583]], N = [[4, 88], [155, 160], [4, 232]].map(([x, y]) => [x - 95 + AX, y - 257 + AY]);
const inversa = (() => {
  const [a, b, c] = N, d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  return (x: number, y: number) => {
    const s = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d, t = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d;
    return [V[0][0] + s * (V[1][0] - V[0][0]) + t * (V[2][0] - V[0][0]), V[0][1] + s * (V[1][1] - V[0][1]) + t * (V[2][1] - V[0][1])];
  };
})();
const W = L * K, H = A * K;
function raddrizza(i: Image, m: { k: number; x: number; y: number }): Float32Array {
  const f = new Float32Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // quattro campioni per punto: il video è più grande del foglio
    const o = (y * W + x) * 4;
    for (const [ex, ey] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const [vx, vy] = inversa((x + ex) / K, (y + ey) / K), sx = vx * m.k + m.x, sy = vy * m.k + m.y, x0 = Math.floor(sx), y0 = Math.floor(sy);
      if (x0 < 0 || y0 < 0 || x0 >= i.width - 1 || y0 >= i.height - 1) continue;
      const u = sx - x0, v = sy - y0, p = (y0 * i.width + x0) * 4, q = p + i.width * 4;
      for (let c = 0; c < 3; c++) f[o + c] += ((i.data[p + c] * (1 - u) + i.data[p + 4 + c] * u) * (1 - v) + (i.data[q + c] * (1 - u) + i.data[q + 4 + c] * u) * v) / 4;
      f[o + 3] += 0.25;
    }
  }
  return f;
}
export const dentroPoligono = (p: number[][], x: number, y: number) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; };
/** Maschera di un poligono dato in punti del video (fotogramma 0). */
const maschera = (p: number[][]) => { const m = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [a, b] = inversa((x + 0.5) / K, (y + 0.5) / K); if (dentroPoligono(p, a, b)) m[y * W + x] = 1; } return m; };

// ---- Lo sfondo senza porta: davanti e ai lati il primo fotogramma, nel vuoto l'ultimo, sotto le macerie terra liscia.
const PORTA = [[418, 95], [470, 88], [870, 118], [868, 330], [838, 380], [838, 622], [780, 615], [700, 582], [500, 560], [480, 582], [420, 588]];
const TERRA = [146, 122, 88];
/** Fin qui, prima che si stacchi, la porta è piena: niente fori. I merli si ritagliano. */
const PIENA = [[424, 185], [866, 215], [866, 330], [836, 380], [836, 618], [780, 612], [700, 578], [500, 556], [480, 578], [424, 584]];
/** Dove possono finire i cocci: fuori ci sono solo le torri del video. */
const LECITO = [[444, 60], [856, 90], [856, 335], [834, 380], [834, 612], [905, 642], [980, 655], [980, 700], [330, 700], [330, 618], [398, 612], [424, 584], [424, 330], [444, 325]];
const zona = maschera(PORTA), piena = maschera(PIENA), lecito = maschera(LECITO), F0 = raddrizza(base, { k: 1, x: 0, y: 0 });
const fine = leggi(198), mf = mossa(fine, [0, 0, 0, 0]), F1 = raddrizza(fine, mf);
console.log('ultimo fotogramma', JSON.stringify(mf));
const MACERIE = 440; // sotto questa riga del video ci sono i cocci
const fondo = new Float32Array(F0);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (zona[y * W + x]) {
  const o = (y * W + x) * 4, [vx, vy] = inversa(x / K, y / K), sotto = vy > MACERIE || vx < 500;
  for (let c = 0; c < 3; c++) fondo[o + c] = sotto ? TERRA[c] : F1[o + c];
}
/** Da 0 in `a` a 1 in `b`. */
const liscio = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Via i pezzetti isolati in alto: sono i bordi delle torri del video, non cocci. */
function pulisci(g: Float32Array): void {
  const visto = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) {
    if (visto[k] || g[k * 4 + 3] < 0.05) continue;
    const pezzo = [k]; visto[k] = 1; let basso = 0;
    for (let i = 0; i < pezzo.length; i++) { const q = pezzo[i], x = q % W; basso = Math.max(basso, inversa(x / K, Math.floor(q / W) / K)[1]); for (const z of [x ? q - 1 : -1, x < W - 1 ? q + 1 : -1, q - W, q + W]) if (z >= 0 && z < W * H && !visto[z] && g[z * 4 + 3] >= 0.05) { visto[z] = 1; pezzo.push(z); } }
    if (basso < 260 || (pezzo.length < 260 && basso < 300)) for (const q of pezzo) g[q * 4 + 3] = 0;
  }
}
/** Toglie lo sfondo: quanto un punto è diverso da ogni punto vicino dello sfondo. */
function ritaglia(f: Float32Array, intera: boolean): Float32Array {
  const g = new Float32Array(f), al = new Float32Array(W * H), R = 3;
  for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) {
    const o = (y * W + x) * 4, k = y * W + x;
    if (f[o + 3] < 1 || !lecito[k]) continue;
    if (intera && piena[k]) { al[k] = 1; continue; }
    let min = 1e9;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const q = o + (j * W + i) * 4, dr = f[o] - fondo[q], dg = f[o + 1] - fondo[q + 1], db = f[o + 2] - fondo[q + 2], l = (dr + dg + db) / 3;
      // il colore conta più della luce: le ombre sul terreno non sono cocci
      const d = l * l * 0.8 + ((dr - l) ** 2 + (dg - l) ** 2 + (db - l) ** 2) * 1.6;
      if (d < min) min = d;
    }
    al[k] = liscio(7, 21, Math.sqrt(min));
  }
  // chiude i buchi dentro i cocci, toglie i puntini isolati
  const media = new Float32Array(W * H);
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { let s = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) s += al[(y + j) * W + x + i]; media[y * W + x] = s / 25; }
  for (let k = 0; k < W * H; k++) {
    const a = intera && piena[k] ? 1 : Math.min(1, Math.max(al[k] * liscio(0.12, 0.35, media[k]), liscio(0.5, 0.8, media[k])));
    for (let c = 0; c < 3; c++) g[k * 4 + c] = a > 0.02 ? Math.min(255, Math.max(0, (f[k * 4 + c] - (1 - a) * fondo[k * 4 + c]) / a)) : 0;
    // in basso la polvere arriva al bordo del video: sfuma
    const [, vy] = inversa(((k % W) + 0.5) / K, (Math.floor(k / W) + 0.5) / K);
    g[k * 4 + 3] = a * liscio(698, 640, vy);
  }
  pulisci(g);
  return g;
}

// ---- I fogli.
/** Un fotogramma ritagliato; `v`: lo spostamento trovato in quello prima, da cui si parte a cercare. */
let v = [0, 0, 0, 0];
const quadro = (n: number) => { const f = leggi(n), m = mossa(f, v); v = m.v; return ritaglia(raddrizza(f, m), n < 100); };
function foglio(nome: string, lista: Float32Array[], colonne: number): void {
  const righe = Math.ceil(lista.length / colonne), tela = new Uint8Array(W * colonne * H * righe * 4);
  lista.forEach((g, i) => {
    const cx = (i % colonne) * W, cy = Math.floor(i / colonne) * H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, p = ((cy + y) * W * colonne + cx + x) * 4; for (let c = 0; c < 3; c++) tela[p + c] = Math.min(255, g[o + c] * TINTA[c]); tela[p + 3] = Math.round(g[o + 3] * 255); }
  });
  scriviTavolozza(`${OUT}/${nome}.png`, W * colonne, H * righe, tela);
  console.log(nome, lista.length, 'quadri di', W, 'x', H);
}
/** Prima di crollare: l'arco pieno di crepe e la porta spaccata. */
foglio('porta-crepe', [quadro(84)], 1);
v = [0, 0, 0, 0];
const quadri: Float32Array[] = [];
for (let n = PRIMO; n <= ULTIMO; n += PASSO) quadri.push(quadro(n));
foglio('porta-frana', quadri, COLONNE);
/** Ciò che resta in piedi dalla parte della torre di sinistra: contorno e parte piena, in punti della fortezza. */
const CONTORNO = [[44.6, 122], [58, 124], [68, 152], [72.5, 180], [69, 220], [69, 255], [58, 262], [44, 270]], SODO = [[44.6, 162], [64, 162], [68, 188], [68, 254], [58, 260], [44, 268]];
const qui = (p: number[][], x: number, y: number) => dentroPoligono(p, (x + 0.5) / K + 135 - AX, (y + 0.5) / K + 300 - AY);
const u = ritaglia(F1, false), resto = new Float32Array(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, s = qui(SODO, x, y); if (!s && !qui(CONTORNO, x, y)) continue; for (let c = 0; c < 4; c++) resto[o + c] = s ? (c < 3 ? F1[o + c] : 1) : u[o + c]; }
foglio('porta-moncone', [resto], 1);
