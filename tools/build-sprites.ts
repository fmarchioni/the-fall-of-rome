// Prepares the battle sprites drawn on a solid green background:
//   assets/sprites/<unit>/<pose>.png  ->  public/sprites/<unit>/<pose>.png (transparent, cropped)
//                                      +  src/ui/battle/spriteManifest.ts  (sizes and anchors)
// The green is removed here, at build time, because a page opened from disk
// (file://) may draw images but not read their pixels.
//   npm run sprites

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readPng, writePng, type Image } from './png';

const SRC = 'assets/sprites';
const OUT = 'public/sprites';
const MANIFEST = 'src/ui/battle/spriteManifest.ts';

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Green background -> transparency, with soft edges and the green spill removed. */
function keyGreen(img: Image): Image {
  const data = new Uint8Array(img.data);
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const green = (g - Math.max(r, b)) / 255;
    data[i + 3] = Math.round(data[i + 3] * (1 - smoothstep(0.22, 0.55, green)));
    if (g > Math.max(r, b)) data[i + 1] = Math.max(r, b); // the characters have no green
  }
  return { ...img, data };
}

/** Removes specks left on the background (e.g. JPEG noise): pieces much smaller than the figure. */
function despeck(img: Image): Image {
  const { width: w, height: h } = img;
  const label = new Int32Array(w * h).fill(-1);
  const sizes: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (label[start] >= 0 || img.data[start * 4 + 3] <= 12) continue;
    const id = sizes.length;
    let size = 0;
    const stack = [start];
    label[start] = id;
    while (stack.length) {
      const p = stack.pop()!;
      size++;
      const x = p % w;
      const y = (p - x) / w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        const q = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || label[q] >= 0 || img.data[q * 4 + 3] <= 12) continue;
        label[q] = id;
        stack.push(q);
      }
    }
    sizes.push(size);
  }
  const keep = Math.max(...sizes, 0) * 0.01;
  const data = new Uint8Array(img.data);
  for (let p = 0; p < w * h; p++) if (label[p] >= 0 && sizes[label[p]] < keep) data[p * 4 + 3] = 0;
  return { ...img, data };
}

/** Crops to the visible pixels plus a margin. */
function crop(img: Image, margin = 2): Image {
  let [x0, y0, x1, y1] = [img.width, img.height, -1, -1];
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (img.data[(y * img.width + x) * 4 + 3] > 12) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
  }
  if (x1 < 0) throw new Error('empty sprite');
  x0 = Math.max(0, x0 - margin);
  y0 = Math.max(0, y0 - margin);
  x1 = Math.min(img.width - 1, x1 + margin);
  y1 = Math.min(img.height - 1, y1 + margin);
  const width = x1 - x0 + 1;
  const height = y1 - y0 + 1;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    data.set(img.data.subarray(((y + y0) * img.width + x0) * 4, ((y + y0) * img.width + x1 + 1) * 4), y * width * 4);
  }
  return { width, height, data };
}

/** Anchors: centre of the feet (lowest 12%) and of the head (top 22%), both on the bottom line. */
function anchor(img: Image, lying: boolean): { ax: number; hx: number; ay: number } {
  let bottom = 0;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (img.data[(y * img.width + x) * 4 + 3] > 128) bottom = y;
  if (lying) return { ax: Math.round(img.width / 2), hx: Math.round(img.width / 2), ay: bottom };
  const centre = (from: number, to: number) => {
    let sum = 0;
    let n = 0;
    for (let y = from; y <= to; y++) {
      for (let x = 0; x < img.width; x++) {
        if (img.data[(y * img.width + x) * 4 + 3] > 128) {
          sum += x;
          n++;
        }
      }
    }
    return Math.round(sum / Math.max(1, n));
  };
  return { ax: centre(Math.round(bottom - img.height * 0.12), bottom), hx: centre(0, Math.round(img.height * 0.22)), ay: bottom };
}

function mirror(img: Image): Image {
  const data = new Uint8Array(img.data.length);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const s = (y * img.width + x) * 4;
      data.set(img.data.subarray(s, s + 4), (y * img.width + (img.width - 1 - x)) * 4);
    }
  }
  return { ...img, data };
}

/**
 * Recolour mask: the grey cloth and shield (low saturation, mid brightness),
 * brightened so that multiplying by a colour gives that colour. Blades and
 * other light metal stay out (too bright), as do dark trousers and outlines.
 */
function tintMask(img: Image, maxLight = 0.7): Image {
  const { width: w, height: h } = img;
  const n = w * h;
  // Grey candidates: low saturation, mid brightness (dark outlines and trousers, and bright highlights, excluded).
  const weight = new Float32Array(n);
  const light = new Float32Array(n);
  for (let p = 0; p < n; p++) {
    const [r, g, b] = [img.data[p * 4], img.data[p * 4 + 1], img.data[p * 4 + 2]];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    light[p] = (max + min) / 510;
    const sat = max === 0 ? 0 : (max - min) / max;
    weight[p] = (1 - smoothstep(0.1, 0.2, sat)) * smoothstep(0.2, 0.3, light[p]) * (1 - smoothstep(maxLight - 0.04, maxLight + 0.04, light[p]));
  }
  // Grey areas separated by the outlines: cloth and shield are compact, blades and
  // spear heads long and thin, arrow heads tiny. Only the compact ones are recoloured.
  const label = new Int32Array(n).fill(-1);
  const keep: boolean[] = [];
  for (let start = 0; start < n; start++) {
    if (label[start] >= 0 || weight[start] < 0.3) continue;
    const id = keep.length;
    const pixels: number[] = [];
    const stack = [start];
    label[start] = id;
    while (stack.length) {
      const p = stack.pop()!;
      pixels.push(p);
      const x = p % w;
      const y = (p - x) / w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        const q = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || label[q] >= 0 || weight[q] < 0.3) continue;
        label[q] = id;
        stack.push(q);
      }
    }
    // Elongation from the spread of the pixels along their main axes.
    let mx = 0;
    let my = 0;
    for (const p of pixels) {
      mx += p % w;
      my += Math.floor(p / w);
    }
    mx /= pixels.length;
    my /= pixels.length;
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    for (const p of pixels) {
      const dx = (p % w) - mx;
      const dy = Math.floor(p / w) - my;
      sxx += dx * dx;
      syy += dy * dy;
      sxy += dx * dy;
    }
    const tr = (sxx + syy) / 2;
    const det = Math.sqrt(((sxx - syy) / 2) ** 2 + sxy * sxy);
    const elongation = Math.sqrt((tr + det) / Math.max(1e-6, tr - det));
    keep.push(pixels.length >= 40 && elongation < 3.2);
  }
  const data = new Uint8Array(img.data.length);
  for (let p = 0; p < n; p++) {
    // Soft edge pixels (weight < 0.3) follow the area next to them.
    let id = label[p];
    if (id < 0 && weight[p] > 0) {
      const x = p % w;
      for (const q of [p - 1, p + 1, p - w, p + w]) if (q >= 0 && q < n && Math.abs((q % w) - x) <= 1 && label[q] >= 0) id = label[q];
    }
    const v = Math.min(255, Math.round((light[p] / 0.55) * 255));
    data.set([v, v, v, id >= 0 && keep[id] ? Math.round(img.data[p * 4 + 3] * weight[p]) : 0], p * 4);
  }
  return { ...img, data };
}

interface UnitConfig {
  /** Direction the drawings face; "left" ones are mirrored so that all face right. */
  facing?: 'left' | 'right';
  /** Grey cloth and shield recoloured per tribe. */
  tint?: boolean;
  /** Brightest grey still recoloured (default 0.7): lower it to keep a silver helmet out. */
  tintMaxLight?: number;
  /** Size relative to the other units (e.g. 0.9 when the drawing has no crest to make it taller). */
  scale?: number;
}

const manifest: Record<string, Record<string, { w: number; h: number; ax: number; hx: number; ay: number }>> = {};
const tinted: string[] = [];
const scales: Record<string, number> = {};
rmSync(OUT, { recursive: true, force: true });
// Folders starting with "_" (e.g. _originali, untouched copies of edited drawings) are skipped.
for (const unit of existsSync(SRC) ? readdirSync(SRC).filter((d) => !d.startsWith('_')).sort() : []) {
  const dir = join(SRC, unit);
  const poses = readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.png')).sort(); // PNG only: convert JPEG first
  if (!poses.length) continue;
  const configFile = join(dir, 'sprite.json');
  const config: UnitConfig = existsSync(configFile) ? JSON.parse(readFileSync(configFile, 'utf8')) : {};
  if (config.tint) tinted.push(unit);
  if (config.scale) scales[unit] = config.scale;
  mkdirSync(join(OUT, unit), { recursive: true });
  manifest[unit] = {};
  for (const file of poses) {
    const pose = file.replace(/\.png$/i, '');
    let img = crop(despeck(keyGreen(readPng(join(dir, file)))));
    if (config.facing === 'left') img = mirror(img);
    writePng(join(OUT, unit, `${pose}.png`), img);
    if (config.tint) writePng(join(OUT, unit, `${pose}.tint.png`), tintMask(img, config.tintMaxLight));
    manifest[unit][pose] = { w: img.width, h: img.height, ...anchor(img, pose === 'dead') };
    console.log(`${unit}/${pose}: ${img.width}x${img.height}${config.facing === 'left' ? ' (mirrored)' : ''}`);
  }
}

writeFileSync(
  MANIFEST,
  `// GENERATED by tools/build-sprites.ts from assets/sprites/ — do not edit by hand.
// Size of each prepared sprite and its anchors, in pixels: ax centre of the
// feet, hx centre of the head, ay bottom line. All sprites face right.

export interface SpriteInfo {
  w: number;
  h: number;
  ax: number;
  hx: number;
  ay: number;
}

export const SPRITES: Record<string, Record<string, SpriteInfo>> = ${JSON.stringify(manifest, null, 2)};

/** Units with a "<pose>.tint.png" mask for recolouring. */
export const TINTED: string[] = ${JSON.stringify(tinted)};

/** Size of each unit relative to the others (1 when not given). */
export const SCALES: Record<string, number> = ${JSON.stringify(scales)};
`,
);
console.log(`${MANIFEST} written`);
