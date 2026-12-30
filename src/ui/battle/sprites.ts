// Drawn character sprites for the animated battle (prepared by tools/build-sprites.ts
// into public/sprites/). A figure uses its sprites when they exist and are loaded;
// otherwise the battle falls back to the figures drawn in code.

import type { FigureKind } from './modernPlan';
import { SCALES, SPRITES, TINTED } from './spriteManifest';

/** Sprite set for each kind of figure, when its drawings exist. */
const SET_OF: Partial<Record<FigureKind, string>> = { mob: 'legionary', stat: 'legionary', aux: 'auxiliary', tribe: 'barbarian', cav: 'roman-chivalry', empire: 'persian-chivalry' };

/**
 * Poses asked by the battle and the file names that can serve them, in order:
 * archers "shoot", barbarians strike with "fight1" and throw with "fight2",
 * cavalry charge with "attack1" and shoot with "attack2".
 */
const ALIASES: Record<string, string[]> = {
  attack: ['attack', 'fight1', 'attack1', 'shoot', 'fight2', 'attack2'],
  throw: ['throw', 'fight2', 'attack2', 'shoot', 'attack', 'fight1', 'attack1'],
};

const images = new Map<string, HTMLImageElement>();

function image(unit: string, file: string): HTMLImageElement {
  const key = `${unit}/${file}`;
  let img = images.get(key);
  if (!img) {
    img = new Image();
    // Relative path: works from the dev server and from the page opened from disk.
    img.src = `sprites/${unit}/${file}.png`;
    images.set(key, img);
  }
  return img;
}

export function preloadSprites(): void {
  for (const [unit, poses] of Object.entries(SPRITES)) {
    for (const pose of Object.keys(poses)) {
      image(unit, pose);
      if (TINTED.includes(unit)) image(unit, `${pose}.tint`);
    }
  }
}

const loaded = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

/** The sprite set a figure kind can use now, if any. */
export function spriteSetFor(kind: FigureKind): string | undefined {
  const unit = SET_OF[kind];
  return unit && SPRITES[unit]?.idle && loaded(image(unit, 'idle')) ? unit : undefined;
}

const tinted = new Map<string, HTMLCanvasElement>();

/**
 * The pose with its grey cloth recoloured, composed once and cached. Only canvas
 * compositing is used (no pixel reads), so it also works from file://.
 */
function recoloured(unit: string, pose: string, colour: string): CanvasImageSource {
  const base = image(unit, pose);
  const mask = image(unit, `${pose}.tint`);
  if (!loaded(mask)) return base;
  const key = `${unit}/${pose}/${colour}`;
  let canvas = tinted.get(key);
  if (!canvas) {
    const { w, h } = SPRITES[unit][pose];
    const layer = document.createElement('canvas');
    layer.width = w;
    layer.height = h;
    const l = layer.getContext('2d')!;
    // Colour x mask brightness, kept only where the mask is.
    l.drawImage(mask, 0, 0);
    l.globalCompositeOperation = 'multiply';
    l.fillStyle = colour;
    l.fillRect(0, 0, w, h);
    l.globalCompositeOperation = 'destination-in';
    l.drawImage(mask, 0, 0);
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d')!;
    c.drawImage(base, 0, 0);
    c.drawImage(layer, 0, 0);
    tinted.set(key, canvas);
  }
  return canvas;
}

export interface SpriteOptions {
  /** Align on the feet (standing, fighting) or on the head (walking: steadier). */
  anchor?: 'feet' | 'head';
  /** Colour for the grey cloth of recolourable units (tribes, eastern empires). */
  tint?: string;
}

/**
 * Draws a pose with its feet at the origin, facing +x, scaled so that the
 * standing figure is `height` pixels tall (times the unit's own scale). A missing pose
 * uses its alias, then idle.
 */
export function drawSprite(c: CanvasRenderingContext2D, unit: string, pose: string, height: number, opts: SpriteOptions = {}): void {
  const set = SPRITES[unit];
  const name = (ALIASES[pose] ?? [pose]).find((p) => set[p] && loaded(image(unit, p))) ?? 'idle';
  const info = set[name];
  const s = (height * (SCALES[unit] ?? 1)) / set.idle.h;
  const src = opts.tint && TINTED.includes(unit) ? recoloured(unit, name, opts.tint) : image(unit, name);
  const ax = opts.anchor === 'head' ? info.hx : info.ax;
  c.drawImage(src, -ax * s, -info.ay * s, info.w * s, info.h * s);
}
