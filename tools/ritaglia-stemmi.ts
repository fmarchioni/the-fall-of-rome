// Ritaglia gli stemmi delle province dai fogli su fondo magenta (docs/prompt-stemmi.md); serve ImageMagick 7.
//   assets/stemmi/foglio-<n>.jpeg  ->  public/stemmi/<provincia>.png, tutti alti uguale, fondo trasparente
//   npm run stemmi
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { PROVINCES } from '../src/data/provinces';

const OUT = 'public/stemmi', LARGO = 200, ALTO = 240; // il doppio di come si vedono, per gli schermi fitti
/** Pixel tolti dal bordo: lì il contorno è mescolato al magenta. */
const RIENTRO = 4;
const magick = (...a: string[]) => execFileSync('magick', a, { encoding: 'utf8' });

mkdirSync(OUT, { recursive: true });
PROVINCES.forEach((p, i) => {
  // L'ordine dei fogli è quello delle province: 8 per foglio (4x2), gli ultimi due da soli (2x1).
  const n = Math.floor(i / 8), foglio = `assets/stemmi/foglio-${n + 1}.jpeg`, k = i % 8, [colonne, righe] = n === 3 ? [2, 1] : [4, 2];
  const [w, h] = magick('identify', '-format', '%w %h', foglio).split(' ').map(Number), cw = Math.floor(w / colonne), ch = Math.floor(h / righe);
  const cella = ['-crop', `${cw}x${ch}+${(k % colonne) * cw}+${Math.floor(k / colonne) * ch}`, '+repage'];
  const box = magick(foglio, ...cella, '-fuzz', '30%', '-format', '%@', 'info:').match(/^(\d+)x(\d+)\+(\d+)\+(\d+)/);
  if (!box) throw new Error(`${p.name}: stemma non trovato`);
  const [sw, sh] = [Number(box[1]), Number(box[2])];
  if (sw / sh < 0.75 || sw / sh > 0.9) throw new Error(`${p.name}: misure strane, ${sw}x${sh}`);
  // Gli scudi sono ovali: la maschera è un'ellisse esatta, più netta che togliere il colore.
  magick(foglio, ...cella, '-crop', box[0], '+repage', '-alpha', 'off',
    '(', '-size', `${sw}x${sh}`, 'xc:black', '-fill', 'white', '-draw', `ellipse ${(sw - 1) / 2},${(sh - 1) / 2} ${sw / 2 - RIENTRO},${sh / 2 - RIENTRO} 0,360`, ')',
    '-alpha', 'off', '-compose', 'CopyAlpha', '-composite', '-alpha', 'on', '-trim', '+repage', '-compose', 'over',
    '-resize', `${LARGO}x${ALTO}`, '-background', 'none', '-gravity', 'center', '-extent', `${LARGO}x${ALTO}`, '-strip', `PNG32:${OUT}/${p.name.toLowerCase()}.png`);
  console.log(p.name.padEnd(10), `${sw}x${sh}`);
});
