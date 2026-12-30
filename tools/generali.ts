// Ritaglia i ritratti dei generali dai fogli di Gemini, senza cornici né targhe; serve ImageMagick 7.
//   assets/generali/duces{1,2,3}.jpeg, duces2-rifatti.jpeg  ->  src/ui/ritratti.ts (immagini incorporate)
//   npm run generali
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { PROVINCES } from '../src/data/provinces';

/** Fogli da sei: righe e, per ogni generale, il centro del ritratto, in pixel. Tutti quadrati, per il tondo. */
const Y = [174, 858], LATO = 552;
const FOGLI: [file: string, nomi: [nome: string, x: number][]][] = [
  ['duces1', [['ITALIA', 460], ['GALLIA', 1370], ['BRITANNIA', 2290], ['HISPANIA', 470], ['ILLYRIA', 1375], ['AFRICA', 2230]]],
  ['duces2', [['THRACIA', 460], ['DACIA', 1370], ['MACEDONIA', 2220], ['ASIA', 470], ['ORIENTIS', 1375], ['PONTUS', 2240]]],
];
/** Rifatti su un secondo foglio, più piccolo, perché il volto era uguale a quello di altri: di questo servono solo loro. */
const RIFATTI: Record<string, { file: string; zona: string }> = {
  DACIA: { file: 'duces2-rifatti', zona: '339x339+655+107' },
  PONTUS: { file: 'duces2-rifatti', zona: '339x339+1216+527' },
};
const ritagli = FOGLI.flatMap(([file, nomi]) => nomi.map(([nome, x], i) => ({ file, nome, zona: `${LATO}x${LATO}+${x - LATO / 2}+${Y[Math.floor(i / 3)]}`, ...RIFATTI[nome] })));
// Foglio verticale, disegnato più in grande: quasi tutta la larghezza, così il volto è grande come gli altri.
ritagli.push({ file: 'duces3', nome: 'AEGYPTUS', zona: '1484x1484+136+350' });

const voci = ritagli.map(({ file, nome, zona }) => {
  const webp = execFileSync('magick', [`assets/generali/${file}.jpeg`, '-crop', zona, '+repage', '-resize', '460x', '-quality', '80', '-define', 'webp:method=6', 'webp:-'], { maxBuffer: 1 << 24 });
  console.log(nome.padEnd(10), `${(webp.length / 1024).toFixed(0)} KB`);
  return { id: PROVINCES.findIndex((p) => p.name === nome), nome, src: `data:image/webp;base64,${webp.toString('base64')}` };
}).sort((a, b) => a.id - b.id);
writeFileSync('src/ui/ritratti.ts', `// GENERATO da tools/generali.ts (npm run generali): ritratti dei generali, per numero di provincia.
export const RITRATTI: Readonly<Record<number, string>> = {
${voci.map((v) => `  ${v.id}: '${v.src}', // ${v.nome}`).join('\n')}
};
`);
