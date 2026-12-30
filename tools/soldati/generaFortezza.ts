// Genera la città fortificata romana (fortezza.ts) e le macchine d'assedio (macchine.ts):
// e il fortino di legno dei barbari (palizzata.ts):
//   npm run fortezza                  ->  fortezza-romana/*.png  +  src/battaglia/fortezzaManifest.ts
//   npm run fortezza -- torre,porta-no    ->  solo questi pezzi
// Un processo per pezzo, qualcuno in parallelo. Nessun file di Age of Empires viene letto.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { crolloPorta, crolloTorre, crolloTratto, porta, torre, torreDavanti, tratto, trattoDavanti, vessillo, caso } from './fortezza';
import { crolloPortaLegno, crolloTorreLegno, crolloTrattoLegno, portaLegno, torreLegno, torreLegnoDavanti, trattoLegno, trattoLegnoDavanti } from './palizzata';
import { macchina, type MacchinaId } from './macchine';
import type { AzioneId } from './mattoni';
import { scriviTavolozza } from './pngTavolozza';
import { disegna, type Solido } from './render';

const OUT = 'fortezza-romana', MANIFESTO = 'src/battaglia/fortezzaManifest.ts';
/** Fotogrammi di un crollo: 1..25 la caduta, l'ultimo le macerie. */
const CROLLO = 26;
/** Punti per metro: 36 gli edifici, 47 le macchine (come i soldati). */
interface Che { n: number; dir?: number[]; L: number; A: number; OX: number; OY: number; punti: number; f: (i: number, d: number) => Solido[]; polvere?: number }
const muro = (n: number, f: Che['f'], polvere?: number): Che => ({ n, L: 340, A: 320, OX: 170, OY: 210, punti: 36, f, polvere });
const grande = (n: number, f: Che['f'], polvere?: number): Che => ({ n, L: 420, A: 480, OX: 210, OY: 350, punti: 36, f, polvere });
const DIR = [0, 2, 6, 8, 10, 14];
const mossa = (id: MacchinaId, az: AzioneId, n: number, dir = DIR): Che => ({ n, dir, L: 340, A: 300, OX: 170, OY: 190, punti: 47, f: (i, d) => macchina(id, az, az === 'death' ? i / (n - 1) : i / n, d) });
const PEZZI: Record<string, Che> = {
  'tratto-no': muro(4, (i) => tratto('no', i)), 'tratto-ne': muro(1, () => tratto('ne', 0)),
  'davanti-no': muro(1, () => trattoDavanti('no')),
  'crollo-no': muro(CROLLO, (i) => crolloTratto('no', (i + 1) / CROLLO), 1.9),
  torre: grande(3, torre), 'torre-davanti': grande(1, torreDavanti), 'torre-crollo': grande(CROLLO, (i) => crolloTorre((i + 1) / CROLLO), 2.6),
  'porta-no': grande(3, (i) => porta('no', i)), 'porta-ne': grande(3, (i) => porta('ne', i)), 'porta-crollo': grande(CROLLO, (i) => crolloPorta('no', (i + 1) / CROLLO), 1.4),
  vessillo: { n: 24, L: 110, A: 160, OX: 50, OY: 130, punti: 36, f: (i) => vessillo(i / 24) },
  // il fortino dei barbari (palizzata.ts)
  'legno-tratto-no': muro(4, (i) => trattoLegno('no', i)), 'legno-tratto-ne': muro(1, () => trattoLegno('ne', 0)), 'legno-davanti-no': muro(1, () => trattoLegnoDavanti('no')),
  'legno-crollo-no': muro(CROLLO, (i) => crolloTrattoLegno('no', (i + 1) / CROLLO), 1.4),
  'legno-torre': grande(3, torreLegno), 'legno-torre-davanti': grande(1, torreLegnoDavanti), 'legno-torre-crollo': grande(CROLLO, (i) => crolloTorreLegno((i + 1) / CROLLO), 1.9),
  'legno-porta-no': grande(3, (i) => portaLegno('no', i)), 'legno-porta-ne': grande(3, (i) => portaLegno('ne', i)), 'legno-porta-crollo': grande(CROLLO, (i) => crolloPortaLegno('no', (i + 1) / CROLLO), 1),
  ...Object.fromEntries((['ariete', 'onagro'] as const).flatMap((id): [string, Che][] => [[`${id}-walk`, mossa(id, 'walk', 20)], [`${id}-attack`, mossa(id, 'attack', 30)], [`${id}-idle`, mossa(id, 'idle', 1)], [`${id}-death`, mossa(id, 'death', 20)]])),
};

/** La polvere del crollo: sbuffi chiari che si allargano dal piede e svaniscono. */
function impolvera(px: Uint8Array, p: Che, t: number): void {
  const forza = Math.min(1, t * 5) * Math.max(0, 1 - t) ** 0.8 * 0.62, velo = new Float32Array(p.L * p.A);
  if (forza <= 0.01) return;
  for (let i = 0; i < 26; i++) {
    const a = caso(i, 1) * Math.PI * 2, r = p.polvere! * (0.25 + 0.75 * t) * (0.35 + 0.65 * caso(i, 2)), cx = p.OX + r * Math.cos(a) * p.punti, cy = p.OY + r * Math.sin(a) * p.punti * 0.5 - (0.1 + 2.8 * caso(i, 3) * t) * p.punti * 0.87, g = (0.55 + 0.75 * caso(i, 4)) * (0.6 + 0.8 * t) * p.punti;
    for (let y = Math.max(0, Math.floor(cy - g)); y < Math.min(p.A, cy + g); y++) for (let x = Math.max(0, Math.floor(cx - g)); x < Math.min(p.L, cx + g); x++) {
      const d = ((x - cx) ** 2 + (y - cy) ** 2) / (g * g);
      if (d < 1) velo[y * p.L + x] = 1 - (1 - velo[y * p.L + x]) * (1 - (1 - d) ** 1.5 * 0.5 * (0.85 + 0.3 * caso(x >> 2, y >> 2, i)));
    }
  }
  velo.forEach((v, k) => {
    const a = v * forza, o = k * 4, x = k % p.L, y = Math.floor(k / p.L);
    if (a < 0.04 || x < 3 || y < 3 || x > p.L - 4 || y > p.A - 4) return;
    const b = px[o + 3] / 255, tot = a + b * (1 - a);
    [206, 188, 156].forEach((c, j) => { px[o + j] = Math.round((c * a + px[o + j] * b * (1 - a)) / tot); });
    px[o + 3] = Math.round(tot * 255);
  });
}

function atlante(nome: string): object {
  const p = PEZZI[nome], dir = p.dir ?? [0];
  const px = dir.flatMap((d) => Array.from({ length: p.n }, (_, i) => { const x = disegna(p.f(i, d), p.L, p.A, p.OX, p.OY, p.punti, p.punti === 36 ? 24 : 60); if (p.polvere) impolvera(x, p, (i + 1) / p.n); return x; }));
  let x0 = p.L, x1 = 0, y0 = p.A, y1 = 0;
  for (const q of px) for (let y = 0; y < p.A; y++) for (let x = 0; x < p.L; x++) if (q[(y * p.L + x) * 4 + 3] > 7) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (!x0 || !y0 || x1 === p.L - 1 || y1 === p.A - 1) throw new Error(`${nome}: figura tagliata (${x0},${y0} ${x1},${y1})`);
  x0--; y0--;
  const cw = x1 - x0 + 2, ch = y1 - y0 + 2, w = cw * p.n, data = new Uint8Array(w * ch * dir.length * 4);
  px.forEach((q, k) => { for (let y = 0; y < ch; y++) data.set(q.subarray(((y0 + y) * p.L + x0) * 4, ((y0 + y) * p.L + x0 + cw) * 4), ((Math.floor(k / p.n) * ch + y) * w + (k % p.n) * cw) * 4); });
  scriviTavolozza(`${OUT}/${nome}.png`, w, ch * dir.length, data);
  return { cw, ch, ax: p.OX - x0, ay: p.OY - y0, n: p.n, dir };
}

const [scelta, uno] = process.argv.slice(2);
if (scelta === '--uno') console.log('MISURE ' + JSON.stringify(atlante(uno)));
else {
  mkdirSync(OUT, { recursive: true });
  const solo = scelta?.split(','), nomi = Object.keys(PEZZI), coda = nomi.filter((u) => !solo || solo.includes(u)).sort((a, b) => Number(b.includes('crollo')) - Number(a.includes('crollo')));
  const M: Record<string, object> = solo ? { ...(await import('../../src/battaglia/fortezzaManifest')).FORTEZZA } : {};
  const operaio = async () => {
    for (let u = coda.shift(); u; u = coda.shift()) {
      const nome = u;
      M[nome] = await new Promise<object>((ok, no) => {
        const p = spawn(process.execPath, ['node_modules/vite-node/vite-node.mjs', 'tools/soldati/generaFortezza.ts', '--uno', nome], { stdio: ['ignore', 'pipe', 'inherit'] });
        let testo = '';
        p.stdout.on('data', (d) => { testo += d; });
        p.on('close', () => { const r = testo.split('\n').find((y) => y.startsWith('MISURE ')); if (r) ok(JSON.parse(r.slice(7))); else no(new Error(`${nome}: nessun risultato`)); });
      });
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, cpus().length >> 1) }, operaio));
  writeFileSync(MANIFESTO, `// Generato da tools/soldati/generaFortezza.ts: misure della città fortificata e delle macchine (fortezza-romana/).
import type { Foglio } from './aoeManifest';
export const FORTEZZA: Record<string, Foglio> = {
${nomi.filter((k) => M[k]).map((k) => `  '${k}': ${JSON.stringify(M[k])},`).join('\n')}
};
`);
  console.log(`${Object.keys(M).length} fogli in ${OUT}/`);
}
