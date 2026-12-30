// Foglio di prova: npx vite-node tools/soldati/prova.ts <file.png> [zoom] [popolo,popolo...]
import { writePng } from '../png';
import { figura } from './figure';
import { type AzioneId } from './mattoni';
import { ELENCO } from './popoli';
import { disegna } from './render';
const [dest, zoom = '1', chi] = process.argv.slice(2), z = Number(zoom), U = ELENCO.filter((u) => u.azioni.length === 4 || u.chi === 'comandante').filter((u) => !chi || chi.split(',').includes(u.chi) || chi.split(',').includes(u.id));
const P: [AzioneId, number, number][] = [['idle', 0, 0], ['walk', 0.25, 2], ['walk', 0.6, 8], ['walk', 0.8, 14], ['attack', 0.32, 0], ['attack', 0.48, 0], ['attack', 0.52, 6], ['death', 0.4, 0], ['death', 1, 0], ['death', 1, 8]];
const GR = U.some((u) => ['chariot_archer', 'armored_elephant'].includes(u.id)), w = Math.round((GR ? 260 : 170) * z), h = Math.round((GR ? 235 : 165) * z), img = { width: w * P.length, height: h * U.length, data: new Uint8Array(w * P.length * h * U.length * 4) };
for (let i = 0; i < img.data.length; i += 4) img.data.set([104, 122, 74, 255], i);
U.forEach((u, r) => P.forEach(([a, t, d], c) => {
  const px = disegna(figura(u.id, u.chi, a, t, d), w, h, w / 2, h * 0.76, 47 * z);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, q = ((r * h + y) * img.width + c * w + x) * 4, k = px[o + 3] / 255; for (let j = 0; j < 3; j++) img.data[q + j] = img.data[q + j] * (1 - k) + px[o + j] * k; }
}));
writePng(dest, img);
