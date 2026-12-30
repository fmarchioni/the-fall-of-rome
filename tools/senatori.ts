// Ritaglia il senatore che consiglia il giocatore, con la mascella staccata per farlo parlare; serve ImageMagick 7.
//   assets/senatori/senatori.jpeg  ->  src/ui/senatoriArte.ts (immagini incorporate)
//   npm run senatori
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const FOGLIO = 'assets/senatori/senatori.jpeg';
const W = 1100, H = 560;
/** Un senatore: angolo del ritaglio nel foglio e, dentro il ritaglio, la linea fra le labbra e il contorno del mento. */
const SENATORI = {
  anicius: {
    x: 174, y: 290,
    labbra: [[532, 251.5], [548, 247.8], [571, 248], [590, 252]],
    mento: [[612, 265], [607, 290], [586, 310], [561, 318], [526, 307], [500, 283], [496, 265]],
  },
};
type Punti = number[][];
const poligono = (p: Punti) => `polygon ${p.map((q) => q.join(',')).join(' ')}`;
const magick = (...args: string[]) => execFileSync('magick', args, { maxBuffer: 1 << 24 });
const incorpora = (b: Buffer) => `data:image/webp;base64,${b.toString('base64')}`;
const WEBP = ['-quality', '82', '-define', 'webp:method=6', 'webp:-'];

const voci = Object.entries(SENATORI).map(([nome, { x, y, labbra, mento }]) => {
  const [a, b] = [labbra[0], labbra[labbra.length - 1]];
  const zona = ['-crop', `${W}x${H}+${x}+${y}`, '+repage'];
  const volto = magick(FOGLIO, ...zona, ...WEBP);
  // La mascella sfuma nella barba ai lati e in basso; in alto è tagliata netta lungo le labbra.
  const su = labbra.map(([a, b]) => [a, b - 12]);
  const mascella = magick(FOGLIO, ...zona,
    '(', '-size', `${W}x${H}`, 'xc:black', '-fill', 'white', '-draw', poligono([...su, ...mento]), '-blur', '0x4',
    '(', '-size', `${W}x${H}`, 'xc:black', '-fill', 'white', '-draw', poligono([...labbra, [b[0] + 36, b[1] + 15], [b[0] + 36, H], [a[0] - 56, H], [a[0] - 56, b[1] + 15]]), ')',
    '-compose', 'multiply', '-composite', ')',
    '-alpha', 'off', '-compose', 'copy_opacity', '-composite', ...WEBP);
  // Il buio della bocca, sotto la mascella: si vede quando questa scende.
  const bocca = `M${a[0] + 1} ${a[1]}L${labbra.slice(1, -1).map((p) => p.join(' ')).join('L')}L${b[0] - 1} ${b[1]}Q${(a[0] + b[0]) / 2} ${a[1] + 14} ${a[0] + 1} ${a[1]}Z`;
  console.log(nome, `${(volto.length / 1024).toFixed(0)} KB + ${(mascella.length / 1024).toFixed(0)} KB`);
  return `  ${nome}: {\n    volto: '${incorpora(volto)}',\n    mascella: '${incorpora(mascella)}',\n    bocca: '${bocca}',\n  },`;
});
writeFileSync('src/ui/senatoriArte.ts', `// GENERATO da tools/senatori.ts (npm run senatori): il senatore, la sua mascella e la bocca aperta.
export const ARTE_W = ${W};
export const ARTE_H = ${H};
export const SENATORI = {
${voci.join('\n')}
} as const;
`);
