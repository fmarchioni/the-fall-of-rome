// Un foglio di prova di un file SLP di AoE DE: una riga per direzione (16, da est in senso orario), un fotogramma ogni `passo`.
//   npx vite-node tools/aoe/galleria.ts <file.slp, o il nome dentro Assets/SLP> [colore del giocatore] [passo]
//   -> tools/aoe/out/<nome>.png
import { existsSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { writePng } from '../png';
import { foglio, SLP_DIR, type Giocatore } from './slp';

const [nome, colore = 'red', passo = '5'] = process.argv.slice(2);
if (!nome) throw new Error('manca il file: npx vite-node tools/aoe/galleria.ts u_all_longsword_walkA_x1.SLP red 5');
const file = existsSync(nome) ? nome : join(SLP_DIR, nome);
const out = join('tools', 'aoe', 'out');
mkdirSync(out, { recursive: true });
const dest = join(out, basename(file).replace(/\.slp$/i, '.png'));
writePng(dest, foglio(file, colore as Giocatore, Number(passo)));
console.log(dest);
