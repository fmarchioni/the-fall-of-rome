// Ritaglia le pedine della mappa dai fogli su fondo magenta (docs/prompt-pedine.md); serve ImageMagick 7.
//   assets/pedine/{romani,nemici-1,nemici-2}.jpeg  ->  src/ui/pedine.ts (immagini incorporate, fondo trasparente)
//   npm run pedine
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

/** Le figure di ogni foglio, da sinistra a destra e dall'alto in basso. */
const FOGLI: [file: string, righe: number, nomi: string[]][] = [
  ['romani', 1, ['statiche', 'mobili', 'ausiliari', 'cavalleria', 'denaro']],
  ['nemici-1', 2, ['scoti', 'picti', 'berberi', 'saxones', 'allemani', 'burgundii']],
  ['nemici-2', 2, ['vandali', 'visigothi', 'armenii', 'arabi', 'ostragothi', 'hunni', 'persii']],
];
/** Riduzione rispetto al foglio: circa 260 pixel per un soldato, che sulla mappa ne occupa 50-100. */
const SCALA = 0.31;
/** Pixel minimi di una figura: sotto è sporco del JPEG. */
const MINIMO = 20000;

const voci: string[] = [];
for (const [nome, righe, nomi] of FOGLI) {
  const file = `assets/pedine/${nome}.jpeg`;
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', file], { encoding: 'utf8' }).split(' ').map(Number);
  const rgb = execFileSync('magick', [file, '-depth', '8', 'rgb:-'], { maxBuffer: w * h * 3 + 1024 });
  // Il contorno è scuro e neutro: quanto magenta c'è in un pixel dice quanto è trasparente, e si può togliere.
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const [r, g, b] = [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]], m = Math.min(r, b) - g;
    const a = m < 24 ? 1 : 1 - m / 255;
    if (a < 0.14) continue;
    const senza = (v: number, fondo: number) => Math.max(0, Math.min(255, Math.round((v - (1 - a) * fondo) / a)));
    rgba.set([senza(r, 255), senza(g, 0), senza(b, 255), Math.round(a * 255)], i * 4);
  }
  // Una figura = pixel collegati fra loro: lance e code possono stare sopra la figura accanto.
  const di = new Int32Array(w * h).fill(-1);
  const figure: { x0: number; y0: number; x1: number; y1: number; n: number; id: number }[] = [];
  let id = 0;
  for (let s = 0; s < w * h; s++) {
    if (di[s] >= 0 || !rgba[s * 4 + 3]) continue;
    const coda = [s], f = { x0: w, y0: h, x1: 0, y1: 0, n: 0, id: id++ };
    di[s] = f.id;
    for (let q = 0; q < coda.length; q++) {
      const i = coda[q], x = i % w, y = (i - x) / w;
      f.x0 = Math.min(f.x0, x); f.x1 = Math.max(f.x1, x); f.y0 = Math.min(f.y0, y); f.y1 = Math.max(f.y1, y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, j = Y * w + X;
        if (X >= 0 && Y >= 0 && X < w && Y < h && di[j] < 0 && rgba[j * 4 + 3]) { di[j] = f.id; coda.push(j); }
      }
    }
    f.n = coda.length;
    if (f.n >= MINIMO) figure.push(f);
  }
  if (figure.length !== nomi.length) throw new Error(`${file}: ${figure.length} figure invece di ${nomi.length}`);
  const riga = (f: (typeof figure)[number]) => Math.floor(((f.y0 + f.y1) / 2 / h) * righe);
  figure.sort((a, b) => riga(a) - riga(b) || a.x0 + a.x1 - b.x0 - b.x1);
  figure.forEach((f, k) => {
    const fw = f.x1 - f.x0 + 1, fh = f.y1 - f.y0 + 1, buf = Buffer.alloc(fw * fh * 4);
    let sx = w, dx = 0; // la base: le ultime righe della figura
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      const i = (y + f.y0) * w + x + f.x0;
      if (di[i] !== f.id) continue;
      buf.set(rgba.subarray(i * 4, i * 4 + 4), (y * fw + x) * 4);
      if (y > fh * 0.93) { sx = Math.min(sx, x); dx = Math.max(dx, x); }
    }
    const webp = execFileSync('magick', ['-size', `${fw}x${fh}`, '-depth', '8', 'rgba:-', '-resize', `${SCALA * 100}%`, '-quality', '86', '-define', 'webp:method=6', 'webp:-'], { input: buf, maxBuffer: 1 << 24 });
    voci.push(`  ${nomi[k]}: { w: ${fw}, h: ${fh}, cx: ${Math.round((sx + dx) / 2)}, src: 'data:image/webp;base64,${webp.toString('base64')}' },`);
    console.log(nomi[k].padEnd(12), `${fw}x${fh}`, `base a ${Math.round((sx + dx) / 2)}, larga ${dx - sx}`, `${(webp.length / 1024).toFixed(0)} KB`);
  });
}
writeFileSync('src/ui/pedine.ts', `// GENERATO da tools/pedine.ts (npm run pedine): pedine della mappa. Misure in pixel del foglio; cx = centro della base.
export const PEDINE = {
${voci.join('\n')}
} as const;
`);
