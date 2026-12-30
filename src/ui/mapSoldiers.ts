// Pieces on the strategic map, moved as on a board: soldiers (movement phase) and money
// (income phase). In every phase each province also shows its enemies, one piece per people. Drag one to a neighbouring province, or click it (Enter) and then the
// destination. In the income phase a click on a province opens its card, with + and -
// under each kind of troops. What is allowed is decided by the panel that shows the board.

import { MAP_W } from '../data/mapShapes';
import { el, type MapView } from './mapView';
import type { Kind } from './movePlan';
import { romanUnits, type GameState } from '../core/state';
import { TRIBES } from '../data/foes';
import type { Intel } from './intel';
import { PEDINE } from './pedine';
import { empireName, fmt, provinceName, tribeName } from './text';

export type Piece = Kind | 'stat' | 'coin';
export const KIND_LABEL: Record<Piece, string> = { stat: 'Legioni statiche', mob: 'Legioni mobili', cav: 'Cavalleria', aux: 'Ausiliari', coin: 'Denaro' };
/** The drawing of each kind, among those cut by tools/pedine.ts. */
const DRAWN: Record<Piece, keyof typeof PEDINE> = { stat: 'statiche', mob: 'mobili', cav: 'cavalleria', aux: 'ausiliari', coin: 'denaro' };
/** Height of a legionary with his spear and distance between pieces, in map cells. */
const HEIGHT = 16.5;
const PIXEL = HEIGHT / PEDINE.statiche.h;
const STEP: Record<Piece, number> = { stat: 8.4, mob: 9, cav: 10, aux: 8.8, coin: 8.8 };
/** The enemies' sheets are drawn a little smaller than the Roman one: this makes the bases equal. */
const FOE_SCALE = 1.1;
const RIDERS = new Set<string>(['berberi', 'arabi', 'ostragothi', 'hunni', 'persii']);
/** The money is drawn a little larger than on its sheet. */
const COIN_SCALE = 1.1;
/** The horseman is as tall as a legionary on his sheet, and so much bulkier: smaller, he weighs the same to the eye. */
const CAV_SCALE = 0.84;
/** Room for the pieces of a province, in map cells: where it is not enough they are drawn smaller, down to SMALLEST. */
const ROOM = 47;
const LITTLE_ROOM: Record<number, number> = { 2: 28, 4: 19, 8: 19, 9: 19, 10: 19, 11: 34, 13: 19, 14: 24, 16: 15, 17: 15, 19: 23, 20: 24, 25: 19 };
const SMALLEST = 0.54;
/** Largest size where Romans and enemies share a province, in two rows: more in the wide provinces, less in Dacia. */
const TWO_ROWS = 0.72;
const TWO_ROWS_AT: Record<number, number> = { 1: 0.95, 3: 0.95, 10: 0.6, 11: 0.9, 12: 0.8 };
/** The enemies' row, moved sideways from the Romans' to stay on its own land. */
const FOES_ASIDE: Record<number, number> = { 0: -13, 2: 1, 6: 8, 7: -5, 8: 1.5, 11: -3 };
/** In Phazania the pieces stand beside the name, clear of Africa. */
const BESIDE: Record<number, { x: number; y: number }> = { 15: { x: 12, y: 6.5 } };
/** Orders on the march share the arrow of their route. */
const MARCH_SIZE = [1, 0.75, 0.58, 0.5];
/** Pointer travel, in pixels, that turns a click into a drag. */
const DRAG = 5;
/** How far off a province (in map cells) a soldier may be dropped and still reach it. */
const SNAP = 9;

export interface Move {
  from: number;
  to: number;
  kind: Piece;
  n: number;
}

export interface CardRow {
  kind: Piece;
  n: number;
  note: string;
  /** Missing when not possible now. */
  minus?: () => void;
  plus?: () => void;
}
export interface Card {
  money: number;
  rows: CardRow[];
}

export interface Board {
  /** Pieces standing in the provinces, with their number; `fixed` ones cannot leave. */
  pieces: (Omit<Move, 'to'> & { fixed?: boolean })[];
  /** Troops of a province that can be changed with + and -. */
  card?(id: number): Card | null;
  /** Orders already given. */
  moves: Move[];
  /** Provinces a piece can reach from here. */
  targets(from: number): readonly number[];
  /** Gives the order; n = 0 cancels it. */
  set(m: Move): void;
  /** Warning about an order being chosen, or ''. */
  warn?(m: Move): string;
  /** A piece was dropped where it cannot go; null when a new move begins. */
  refused(where: { from: number; to: number } | null): void;
}

/** A people on its way from one province to another. */
export interface March {
  from: number;
  to: number;
  /** Its drawing: the name in small letters. */
  people: string;
}
/** Milliseconds of a march, of the clash that follows it, and of one blow. */
const MARCH = 1900;
const CLASH = 1100;
const BLOW = 550;

export interface MapSoldiers {
  /** Enemies walk to their provinces, then the pieces show the new state; those in `at` charge the Romans. */
  march(moves: readonly March[], s: GameState, intel: Intel, at: number | undefined, done: () => void): void;
  /** The pieces of a province fight until told otherwise; null stops them, and any march. */
  clash(at: number | null): void;
  /** The state to show: enemies, and Romans where the board of the phase has no pieces. Drawn at the next show(). */
  world(s: GameState, intel: Intel): void;
  /** Shows the pieces of the phase; null removes them. */
  show(b: Board | null): void;
  /** Click on a province: true when it was meant as the destination of the chosen piece; otherwise opens its card, if any. */
  click(id: number): boolean;
}

interface Pick {
  from: number;
  kind: Piece;
}

interface Foe {
  drawing: keyof typeof PEDINE;
  name: string;
  /** From the last battle there; '?' when unknown. */
  n: string;
  step: number;
}
/** The enemies in a province, one entry per people. */
function foesOf(s: GameState, intel: Intel, id: number): Foe[] {
  const p = s.provinces[id];
  const report = intel[id];
  const foe = (key: string, name: string, n: number | undefined): Foe => ({ drawing: key as Foe['drawing'], name, n: n && n > 0 ? fmt(Math.round(n)) : '?', step: RIDERS.has(key) ? 10.6 : 8.8 });
  return [
    ...TRIBES.flatMap((t, i) => (p.tribes[i] > 0 ? [foe(t.toLowerCase(), tribeName(i), report?.tribes[i])] : [])),
    ...(['armenii', 'persii'] as const).flatMap((e) => (p[e] > 0 ? [foe(e, empireName(e), report?.[e])] : [])),
  ];
}

/** One piece standing on the origin; soldiers face right, enemies left. */
function figure(kind: Piece | Foe['drawing']): SVGGElement {
  const g = el('g');
  const ours = kind in DRAWN;
  const { src, w, h, cx } = PEDINE[ours ? DRAWN[kind as Piece] : (kind as Foe['drawing'])];
  const px = PIXEL * (kind === 'coin' ? COIN_SCALE : kind === 'cav' ? CAV_SCALE : ours ? 1 : FOE_SCALE);
  g.append(el('image', { href: src, class: kind === 'coin' ? 'coin' : '', x: -cx * px, y: -h * px, width: w * px, height: h * px }));
  return g;
}

/** A soldier at the given size, with the area that takes the pointer. */
function token(step: number, size: number, drawing: SVGGElement, n: string): SVGElement[] {
  const w = step * size;
  const h = HEIGHT * size;
  const scaled = el('g', { transform: `scale(${size})` });
  scaled.append(drawing);
  return [el('rect', { class: 'grip', x: -w / 2, y: -h, width: w, height: h + 0.8 }), scaled, count(n)];
}

const plate = (text: string) => 1.5 + text.length * 1.25;
/** The number, on a plate in front of the base. */
function count(text: string): SVGGElement {
  const g = el('g', { class: 'count' });
  const w = plate(text);
  const t = el('text', { y: 0.95, 'text-anchor': 'middle' });
  t.textContent = text;
  g.append(el('rect', { x: -w / 2, y: -1.3, width: w, height: 2.9, rx: 1.2 }), t);
  return g;
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createMapSoldiers(map: MapView, host: HTMLElement, onPick: (from: number | null, targets: number[], over: number | null) => void, onProvince: (id: number) => void): MapSoldiers {
  let board: Board | null = null;
  let shown: { s: GameState; intel: Intel } | null = null;
  let picked: Pick | null = null;
  let over: number | null = null;
  let drag: { x: number; y: number; ghost: SVGGElement | null; again: boolean } | null = null;
  const layer = el('g', { class: 'soldiers' });
  map.pieces.append(layer);
  const box = document.createElement('div');
  box.className = 'move-box';
  box.hidden = true;
  host.append(box);
  const card = document.createElement('div');
  card.className = 'province-box';
  card.hidden = true;
  host.append(card);
  /** Province whose card is open. */
  let opened: number | null = null;

  /** Changes at every new animation: the one running sees it and stops. */
  let motion = 0;
  const place = (g: SVGGElement) => (g.dataset.at ?? '0 0').split(' ').map(Number) as [number, number];
  /** Romans and enemies of a province step towards each other and back, for some time or until stopped. */
  function fight(at: number, time: number, then: () => void): void {
    const turn = ++motion;
    const start = performance.now();
    const step = (t: number) => {
      const over = t - start >= time;
      if (turn !== motion) return;
      layer.querySelectorAll<SVGGElement>(`.soldier[data-from="${at}"]:not([data-kind="coin"]):not(.marching)`).forEach((g, i) => {
        const [x, y] = place(g);
        const foe = g.classList.contains('foe');
        const k = over ? 0 : Math.abs(Math.sin(((t - start) / BLOW) * Math.PI + (time === Infinity ? i * 0.9 : 0)));
        g.setAttribute('transform', `translate(${x} ${y + k * (foe ? 3.2 : -1.2)})`);
      });
      if (over) then();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const tellPick = () => onPick(picked?.from ?? null, picked && board ? [...board.targets(picked.from)] : [], over);
  function pick(p: Pick | null): void {
    if (p) openCard(null);
    picked = p;
    over = null;
    if (p) board?.refused(null);
    layer.querySelectorAll('.soldier').forEach((s) => s.classList.toggle('picked', !!p && s.getAttribute('data-from') === String(p.from) && s.getAttribute('data-kind') === p.kind));
    tellPick();
  }
  /** The soldier goes back; the panel explains why. */
  function putBack(from: number, to: number | null): void {
    pick(null);
    if (to !== null && to !== from) board?.refused({ from, to });
  }
  function closeBox(): void {
    box.hidden = true;
    box.replaceChildren();
  }

  // The two windows follow their province when the map zooms or slides.
  let placeCard = () => {};
  let placeBox = () => {};
  map.onView(() => {
    if (!card.hidden) placeCard();
    if (!box.hidden) placeBox();
  });

  function openCard(id: number | null): void {
    const content = id === null ? null : board?.card?.(id);
    const focus = opened === id ? card.querySelector<HTMLElement>(':focus')?.dataset : undefined;
    opened = content ? id : null;
    card.hidden = !content;
    card.replaceChildren();
    if (!content || id === null) return;
    const name = provinceName(id);
    card.innerHTML = `<header><strong>${name}</strong><button type="button" data-close aria-label="Chiudi">✕</button></header>
      <p class="card-money" aria-live="polite"><svg viewBox="-5 -6.8 10 7.2" aria-hidden="true"></svg>Denaro <strong>${content.money}</strong></p>
      ${content.rows.map((r) => `<section class="${r.n || r.plus ? '' : 'off'}"><svg viewBox="-8.6 -17 17.2 17.6" aria-hidden="true" data-draw="${r.kind}"></svg><div><h3>${KIND_LABEL[r.kind]}</h3>
        <div class="move-count"><button type="button" data-kind="${r.kind}" data-by="minus" aria-label="${KIND_LABEL[r.kind]}: una di meno"${r.minus ? '' : ' disabled'}>−</button><output>${r.n}</output><button type="button" data-kind="${r.kind}" data-by="plus" aria-label="${KIND_LABEL[r.kind]}: una di più"${r.plus ? '' : ' disabled'}>+</button></div></div>
        <small>${r.note}</small></section>`).join('')}`;
    card.querySelector('.card-money svg')!.append(figure('coin'));
    card.querySelectorAll<SVGElement>('[data-draw]').forEach((g) => g.append(figure(g.dataset.draw as Piece)));
    card.onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      if (b.dataset.close !== undefined) return openCard(null);
      content.rows.find((r) => r.kind === b.dataset.kind)?.[b.dataset.by as 'minus' | 'plus']?.();
    };
    // Beside the province, on the side with more room.
    placeCard = () => {
      const at = map.toClient(map.anchor(id));
      const area = host.getBoundingClientRect();
      const x = at.x - area.left;
      const left = x + 48 + card.offsetWidth < area.width ? x + 48 : x - 48 - card.offsetWidth;
      card.style.left = `${Math.max(4, Math.min(left, area.width - card.offsetWidth - 4))}px`;
      card.style.top = `${Math.max(4, Math.min(at.y - area.top - card.offsetHeight / 2, area.height - card.offsetHeight - 4))}px`;
    };
    placeCard();
    // The same button keeps the focus after a change, or the other one when it is no longer possible.
    const again = focus && card.querySelector<HTMLButtonElement>(`[data-kind="${focus.kind}"][data-by="${focus.by}"]:not(:disabled), [data-kind="${focus.kind}"]:not(:disabled)`);
    (again || card.querySelector<HTMLButtonElement>('[data-kind]:not(:disabled), button'))?.focus({ preventScroll: true });
  }

  function draw(): void {
    layer.replaceChildren();
    map.root.querySelectorAll('.on-march').forEach((g) => g.remove());
    if (!shown) return;
    const { s, intel } = shown;
    const onBoard = new Set(board?.pieces.map((p) => p.from));
    // From north to south, so that who stands nearer is in front.
    const ids = s.provinces.map((_, id) => id).sort((a, b) => map.anchor(a).y - map.anchor(b).y);
    for (const from of ids) {
      const p = s.provinces[from];
      const here: Board['pieces'] = onBoard.has(from)
        ? board!.pieces.filter((x) => x.from === from && (x.n > 0 || x.kind === 'coin'))
        : romanUnits(p) > 0 ? (['stat', 'mob', 'cav', 'aux'] as const).filter((k) => p[k] > 0).map((kind) => ({ from, kind, n: p[kind], fixed: true })) : [];
      const foes = foesOf(s, intel, from);
      if (!here.length && !foes.length) continue;
      // Romans in the south of the province, enemies in a row of their own to the north; many peoples together overlap.
      const room = LITTLE_ROOM[from] ?? ROOM;
      const ours = here.reduce((w, x) => w + STEP[x.kind], 0);
      const last = foes.at(-1)?.step ?? 0;
      const tight = Math.max(0, ...foes.map((f) => plate(f.n))) + 0.2;
      const both = here.length > 0 && foes.length > 0;
      const largest = both ? (TWO_ROWS_AT[from] ?? TWO_ROWS) : 1;
      const size = Math.max(SMALLEST, Math.min(largest, room / Math.max(ours, last + Math.max(0, foes.length - 1) * tight)));
      const apart = foes.length > 1 ? Math.max(tight, (room - last * size) / (foes.length - 1)) : 0;
      const steps = foes.map((f, i) => (i === foes.length - 1 ? f.step * size : Math.min(f.step * size, apart)));
      const a = map.anchor(from);
      const beside = BESIDE[from] ?? { x: 0, y: 0 };
      const middle = a.x + beside.x;
      const y = a.y - 5 + beside.y;
      const start = (centre: number, width: number) => Math.max(0.5, Math.min(centre - width / 2, MAP_W - width - 0.5));
      // The enemies first: they stand behind.
      const foesY = both ? y - HEIGHT * size - 0.6 : y;
      let x = start(middle + (both ? (FOES_ASIDE[from] ?? 0) : 0), steps.reduce((a, b) => a + b, 0));
      foes.forEach((f, i) => {
        const g = el('g', { class: 'soldier fixed foe', transform: `translate(${x + (f.step * size) / 2} ${foesY})`, 'data-from': from, 'data-kind': 'foe', 'data-people': f.drawing, 'data-at': `${x + (f.step * size) / 2} ${foesY}`, 'data-size': size });
        const title = el('title');
        title.textContent = `${f.name} in ${provinceName(from)}: ${f.n === '?' ? 'numero sconosciuto' : f.n}`;
        g.append(title, ...token(f.step, size, figure(f.drawing), f.n));
        layer.append(g);
        x += steps[i];
      });
      x = start(middle, ours * size);
      for (const { kind, n, fixed } of here) {
        const g = el('g', {
          class: fixed ? 'soldier fixed' : 'soldier',
          transform: `translate(${x + (STEP[kind] * size) / 2} ${y})`,
          'data-from': from,
          'data-kind': kind,
          'data-at': `${x + (STEP[kind] * size) / 2} ${y}`,
          tabindex: 0,
          role: 'button',
          'aria-label': `${provinceName(from)}, ${KIND_LABEL[kind]}: ${n}. ${fixed ? 'Apri la provincia' : 'Scegli e poi indica la provincia di arrivo'}`,
        });
        const title = el('title');
        title.textContent = `${KIND_LABEL[kind]}: ${n}`;
        g.append(title, ...token(STEP[kind], size, figure(kind), String(n)));
        layer.append(g);
        x += STEP[kind] * size;
      }
    }
    if (!board) return;
    const { moves: orders } = board;
    // Pieces on the march, over the arrow of their route.
    const routes = new Map<string, Move[]>();
    for (const m of orders) {
      const key = `${m.from}-${m.to}`;
      routes.set(key, [...(routes.get(key) ?? []), m]);
    }
    for (const moves of routes.values()) {
      const { from, to } = moves[0];
      const mid = map.routePoint(from, to, 0.42);
      const left = map.anchor(to).x < map.anchor(from).x;
      const size = MARCH_SIZE[moves.length];
      let x = mid.x - moves.reduce((w, m) => w + STEP[m.kind] * size, 0) / 2;
      for (const m of moves) {
        const g = el('g', {
          class: 'soldier marching',
          transform: `translate(${x + (STEP[m.kind] * size) / 2} ${mid.y + 3})`,
          'data-from': from,
          'data-to': to,
          'data-kind': m.kind,
          tabindex: 0,
          role: 'button',
          'aria-label': `${KIND_LABEL[m.kind]}: ${m.n} da ${provinceName(from)} a ${provinceName(to)}. Cambia o annulla`,
        });
        const title = el('title');
        title.textContent = `${KIND_LABEL[m.kind]}: ${m.n} verso ${provinceName(to)}. Clic per cambiare`;
        const s = figure(m.kind);
        if (left && m.kind !== 'coin') s.setAttribute('transform', 'scale(-1 1)');
        g.append(title, ...token(STEP[m.kind], size, s, String(m.n)));
        layer.append(g);
        x += STEP[m.kind] * size;
      }
    }
  }

  function change(m: Move): void {
    closeBox();
    board?.set(m);
  }

  /** "How many?" next to the destination. A single piece goes without asking. */
  function ask(from: number, to: number, kind: Piece): void {
    if (!board) return;
    const { pieces, moves, warn } = board;
    const already = moves.find((m) => m.from === from && m.to === to && m.kind === kind)?.n ?? 0;
    const max = already + (pieces.find((p) => p.from === from && p.kind === kind)?.n ?? 0);
    pick(null);
    if (max < 1) return;
    if (max === 1 && !already) return change({ from, to, kind, n: 1 });
    let n = Math.min(max, already || 1);
    box.innerHTML = `<p><strong>${KIND_LABEL[kind]}</strong><br>${provinceName(from)} → ${provinceName(to)}</p>
      <div class="move-count"><button type="button" data-n="-1" aria-label="Uno di meno">−</button><output aria-live="polite"></output><button type="button" data-n="1" aria-label="Uno di più">+</button><button type="button" data-n="max">${kind === 'coin' ? 'Tutto' : 'Tutte'}</button></div>
      <p class="warn" data-out="leave"></p>
      <div class="move-count"><button type="button" class="primary" data-ok>Sposta</button><button type="button" data-cancel>${already ? 'Richiama' : 'Annulla'}</button></div>`;
    const show = () => {
      box.querySelector('output')!.textContent = `${n}/${max}`;
      box.querySelector<HTMLButtonElement>('[data-n="-1"]')!.disabled = n <= 1;
      box.querySelector<HTMLButtonElement>('[data-n="1"]')!.disabled = n >= max;
      box.querySelector('[data-out="leave"]')!.textContent = warn?.({ from, to, kind, n }) ?? '';
    };
    box.onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      if (b.dataset.ok !== undefined) change({ from, to, kind, n });
      else if (b.dataset.cancel !== undefined) {
        if (already) change({ from, to, kind, n: 0 });
        else closeBox();
      } else {
        n = b.dataset.n === 'max' ? max : Math.min(max, Math.max(1, n + Number(b.dataset.n)));
        show();
      }
    };
    show();
    box.hidden = false;
    placeBox = () => {
      const at = map.toClient(map.anchor(to));
      const area = host.getBoundingClientRect();
      const place = (v: number, size: number, room: number) => Math.max(4, Math.min(v, room - size - 4));
      box.style.left = `${place(at.x - area.left + 24, box.offsetWidth, area.width)}px`;
      box.style.top = `${place(at.y - area.top + 12, box.offsetHeight, area.height)}px`;
    };
    placeBox();
    box.querySelector<HTMLButtonElement>('[data-ok]')!.focus();
  }

  /** The province under the pointer. Pieces stick out over the borders: each counts as its own province. */
  function under(x: number, y: number): number | null {
    const piece = document.elementFromPoint(x, y)?.closest<SVGGElement>('.soldier:not(.marching)');
    return piece ? Number(piece.dataset.from) : map.provinceAt(x, y);
  }

  /** The neighbour under the pointer, or the nearest one when the soldier falls just outside it. */
  function destination(x: number, y: number, from: number): number | null {
    const id = under(x, y);
    const targets = board?.targets(from) ?? [];
    if (id !== null) return targets.includes(id) ? id : null;
    const p = map.fromClient(x, y);
    const near = targets
      .map((n) => ({ n, d: Math.hypot(map.anchor(n).x - p.x, map.anchor(n).y - p.y) }))
      .sort((a, b) => a.d - b.d)[0];
    return near && near.d <= SNAP ? near.n : null;
  }

  const tokenOf = (e: Event) => (e.target as Element).closest<SVGGElement>('.soldier');
  function use(t: SVGGElement, again: boolean): void {
    const from = Number(t.dataset.from);
    const kind = t.dataset.kind as Piece;
    if (t.dataset.to !== undefined) ask(from, Number(t.dataset.to), kind);
    else pick(again ? null : { from, kind });
  }

  layer.addEventListener('pointerdown', (e) => {
    const t = tokenOf(e);
    if (!t || e.button !== 0 || drag) return;
    if (t.classList.contains('fixed')) return; // see the click below
    e.preventDefault();
    closeBox();
    openCard(null);
    if (t.dataset.to !== undefined) return use(t, false);
    const p = { from: Number(t.dataset.from), kind: t.dataset.kind as Piece };
    const again = picked?.from === p.from && picked.kind === p.kind;
    pick(p);
    drag = { x: e.clientX, y: e.clientY, ghost: null, again };
  });
  // Standing troops belong to their province: a click on them is a click on it.
  layer.addEventListener('click', (e) => {
    const t = tokenOf(e);
    if (t?.classList.contains('fixed')) onProvince(Number(t.dataset.from));
  });
  addEventListener('pointermove', (e) => {
    if (!drag || !picked || !board) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG) return;
      drag.ghost = el('g', { class: 'ghost' });
      drag.ghost.append(figure(picked.kind));
      map.root.append(drag.ghost);
      map.root.classList.add('dragging');
    }
    const p = map.fromClient(e.clientX, e.clientY);
    const left = picked.kind !== 'coin' && p.x < map.anchor(picked.from).x;
    drag.ghost.setAttribute('transform', `translate(${p.x} ${p.y + HEIGHT / 2}) scale(${left ? -1.15 : 1.15} 1.15)`);
    const to = destination(e.clientX, e.clientY, picked.from);
    if (to !== over) {
      over = to;
      tellPick();
    }
  });
  function endDrag(): boolean {
    const moved = !!drag?.ghost;
    drag?.ghost?.remove();
    map.root.classList.remove('dragging');
    drag = null;
    return moved;
  }
  addEventListener('pointerup', (e) => {
    if (!drag || !picked) return;
    const { from, kind } = picked;
    const { again } = drag;
    if (!endDrag()) {
      if (again) pick(null); // a second click puts the soldier down
      return;
    }
    const to = destination(e.clientX, e.clientY, from);
    if (to === null) putBack(from, under(e.clientX, e.clientY));
    else ask(from, to, kind);
  });
  addEventListener('pointercancel', () => {
    if (!drag) return;
    endDrag();
    pick(null);
  });
  layer.addEventListener('keydown', (e) => {
    const t = tokenOf(e);
    if (!t || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    closeBox();
    if (t.classList.contains('fixed')) return onProvince(Number(t.dataset.from));
    use(t, picked?.from === Number(t.dataset.from) && picked.kind === t.dataset.kind);
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !board) return;
    endDrag();
    closeBox();
    openCard(null);
    if (picked) pick(null);
  });

  return {
    march(moves, s, intel, at, done) {
      const piece = (id: number, people: string) => layer.querySelector<SVGGElement>(`.foe[data-from="${id}"][data-people="${people}"]`);
      const spot = (g: SVGGElement | null, id: number) => {
        if (g) return [...place(g), Number(g.dataset.size)] as const;
        const a = map.anchor(id);
        return [a.x, a.y - 5, SMALLEST] as const;
      };
      const starts = moves.map((m) => spot(piece(m.from, m.people), m.from));
      const were = moves.map((m) => !!piece(m.to, m.people));
      const turn = ++motion;
      shown = { s, intel };
      draw();
      const charge = () => (at === undefined ? done() : fight(at, CLASH, done));
      if (calm()) return done();
      if (!moves.length) return charge();
      const walkers = moves.map((m, i) => {
        const target = piece(m.to, m.people);
        // Who was not there before appears only on arrival.
        if (target && !were[i]) target.style.visibility = 'hidden';
        const a = starts[i];
        const b = spot(target, m.to);
        const g = el('g', { class: 'on-march' });
        const body = figure(m.people as keyof typeof PEDINE);
        g.append(body);
        map.root.append(g);
        return { g, body, a, b, target };
      });
      const start = performance.now();
      const step = (t: number) => {
        if (turn !== motion) return;
        const k = Math.min(1, (t - start) / MARCH);
        const e = k * k * (3 - 2 * k);
        for (const { g, body, a, b } of walkers) {
          const size = (a[2] + (b[2] - a[2]) * e) * 1.1;
          const hop = k < 1 ? Math.abs(Math.sin(k * Math.PI * 7)) * 1.1 : 0;
          g.setAttribute('transform', `translate(${a[0] + (b[0] - a[0]) * e} ${a[1] + (b[1] - a[1]) * e - hop}) scale(${size})`);
          body.setAttribute('transform', b[0] > a[0] ? 'scale(-1 1)' : ''); // enemies are drawn facing left
        }
        if (k < 1) return void requestAnimationFrame(step);
        for (const { g, target } of walkers) {
          g.remove();
          if (target) target.style.visibility = '';
        }
        charge();
      };
      requestAnimationFrame(step);
    },
    clash(at) {
      motion++;
      if (at !== null) {
        if (!calm()) fight(at, Infinity, () => {});
      } else draw();
    },
    world(s, i) {
      shown = { s, intel: i };
    },
    show(b) {
      board = b;
      endDrag();
      closeBox();
      if (picked) pick(null);
      draw();
      openCard(b ? opened : null);
    },
    click(id) {
      closeBox();
      if (!picked) {
        openCard(opened === id ? null : id);
        return false;
      }
      const { from, kind } = picked;
      if (board?.targets(from).includes(id)) ask(from, id, kind);
      else putBack(from, id);
      return true;
    },
  };
}
