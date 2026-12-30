// Strategic map: a painted board (mappa.ts) with the provinces drawn over it
// (src/data/mapShapes.ts) and restyled on every state change. Province status is shown
// by fill, pattern and pieces (mapSoldiers.ts), never by colour alone. The original
// pixel grid only draws the province in the header of the battle screen.

import { foesPresent } from '../core/combat';
import { atPeace } from '../core/pacts';
import { MAP_HEIGHT, MAP_ROWS, MAP_WIDTH } from '../data/mapGrid';
import { ANCHORS, MAP_H, MAP_W, SEA_LINKS, SHAPES } from '../data/mapShapes';
import { PROVINCES } from '../data/provinces';
import { hostilePresence, isRoman, type GameState } from '../core/state';
import { MAPPA } from './mappa';
import { provinceName } from './text';

const SVG = 'http://www.w3.org/2000/svg';
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const SEA = -1;
const NEUTRAL = -2;
/** The painting and the pieces are still sharp at twice their size. */
const MAX_ZOOM = 2;

function cell(x: number, y: number): number {
  if (x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT) return SEA;
  const c = MAP_ROWS[y][x];
  if (c === '.') return SEA;
  if (c === '#') return NEUTRAL;
  return LETTERS.indexOf(c);
}

/** Pixel silhouette of one province and its bounding box (battle screen header). */
export function provinceSilhouette(id: number): { d: string; x: number; y: number; w: number; h: number } {
  const parts: string[] = [];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let y = 0; y < MAP_HEIGHT; y++) {
    let x = 0;
    while (x < MAP_WIDTH) {
      if (cell(x, y) !== id) {
        x++;
        continue;
      }
      let end = x + 1;
      while (end < MAP_WIDTH && cell(end, y) === id) end++;
      parts.push(`M${x} ${y}h${end - x}v1h${x - end}z`);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, end);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y + 1);
      x = end;
    }
  }
  return { d: parts.join(''), x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/** A planned movement shown on the map; `battle` when the destination holds foes. */
export interface Route {
  from: number;
  to: number;
  battle: boolean;
}

export interface MapHighlights {
  current?: number;
  selected?: number;
  /** Provinces offered as destinations (movement, transfers). */
  targets?: readonly number[];
  /** Destination under the soldier being dragged. */
  over?: number;
  routes?: readonly Route[];
  /** Provinces whose general is led by the player: a star beside the name. */
  led?: readonly number[];
}

export interface Point {
  x: number;
  y: number;
}

export interface MapView {
  root: SVGSVGElement;
  /** Where the pieces are drawn: over the routes, under the names. */
  pieces: SVGGElement;
  update(s: GameState, h: MapHighlights): void;
  /** Where the label of a province is, in map cells. */
  anchor(id: number): Point;
  /** A point along the arrow between two provinces, t from 0 to 1. */
  routePoint(from: number, to: number, t: number): Point;
  provinceAt(clientX: number, clientY: number): number | null;
  /** Lights up one province, and marks others; null turns the lights off. */
  light(shown: number | null, marked: readonly number[]): void;
  fromClient(clientX: number, clientY: number): Point;
  toClient(p: Point): Point;
  /** Back to the whole map. */
  whole(): void;
  /** Called when the view zooms or slides. */
  onView(f: () => void): void;
}

export function createMapView(onSelect: (province: number) => void, onHover: (province: number | null) => void): MapView {
  const root = el('svg', {
    viewBox: `0 0 ${MAP_W} ${MAP_H}`,
    class: 'map',
    role: 'group',
    'aria-label': 'Mappa delle province',
  });
  const defs = el('defs');
  const hatch = el('pattern', { id: 'hatch', width: 3, height: 3, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
  hatch.append(el('rect', { width: 3, height: 3, class: 'hatch-bg' }), el('line', { x1: 0, y1: 0, x2: 0, y2: 3, class: 'hatch-line' }));
  const arrow = el('marker', {
    id: 'route-arrow',
    viewBox: '0 0 4 4',
    refX: 2.2,
    refY: 2,
    markerWidth: 2.6,
    markerHeight: 2.6,
    markerUnits: 'userSpaceOnUse',
    orient: 'auto',
  });
  arrow.append(el('path', { d: 'M0 0L4 2L0 4Z', class: 'route-head' }));
  defs.append(hatch, arrow);
  root.append(defs, el('image', { href: MAPPA, width: MAP_W, height: MAP_H, preserveAspectRatio: 'none', class: 'board' }));
  // Colours are multiplied with the painting: relief and borders show through.
  const tint = el('g', { class: 'tint' });
  root.append(tint);

  const shapes = SHAPES.map((d, id) => {
    const path = el('path', { d, 'fill-rule': 'evenodd', class: 'province', tabindex: 0, role: 'button', 'data-id': id });
    path.addEventListener('click', () => onSelect(id));
    path.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelect(id);
      }
    });
    path.addEventListener('mouseenter', () => onHover(id));
    path.addEventListener('mouseleave', () => onHover(null));
    tint.append(path);
    return path;
  });

  const anchor = (id: number) => ANCHORS[id];
  for (const { from, to } of SEA_LINKS) root.append(el('line', { x1: from[0], y1: from[1], x2: to[0], y2: to[1], class: 'sea-link' }));
  const outlines = SHAPES.map((d) => {
    const o = el('path', { d, class: 'outline' });
    root.append(o);
    return o;
  });

  // Planned movements, then the pieces; the names stay readable above both.
  const routeLayer = el('g', { class: 'routes' });
  const pieces = el('g');
  root.append(routeLayer, pieces);

  const labels = PROVINCES.map((p) => {
    const { x, y } = anchor(p.id);
    const group = el('g', { class: 'label', transform: `translate(${x} ${y})` });
    const name = el('text', { class: 'label-name', y: -1.5, 'text-anchor': 'middle' });
    name.textContent = provinceName(p.id);
    const badges = el('g', { class: 'badges', transform: 'translate(0 2.2)' });
    group.append(name, badges);
    root.append(group);
    return { name, badges };
  });

  /** Quadratic curve of a route: start, control point, end. */
  function curve(from: number, to: number): [Point, Point, Point] {
    const a = anchor(from);
    const b = anchor(to);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // Trim both ends so the line does not cover the labels, then bend it slightly.
    const s = { x: a.x + dx * 0.1, y: a.y + dy * 0.1 };
    const e = { x: a.x + dx * 0.86, y: a.y + dy * 0.86 };
    const bend = Math.min(6, len * 0.18);
    const c = { x: (s.x + e.x) / 2 - (dy / len) * bend, y: (s.y + e.y) / 2 + (dx / len) * bend };
    return [s, c, e];
  }
  function routePoint(from: number, to: number, t: number): Point {
    const [s, c, e] = curve(from, to);
    const at = (k: 'x' | 'y') => (1 - t) ** 2 * s[k] + 2 * (1 - t) * t * c[k] + t ** 2 * e[k];
    return { x: at('x'), y: at('y') };
  }

  function drawRoute(r: Route): void {
    const [s, c, e] = curve(r.from, r.to);
    const d = `M${s.x} ${s.y}Q${c.x} ${c.y} ${e.x} ${e.y}`;
    routeLayer.append(el('path', { d, class: 'route-shadow' }), el('path', { d, class: 'route', 'marker-end': 'url(#route-arrow)' }));
    if (!r.battle) return;
    // Crossed swords at 70% of the curve: a battle will follow the arrival.
    const { x: px, y: py } = routePoint(r.from, r.to, 0.7);
    const icon = el('g', { class: 'battle-icon', transform: `translate(${px} ${py})` });
    const title = el('title');
    title.textContent = `Battaglia prevista in ${provinceName(r.to)}`;
    icon.append(
      title,
      el('circle', { r: 2.5 }),
      el('path', { d: 'M-1.4 -1.4L1.2 1.2M1.4 -1.4L-1.2 1.2', class: 'blade' }),
      el('path', { d: 'M0.4 1.4L1.4 0.4M-0.4 1.4L-1.4 0.4', class: 'guard' }),
    );
    routeLayer.append(icon);
  }

  /** Commander mode: a tick when some people here is at peace with Rome. */
  function pactBadge(): SVGGElement {
    const b = el('g', { class: 'badge-pact' });
    b.append(el('circle', { r: 1.5 }), el('path', { d: 'M-0.8 0L-0.2 0.7L0.9 -0.7' }));
    return b;
  }

  // ---- Zoom with the wheel, around the pointer; when zoomed the map slides by dragging it.
  let zoom = 1, left = 0, top = 0;
  const viewed: (() => void)[] = [];
  /** Shows the map at this zoom with the point `at` where it is now on the screen, moved by `by` map cells. */
  function view(z: number, at: Point = { x: 0, y: 0 }, by: Point = { x: 0, y: 0 }): void {
    const k = zoom / z;
    const inside = (v: number, size: number) => Math.min(size - size / z, Math.max(0, v));
    left = inside(at.x - (at.x - left) * k + by.x, MAP_W);
    top = inside(at.y - (at.y - top) * k + by.y, MAP_H);
    zoom = z;
    root.setAttribute('viewBox', `${left} ${top} ${MAP_W / z} ${MAP_H / z}`);
    root.classList.toggle('zoomed', z > 1);
    viewed.forEach((f) => f());
  }
  const fromClient = (x: number, y: number): Point => {
    const p = new DOMPoint(x, y).matrixTransform(root.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  };
  root.addEventListener('wheel', (e) => {
    // Pixels, lines or pages, depending on the browser; one notch is about 20%.
    const turn = Math.max(-200, Math.min(200, e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 100 : 1)));
    let z = Math.min(MAX_ZOOM, Math.max(1, zoom * Math.exp(-turn * 0.0018)));
    if (z < 1.03) z = 1;
    if (z === zoom && z === 1) return; // the whole map is already in view: the page scrolls
    e.preventDefault();
    if (z !== zoom) view(z, fromClient(e.clientX, e.clientY));
  }, { passive: false });
  let slide: { x: number; y: number; moved: boolean } | null = null;
  root.addEventListener('pointerdown', (e) => {
    slide = null;
    if (zoom > 1 && e.button === 0 && !(e.target as Element).closest('.soldier:not(.fixed)')) slide = { x: e.clientX, y: e.clientY, moved: false };
  });
  addEventListener('pointermove', (e) => {
    if (!slide) return;
    if (!(e.buttons & 1)) { root.classList.remove('sliding'); slide = null; return; }
    if (!slide.moved && Math.hypot(e.clientX - slide.x, e.clientY - slide.y) < 5) return;
    const a = fromClient(slide.x, slide.y), b = fromClient(e.clientX, e.clientY);
    slide = { x: e.clientX, y: e.clientY, moved: true };
    root.classList.add('sliding');
    view(zoom, undefined, { x: a.x - b.x, y: a.y - b.y });
  });
  addEventListener('pointerup', () => root.classList.remove('sliding'));
  // The click that ends a slide chooses nothing.
  root.addEventListener('click', (e) => {
    if (slide?.moved) e.stopPropagation();
    slide = null;
  }, true);

  return {
    root,
    pieces,
    whole: () => view(1),
    onView: (f) => void viewed.push(f),
    anchor,
    routePoint,
    light(shown, marked) {
      for (const paths of [shapes, outlines]) paths.forEach((p, id) => {
        p.classList.toggle('lit', id === shown);
        p.classList.toggle('marked', marked.includes(id));
      });
    },
    provinceAt(x, y) {
      const path = document.elementsFromPoint(x, y).find((e) => e.classList.contains('province') && root.contains(e));
      return path ? Number(path.getAttribute('data-id')) : null;
    },
    fromClient,
    toClient(q) {
      const p = new DOMPoint(q.x, q.y).matrixTransform(root.getScreenCTM()!);
      return { x: p.x, y: p.y };
    },
    update(s, h) {
      routeLayer.replaceChildren();
      for (const r of h.routes ?? []) drawRoute(r);
      s.provinces.forEach((p, id) => {
        const roman = isRoman(p);
        const status = roman ? (hostilePresence(p) > 0 ? 'disputed' : 'roman') : 'barbarian';
        shapes[id].setAttribute('class', `province ${status}`);
        shapes[id].setAttribute(
          'aria-label',
          `${provinceName(id)}: ${roman ? (status === 'disputed' ? 'romana, contesa' : 'romana') : 'non romana'}`,
        );
        outlines[id].setAttribute(
          'class',
          [
            'outline',
            h.current === id ? 'current' : '',
            h.selected === id ? 'selected' : '',
            h.targets?.includes(id) ? 'target' : '',
            h.over === id ? 'over' : '',
          ].join(' '),
        );
        const { name, badges } = labels[id];
        name.textContent = `${h.led?.includes(id) ? '★ ' : ''}${provinceName(id)}`;
        badges.replaceChildren();
        if (roman && foesPresent(p).some((f) => atPeace(s, id, f))) badges.append(pactBadge());
      });
    },
  };
}
