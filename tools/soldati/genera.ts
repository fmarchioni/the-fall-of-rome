// Genera gli atlanti dei soldati originali, Romani e barbari, con gli stessi fotogrammi e direzioni di quelli di AoE:
//   npm run soldati                    ->  soldati-originali/*.png  +  src/battaglia/soldatiManifest.ts
//   npm run soldati -- picti,romani    ->  ridisegna solo questi popoli
//   npm run soldati -- picti corsa     ->  ... e solo queste azioni
// Un processo per unità, qualcuno in parallelo. Nessun file di Age of Empires viene letto.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { figura } from './figure';
import type { AzioneId } from './mattoni';
import { scriviTavolozza } from './pngTavolozza';
import { ELENCO, nomeFile, type UnitaId } from './popoli';
import { disegna } from './render';

const OUT = 'soldati-originali', MANIFESTO = 'src/battaglia/soldatiManifest.ts';
const AZIONI: Record<AzioneId, { n: number; dir: number[] }> = {
  walk: { n: 30, dir: [0, 2, 6, 8, 10, 14] }, corsa: { n: 24, dir: [0, 2, 6, 8, 10, 14] }, attack: { n: 30, dir: [0, 2, 6, 8, 10, 14] }, idle: { n: 20, dir: [0, 8] }, death: { n: 24, dir: [0, 8] },
  // Il caduto senza testa, e la testa che rotola: poche volte per battaglia (campo.ts).
  decapitato: { n: 24, dir: [0, 8] }, testa: { n: 16, dir: [0] },
  // L'arma contro lo scudo, prima della battaglia.
  batte: { n: 12, dir: [0, 2, 6, 8, 10, 14] },
  // La vittoria: 8 fotogrammi per alzare l'arma, poi 16 che si ripetono.
  esulta: { n: 24, dir: [0, 2, 6, 8, 10, 14] },
  // La testuggine: gli scudi che si chiudono, davanti e sopra la testa; l'ultimo fotogramma si tiene.
  muro: { n: 12, dir: [0, 2, 6, 8, 10, 14] }, tetto: { n: 12, dir: [0, 2, 6, 8, 10, 14] },
};
/** Punti per metro, sulla stessa scala degli atlanti di AoE. */
const SCALA = 47;

function atlante(id: UnitaId, chi: string, az: AzioneId): object {
  const [L, A, OX, OY] = ['armored_elephant', 'chariot_archer', 'camel_rider'].includes(id) ? [400, 360, 200, 230] : [320, 300, 160, 200];
  const { n, dir } = AZIONI[az], fermo = az === 'death' || az === 'decapitato' || az === 'muro' || az === 'tetto';
  const px = dir.flatMap((d) => Array.from({ length: n }, (_, i) => disegna(figura(id, chi, az, fermo ? i / (n - 1) : i / n, d), L, A, OX, OY, SCALA)));
  let x0 = L, x1 = 0, y0 = A, y1 = 0;
  for (const p of px) for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) if (p[(y * L + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x0 === 0 || y0 === 0 || x1 === L - 1 || y1 === A - 1) throw new Error(`${chi} ${id} ${az}: figura tagliata`);
  x0--; y0--;
  const cw = x1 - x0 + 2, ch = y1 - y0 + 2, w = cw * n, h = ch * dir.length, data = new Uint8Array(w * h * 4);
  px.forEach((p, k) => { for (let y = 0; y < ch; y++) data.set(p.subarray(((y0 + y) * L + x0) * 4, ((y0 + y) * L + x0 + cw) * 4), ((Math.floor(k / n) * ch + y) * w + (k % n) * cw) * 4); });
  const file = `${nomeFile(id, chi)}-${az}`;
  scriviTavolozza(`${OUT}/${file}.png`, w, h, data);
  return { file, cw, ch, ax: OX - x0, ay: OY - y0, n, dir };
}

const [scelta, uno, due] = process.argv.slice(2);
if (scelta === '--uno') {
  const { id, chi, azioni } = ELENCO[Number(uno)];
  console.log('MISURE ' + JSON.stringify(Object.fromEntries(azioni.filter((a) => !due || due.split(',').includes(a)).map((a) => [`${id}-${a}-${chi}`, atlante(id, chi, a)]))));
} else {
  mkdirSync(OUT, { recursive: true });
  const solo = scelta?.split(','), fila = ELENCO.map((u, k) => ({ ...u, k })).filter((u) => (!solo || solo.includes(u.chi)) && (!uno || u.azioni.some((a) => uno.split(',').includes(a))));
  const tutte: Record<string, object> = solo ? { ...(await import('../../src/battaglia/soldatiManifest')).SOLDATI } : {};
  // Prima chi monta: ci mette di più.
  fila.sort((a, b) => Number(/cav|scout|horse|camel|chariot|eleph/.test(b.id)) - Number(/cav|scout|horse|camel|chariot|eleph/.test(a.id)));
  const operaio = async () => {
    for (let u = fila.shift(); u; u = fila.shift()) {
      const { k, id, chi } = u;
      Object.assign(tutte, await new Promise<Record<string, object>>((ok, no) => {
        const p = spawn(process.execPath, ['node_modules/vite-node/vite-node.mjs', 'tools/soldati/genera.ts', '--uno', String(k), ...(uno ? [uno] : [])], { stdio: ['ignore', 'pipe', 'inherit'] });
        let testo = '';
        p.stdout.on('data', (d) => { testo += d; });
        p.on('close', () => { const r = testo.split('\n').find((x) => x.startsWith('MISURE ')); if (r) ok(JSON.parse(r.slice(7))); else no(new Error(`${chi} ${id}: nessun risultato`)); });
      }));
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, cpus().length - 3) }, operaio));
  const chiavi = ELENCO.flatMap((u) => u.azioni.map((a) => `${u.id}-${a}-${u.chi}`)).filter((k) => tutte[k]);
  writeFileSync(MANIFESTO, `// Generato da tools/soldati/genera.ts: misure dei soldati originali (soldati-originali/). Chiave: unità-azione-popolo.
import type { Foglio } from './aoeManifest';
export const SOLDATI: Record<string, Foglio & { file: string }> = {
${chiavi.map((k) => `  '${k}': ${JSON.stringify(tutte[k])},`).join('\n')}
};
`);
  console.log(`${chiavi.length} fogli in ${OUT}/`);
}
