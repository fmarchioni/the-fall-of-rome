// "Modern" battle presentation: the two armies on a side-view field, drawn on a
// canvas. It plays the plan built from the engine's BattleReport (modernPlan.ts);
// skipping or changing speed only changes what is drawn, never the result.
// Each attack is a volley (pila, arrows, spears) followed by a charge and melee;
// part of the casualties fall to the volley, the rest in the melee.
// The classic text lines appear below the field as each phase ends.

import type { BattleReport } from '../../core/events';
import { loadPrefs, savePrefs } from '../prefs';
import { fmt, foeLabel, provinceName } from '../text';
import { classicSteps } from './classicBattle';
import { landscapeFor, type Landscape, type Tree } from './landscapes';
import { planBattle, type BattlePlan, type FigureKind, type Group, type Phase, type Side } from './modernPlan';
import { drawSprite, preloadSprites, spriteSetFor } from './sprites';

// Start loading the drawn sprites as soon as the battle code is loaded.
preloadSprites();

const W = 720;
const H = 300;
const HORIZON = 122;
const ROWS = 6;
const ROW_Y = (row: number) => 168 + row * 22;
/** Figure size; back rows are drawn a little smaller for depth. */
const FIG_SCALE = 1.45;
const sizeOf = (row: number) => FIG_SCALE * (0.86 + 0.03 * row);
const FRONT: Record<Side, number> = { roman: 262, foe: 458 };
const DIR: Record<Side, 1 | -1> = { roman: 1, foe: -1 }; // facing
const COL_W: Record<FigureKind, number> = { mob: 19, stat: 19, aux: 19, tribe: 19, cav: 36, empire: 36 };
const CONTACT_GAP = 22;
/** Drawn sprites: standing height (front row) and column width. */
const SPRITE_HEIGHT = 58;
const SPRITE_COL_W = 27;
const SPRITE_RIDER_COL_W = 44;
/** Walking: pixels covered per pose change, and the poses of one full step. */
const STEP_LENGTH = 7;
const WALK_CYCLE = ['walk1', 'idle', 'walk2', 'idle'];

const DURATION: Record<Phase['kind'], number> = { intro: 1, romanAttack: 5.2, counter: 5.2, settle: 1.6 };
// Timing inside an attack phase, as fractions of the phase.
const THROW_FROM = 0.04;
const THROW_TO = 0.2;
const FLIGHT = 0.13;
const ADVANCE_FROM = 0.36;
const ADVANCE_TO = 0.55;
const FIGHT_TO = 0.82;
/** Share of each phase's casualties that fall to the volley (when there are throwers). */
const VOLLEY_SHARE = 0.4;
const MAX_SHOTS = 70;

const INK = '#141414';
const GOLD = '#e0a91c';
const CREST = '#c8281e';
const SHIELD = '#b52a22';
// Dark tribe shield colours, readable on every landscape (the greens are darker than the grass).
const TRIBE_COLOURS = ['#1e5a24', '#2f4f8f', '#7a4a24', '#1f6a6a', '#6a3f8a', '#4a4a4a', '#a5521f', '#4a4a14', '#23336a', '#7a2a3a'];
const EMPIRE_COLOURS = { armenii: '#d0701e', persii: '#7a3fa0' } as const;
const ROMAN_TEXT = '#ffd84a';
const FONT = '"C64 Pro Mono", "C64 Fallback", monospace';

type ShotKind = 'pilum' | 'arrow' | 'spear';

interface Shot {
  kind: ShotKind;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  launch: number;
  land: number;
  hit: boolean;
}

interface Figure {
  group: Group;
  side: Side;
  kind: FigureKind;
  colour: string;
  x: number;
  y: number;
  row: number;
  /** Absolute time (s) when it falls; Infinity if it survives. */
  dieAt: number;
  /** Charges: [phase start, phase duration, distance]. */
  charges: [number, number, number][];
  /** Times it throws or shoots. */
  throws: number[];
  /** Windows in which it fights where it stands, or raises its shield. */
  defends: [number, number][];
  guards: [number, number][];
  seed: number;
}

interface Scene {
  figures: Figure[];
  shots: Shot[];
  palisadeX?: number;
  front: Record<Side, number>;
  /** Where the lines meet in each phase (for the sparks). */
  sparks: (number | undefined)[];
}

interface Timeline {
  starts: number[];
  end: number;
}

function timeline(plan: BattlePlan): Timeline {
  const starts: number[] = [];
  let t = 0;
  for (const p of plan.phases) {
    starts.push(t);
    t += DURATION[p.kind];
  }
  return { starts, end: t };
}

/** Small deterministic generator for decorative choices (not the game's RNG). */
function jitter(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 2 ** 32;
  };
}

function groupColour(g: Group): string {
  if (g.kind === 'tribe') return TRIBE_COLOURS[(g.tribe ?? 0) % TRIBE_COLOURS.length];
  if (g.kind === 'empire') return EMPIRE_COLOURS[g.empire ?? 'persii'];
  return SHIELD;
}

const within = (t: number, w: [number, number][]) => w.some(([a, b]) => t >= a && t < b);

// ---- Building the scene from the plan ---------------------------------------------

function place(plan: BattlePlan, rnd: () => number): Scene {
  const figures: Figure[] = [];
  let palisadeX: number | undefined;
  // Romans front to back: mobiles, auxilia (archers), cavalry, statics behind a palisade.
  const order: FigureKind[] = ['mob', 'aux', 'cav', 'stat', 'tribe', 'empire'];
  for (const side of ['roman', 'foe'] as const) {
    let cursor = 0;
    const target = plan.phases.find((p) => p.target)?.target;
    const rank = (g: Group) => (g.key === target ? -1 : order.indexOf(g.kind));
    const groups = plan.groups.filter((g) => g.side === side).sort((a, b) => rank(a) - rank(b));
    // Drawn sprites need wider columns; squeeze everything if the army would not fit.
    const colW = (g: Group) =>
      spriteSetFor(g.kind) ? (g.kind === 'cav' || g.kind === 'empire' ? SPRITE_RIDER_COL_W : SPRITE_COL_W) : COL_W[g.kind];
    const needed = groups.reduce((s, g) => s + (g.figures[0] ? Math.ceil(g.figures[0] / ROWS) * colW(g) + 10 + (g.kind === 'stat' ? 20 : 0) : 0), 0);
    const room = side === 'roman' ? FRONT.roman - 14 : W - FRONT.foe - 14;
    const squeeze = Math.min(1, room / Math.max(1, needed));
    for (const g of groups) {
      const n = g.figures[0];
      if (n === 0) continue;
      const w = colW(g) * squeeze;
      if (g.kind === 'stat') {
        cursor += 6 * squeeze;
        palisadeX = FRONT.roman - cursor - 4;
        cursor += 14 * squeeze;
      }
      for (let i = 0; i < n; i++) {
        const col = Math.floor(i / ROWS);
        const row = i % ROWS;
        const x = FRONT[side] - DIR[side] * (cursor + (col + 0.5) * w + (row % 2) * 4 + rnd() * 3);
        figures.push({
          group: g, side, kind: g.kind, colour: groupColour(g), x, y: ROW_Y(row), row,
          dieAt: Infinity, charges: [], throws: [], defends: [], guards: [], seed: (rnd() * 1e9) | 0,
        });
      }
      cursor += Math.ceil(n / ROWS) * w + 10 * squeeze;
    }
  }
  const front = { ...FRONT };
  for (const side of ['roman', 'foe'] as const) {
    const xs = figures.filter((f) => f.side === side).map((f) => f.x);
    if (xs.length) front[side] = side === 'roman' ? Math.max(...xs) : Math.min(...xs);
  }
  return { figures, shots: [], palisadeX, front, sparks: [] };
}

function shotKind(f: Figure): ShotKind | null {
  if (f.kind === 'mob') return 'pilum';
  // Archers, eastern horse archers and Roman cavalry (mounted archers) shoot.
  if (f.kind === 'aux' || f.kind === 'empire' || f.kind === 'cav') return 'arrow';
  if (f.kind === 'tribe') return f.seed % 2 === 0 ? 'spear' : null;
  return null;
}

// Where missiles leave and hit: drawn sprites are taller than the figures drawn in code.
const handOf = (f: Figure) =>
  spriteSetFor(f.kind)
    ? { x: f.x + DIR[f.side] * 14 * (sizeOf(f.row) / FIG_SCALE), y: f.y - SPRITE_HEIGHT * 0.6 * (sizeOf(f.row) / FIG_SCALE) }
    : { x: f.x + DIR[f.side] * 6 * sizeOf(f.row), y: f.y - 27 * sizeOf(f.row) };
const chestOf = (f: Figure) =>
  spriteSetFor(f.kind)
    ? { x: f.x, y: f.y - SPRITE_HEIGHT * 0.45 * (sizeOf(f.row) / FIG_SCALE) }
    : { x: f.x, y: f.y - 16 * sizeOf(f.row) };

function buildScene(plan: BattlePlan, tl: Timeline, seed: number): Scene {
  const rnd = jitter(seed);
  const scene = place(plan, rnd);
  const { figures, shots, front } = scene;
  const alive = (f: Figure, t: number) => f.dieAt > t;

  plan.phases.forEach((p, k) => {
    const start = tl.starts[k];
    const dur = DURATION[p.kind];
    const at = (u: number) => start + dur * u;
    const attacking = p.attackers.length > 0;
    const side: Side = p.kind === 'romanAttack' ? 'roman' : 'foe';
    const other: Side = side === 'roman' ? 'foe' : 'roman';

    // Volley: every thrower launches once (archers twice).
    const volley: { f: Figure; kind: ShotKind; launch: number }[] = [];
    if (attacking) {
      for (const f of figures) {
        if (!p.attackers.includes(f.group.key) || !alive(f, start)) continue;
        const kind = shotKind(f);
        if (!kind) continue;
        const n = kind === 'arrow' ? 2 : 1;
        for (let i = 0; i < n; i++) volley.push({ f, kind, launch: at(THROW_FROM + (THROW_TO - THROW_FROM) * rnd()) });
      }
      while (volley.length > MAX_SHOTS) volley.splice((rnd() * volley.length) | 0, 1);
      volley.sort((a, b) => a.launch - b.launch);
    }
    let nextShot = 0;

    // Casualties of this phase, group by group.
    for (const g of plan.groups) {
      const deaths = g.figures[k] - g.figures[k + 1];
      if (deaths <= 0) continue;
      const candidates = figures
        .filter((f) => f.group === g && f.dieAt === Infinity)
        .sort((a, b) => DIR[a.side] * (b.x - a.x) + (rnd() - 0.5) * 8);
      if (!attacking) {
        candidates.slice(0, deaths).forEach((f, i) => (f.dieAt = at(0.1 + (0.5 * (i + rnd())) / deaths)));
        continue;
      }
      const defending = g.side === other;
      const byVolley = defending ? Math.min(Math.round(deaths * VOLLEY_SHARE), volley.length - nextShot) : 0;
      // The front ranks fall in the melee; the volley hits anywhere behind them.
      const melee = candidates.slice(0, deaths - byVolley);
      const rest = candidates.slice(deaths - byVolley);
      melee.forEach((f, i) => (f.dieAt = at(ADVANCE_TO + 0.03 + ((FIGHT_TO - ADVANCE_TO - 0.06) * (i + rnd())) / melee.length)));
      for (let i = 0; i < byVolley; i++) {
        const victim = rest.splice((rnd() * rest.length) | 0, 1)[0];
        const s = volley[nextShot++];
        const from = handOf(s.f);
        const to = chestOf(victim);
        const land = s.launch + dur * FLIGHT;
        shots.push({ kind: s.kind, x0: from.x, y0: from.y, x1: to.x, y1: to.y, launch: s.launch, land, hit: true });
        s.f.throws.push(s.launch);
        victim.dieAt = land;
      }
    }

    if (!attacking) return;
    // The other shots miss and stick in the ground among the defenders.
    const defenders = figures.filter((f) => f.side === other && (!p.target || f.group.key === p.target));
    const lineX = defenders.length ? (other === 'roman' ? Math.max(...defenders.map((f) => f.x)) : Math.min(...defenders.map((f) => f.x))) : front[other];
    const depth = defenders.length ? Math.max(...defenders.map((f) => Math.abs(f.x - lineX))) : 60;
    scene.sparks[k] = lineX + DIR[other] * 6;
    for (const s of volley.slice(nextShot)) {
      const from = handOf(s.f);
      const x1 = lineX + DIR[side] * (-10 + rnd() * (depth + 30));
      const y1 = ROW_Y(0) - 6 + rnd() * (ROW_Y(ROWS - 1) - ROW_Y(0) + 10);
      shots.push({ kind: s.kind, x0: from.x, y0: from.y, x1, y1, launch: s.launch, land: s.launch + dur * FLIGHT, hit: false });
      s.f.throws.push(s.launch);
    }
    // Defenders raise their shields under the volley.
    if (volley.length) {
      const w: [number, number] = [volley[0].launch, volley[volley.length - 1].launch + dur * FLIGHT];
      for (const f of defenders) f.guards.push(w);
    }

    // Charge: archers stay back; the others run until the lines meet.
    const chargers = figures.filter((f) => p.attackers.includes(f.group.key) && f.kind !== 'aux' && alive(f, at(ADVANCE_FROM)));
    if (chargers.length) {
      const lead = side === 'roman' ? Math.max(...chargers.map((f) => f.x)) : Math.min(...chargers.map((f) => f.x));
      const target = lineX - DIR[side] * CONTACT_GAP;
      for (const f of chargers) f.charges.push([start, dur, target - lead + (rnd() - 0.5) * 14]);
      for (const f of defenders) {
        if (Math.abs(f.x - lineX) < 60) f.defends.push([at(ADVANCE_TO), at(FIGHT_TO)]);
      }
    }
  });
  return scene;
}

const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const frac = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

/** Horizontal offset of a figure at time t, and whether it is walking or fighting. */
function motion(f: Figure, t: number): { dx: number; walking: boolean; fighting: boolean } {
  for (const [start, dur, dist] of f.charges) {
    const u = (t - start) / dur;
    if (u < ADVANCE_FROM || u > 1) continue;
    // Horsemen reach the line sooner.
    const arrive = f.kind === 'cav' || f.kind === 'empire' ? ADVANCE_TO - 0.05 : ADVANCE_TO;
    if (u < arrive) return { dx: dist * ease((u - ADVANCE_FROM) / (arrive - ADVANCE_FROM)), walking: true, fighting: false };
    if (u < FIGHT_TO) return { dx: dist, walking: false, fighting: true };
    return { dx: dist * (1 - ease((u - FIGHT_TO) / (1 - FIGHT_TO))), walking: u < 0.98, fighting: false };
  }
  return { dx: 0, walking: false, fighting: false };
}

// ---- Drawing --------------------------------------------------------------------

function line(c: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}

function disc(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

interface Pose {
  walk: number;
  /** Weapon arm angle (radians, 0 = forward, negative = up). */
  arm: number;
  /** Still holding the missile (before the throw). */
  loaded: boolean;
  guard: boolean;
  drawing: boolean;
}

/** Legs, body, head: a thick black stick figure. Origin at the feet, facing +x. */
function body(c: CanvasRenderingContext2D, walk: number): void {
  const step = Math.sin(walk) * 5;
  c.strokeStyle = INK;
  c.fillStyle = INK;
  c.lineCap = 'round';
  c.lineWidth = 2.6;
  line(c, 0, -12, step, 0);
  line(c, 0, -12, -step, 0);
  c.lineWidth = 3.2;
  line(c, 0, -12, 0, -22);
  disc(c, 0, -26, 4.2);
}

function romanHelmet(c: CanvasRenderingContext2D): void {
  // Dark outlines keep the gold and red visible on sand as on grass.
  c.strokeStyle = INK;
  c.lineWidth = 0.9;
  c.fillStyle = CREST;
  c.beginPath();
  c.ellipse(-0.5, -31.5, 5.8, 3.2, 0, Math.PI, Math.PI * 2);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = GOLD;
  c.beginPath();
  c.arc(0, -26.5, 4.9, Math.PI, Math.PI * 2);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillRect(-4.9, -27, 2.2, 4.6); // neck guard
  c.strokeRect(-4.9, -27, 2.2, 4.6);
  c.fillRect(2.2, -26.5, 1.6, 4); // cheek guard
}

function weaponArm(c: CanvasRenderingContext2D, a: number): { x: number; y: number } {
  const hx = Math.cos(a) * 8;
  const hy = -20 + Math.sin(a) * 8;
  c.strokeStyle = INK;
  c.lineWidth = 2.4;
  line(c, 0, -20, hx, hy);
  return { x: hx, y: hy };
}

function scutum(c: CanvasRenderingContext2D, guard: boolean): void {
  const y = guard ? -34 : -24;
  c.strokeStyle = INK;
  c.lineWidth = 2.4;
  line(c, 0, -20, 4, y + 9); // shield arm
  c.fillStyle = SHIELD;
  c.strokeStyle = GOLD;
  c.lineWidth = 1.2;
  c.beginPath();
  c.roundRect(3, y, 7, 18, 2);
  c.fill();
  c.stroke();
  c.fillStyle = GOLD;
  disc(c, 6.5, y + 9, 1.6);
}

function roundShield(c: CanvasRenderingContext2D, colour: string, guard: boolean): void {
  const y = guard ? -27 : -17;
  c.strokeStyle = INK;
  c.lineWidth = 2.4;
  line(c, 0, -20, 4, y);
  c.fillStyle = colour;
  disc(c, 6, y, 7);
  c.strokeStyle = INK;
  c.lineWidth = 1.3;
  c.beginPath();
  c.arc(6, y, 7, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#cfcfcf';
  disc(c, 6, y, 1.6);
}

function legionary(c: CanvasRenderingContext2D, pose: Pose, statics: boolean): void {
  body(c, pose.walk);
  const h = weaponArm(c, pose.arm);
  c.lineCap = 'round';
  if (pose.loaded) {
    // Pilum: wooden shaft with a long iron shank, held along the arm.
    const ux = Math.cos(pose.arm - 1.2);
    const uy = Math.sin(pose.arm - 1.2);
    c.strokeStyle = '#7a5428';
    c.lineWidth = 1.6;
    line(c, h.x - ux * 10, h.y - uy * 10, h.x + ux * 12, h.y + uy * 12);
    c.strokeStyle = '#9aa4ae';
    c.lineWidth = 1.1;
    line(c, h.x + ux * 12, h.y + uy * 12, h.x + ux * 20, h.y + uy * 20);
  } else {
    // Gladius.
    c.strokeStyle = '#d8dde3';
    c.lineWidth = 1.8;
    line(c, h.x, h.y, h.x + Math.cos(pose.arm) * 9, h.y + Math.sin(pose.arm) * 9);
  }
  romanHelmet(c);
  scutum(c, pose.guard);
  if (statics) {
    c.fillStyle = '#8a8f96'; // mail shirt marks the garrison troops
    c.fillRect(-1.6, -21, 3.2, 6);
  }
}

function archer(c: CanvasRenderingContext2D, pose: Pose): void {
  body(c, pose.walk);
  c.fillStyle = '#7a5428'; // leather cap
  c.beginPath();
  c.arc(0, -27, 4.5, Math.PI, Math.PI * 2);
  c.fill();
  // Bow arm forward, string drawn back to the face when shooting.
  const draw = pose.drawing ? 7 : 2;
  c.strokeStyle = INK;
  c.lineWidth = 2.4;
  line(c, 0, -21, 9, -24);
  line(c, 0, -21, 9 - draw, -23);
  c.strokeStyle = '#6a4220';
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(5, -24, 9, -1.15, 1.15);
  c.stroke();
  c.strokeStyle = '#e8e0c8';
  c.lineWidth = 0.6;
  const top = { x: 5 + Math.cos(-1.15) * 9, y: -24 + Math.sin(-1.15) * 9 };
  const bottom = { x: 5 + Math.cos(1.15) * 9, y: -24 + Math.sin(1.15) * 9 };
  c.beginPath();
  c.moveTo(top.x, top.y);
  c.lineTo(9 - draw, -23);
  c.lineTo(bottom.x, bottom.y);
  c.stroke();
  // Quiver.
  c.fillStyle = '#7a5428';
  c.fillRect(-5, -24, 3, 9);
}

function barbarian(c: CanvasRenderingContext2D, f: Figure, pose: Pose): void {
  body(c, pose.walk);
  // Long hair, and a horned helmet for some of them.
  c.strokeStyle = f.seed % 3 === 0 ? '#c8962c' : '#5a3418';
  c.lineWidth = 2;
  line(c, -2, -29, -6, -21);
  line(c, -1, -30, -4, -20);
  if (f.seed % 4 === 1) {
    c.fillStyle = '#9a9a9a';
    c.beginPath();
    c.arc(0, -27, 4.6, Math.PI, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#e8e0c8';
    c.lineWidth = 1.6;
    line(c, -3, -30, -6, -35);
    line(c, 3, -30, 6, -35);
  }
  const h = weaponArm(c, pose.arm);
  if (pose.loaded) {
    const ux = Math.cos(pose.arm - 1.2);
    const uy = Math.sin(pose.arm - 1.2);
    c.strokeStyle = '#7a5428';
    c.lineWidth = 1.5;
    line(c, h.x - ux * 12, h.y - uy * 12, h.x + ux * 14, h.y + uy * 14);
    c.fillStyle = '#9aa4ae';
    disc(c, h.x + ux * 15, h.y + uy * 15, 1.4);
  } else {
    // Axe.
    const ux = Math.cos(pose.arm);
    const uy = Math.sin(pose.arm);
    c.strokeStyle = '#7a5428';
    c.lineWidth = 1.6;
    line(c, h.x - ux * 2, h.y - uy * 2, h.x + ux * 10, h.y + uy * 10);
    c.fillStyle = '#c8c8c8';
    c.beginPath();
    c.moveTo(h.x + ux * 10, h.y + uy * 10);
    c.lineTo(h.x + ux * 7 + Math.cos(pose.arm + 1.6) * 5, h.y + uy * 7 + Math.sin(pose.arm + 1.6) * 5);
    c.lineTo(h.x + ux * 5, h.y + uy * 5);
    c.fill();
  }
  roundShield(c, f.colour, pose.guard);
}

function horse(c: CanvasRenderingContext2D, walk: number, coat: string, cloth?: string): void {
  const g = Math.sin(walk) * 4;
  c.strokeStyle = coat;
  c.fillStyle = coat;
  c.lineCap = 'round';
  c.lineWidth = 2.4;
  line(c, -8, -10, -8 + g, 0);
  line(c, -5, -10, -5 - g, 0);
  line(c, 7, -10, 7 - g, 0);
  line(c, 10, -10, 10 + g, 0);
  c.beginPath();
  c.ellipse(1, -13, 12, 5, 0, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 4;
  line(c, 10, -15, 14, -23);
  c.beginPath();
  c.ellipse(16, -23, 4.2, 2.2, 0.5, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 2;
  line(c, -11, -14, -15, -7); // tail
  if (cloth) {
    c.fillStyle = cloth;
    c.fillRect(-7, -17, 15, 8);
    c.strokeStyle = GOLD;
    c.lineWidth = 0.8;
    c.strokeRect(-7, -17, 15, 8);
  }
}

function rider(c: CanvasRenderingContext2D, f: Figure, pose: Pose): void {
  const roman = f.kind === 'cav';
  horse(c, pose.walk, roman ? '#6a4020' : '#3a2a1c', roman ? undefined : f.colour);
  c.save();
  c.translate(0, -14);
  c.strokeStyle = INK;
  c.fillStyle = INK;
  c.lineCap = 'round';
  c.lineWidth = 3;
  line(c, 0, -4, 0, -13);
  c.lineWidth = 2.4;
  line(c, 0, -5, 4, -1); // leg
  disc(c, 0, -17, 4);
  if (roman) {
    c.save();
    c.translate(0, 9);
    romanHelmet(c);
    c.restore();
    c.strokeStyle = CREST; // cape
    c.lineWidth = 3;
    line(c, -1, -12, -8, -5);
  } else {
    c.fillStyle = '#c8ccd2'; // pointed helmet
    c.beginPath();
    c.moveTo(-4.4, -18);
    c.lineTo(0, -26);
    c.lineTo(4.4, -18);
    c.fill();
  }
  if (!roman && pose.loaded) {
    // Horse archer.
    c.strokeStyle = INK;
    c.lineWidth = 2.2;
    line(c, 0, -12, 8, -14);
    c.strokeStyle = '#6a4220';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(5, -14, 7, -1.1, 1.1);
    c.stroke();
  } else {
    const a = -0.3 + pose.arm * 0.4;
    c.strokeStyle = INK;
    c.lineWidth = 2.2;
    line(c, 0, -12, 6, -9);
    c.strokeStyle = '#7a5428';
    c.lineWidth = 1.5;
    line(c, 6 - Math.cos(a) * 10, -9 - Math.sin(a) * 10, 6 + Math.cos(a) * 16, -9 + Math.sin(a) * 16);
    c.fillStyle = '#c8ccd2';
    disc(c, 6 + Math.cos(a) * 17, -9 + Math.sin(a) * 17, 1.5);
  }
  c.restore();
}

/** A figure drawn with its sprites: idle, walk1/walk2, attack and dead poses. */
function drawSpriteFigure(
  c: CanvasRenderingContext2D,
  f: Figure,
  t: number,
  set: string,
  s: { dx: number; walking: boolean; retreating: boolean; fighting: boolean; throwing: boolean; fall: number },
): void {
  const k = sizeOf(f.row) / FIG_SCALE; // depth: back rows a little smaller
  const x = f.x + s.dx;
  const dead = t >= f.dieAt;
  const lying = dead && t >= f.dieAt + 0.25;
  if (!lying) {
    c.fillStyle = 'rgb(0 0 0 / 0.2)';
    c.beginPath();
    c.ellipse(Math.round(x), f.y, 14 * k, 3.5 * k, 0, 0, Math.PI * 2);
    c.fill();
  }
  let pose = 'idle';
  let anchor: 'feet' | 'head' = 'feet';
  if (lying) pose = 'dead';
  else if (!dead && s.throwing) pose = 'throw';
  else if (!dead && s.fighting) pose = Math.floor(t * 4.5 + (f.seed % 7)) % 2 ? 'attack' : 'idle';
  else if (s.walking && !dead) {
    // Four-beat step tied to the distance covered, so the feet do not slide:
    // stride, legs together, other stride, legs together. Aligned on the head,
    // so the body glides while only the legs change (no jumping between poses).
    const beat = Math.floor((Math.abs(s.dx) + (f.seed % 11)) / (STEP_LENGTH * k)) % 4;
    pose = WALK_CYCLE[beat];
    anchor = 'head';
  }
  c.save();
  // Whole pixels: a scaled image moving by fractions of a pixel shimmers.
  c.translate(Math.round(x), Math.round(f.y));
  // Retreating figures turn round and walk back.
  c.scale(s.retreating && !dead ? -DIR[f.side] : DIR[f.side], 1);
  if (dead && !lying) {
    // Staggers back before lying down.
    c.globalAlpha = 1 - 0.3 * s.fall;
    // Horses topple less than men.
    c.rotate(-s.fall * (f.kind === 'cav' || f.kind === 'empire' ? 0.3 : 0.9));
  }
  drawSprite(c, set, pose, SPRITE_HEIGHT * k, { anchor, tint: f.kind === 'tribe' || f.kind === 'empire' ? f.colour : undefined });
  c.restore();
}

function drawFigure(c: CanvasRenderingContext2D, f: Figure, t: number): void {
  const m = motion(f, t);
  const dead = t >= f.dieAt;
  const fall = dead ? frac(t, f.dieAt, f.dieAt + 0.35) : 0;
  const fighting = !dead && (m.fighting || within(t, f.defends));
  // Throwing: arm cocked back, then forward at the launch.
  const throwAt = f.throws.find((x) => t >= x - 0.35 && t < x + 0.2);
  let arm = 0.9; // resting: weapon low
  if (fighting) arm = -1.1 + Math.sin(t * 12 + f.seed) * 1.1;
  else if (throwAt !== undefined) arm = t < throwAt ? -2.4 + 0.5 * frac(t, throwAt - 0.35, throwAt) : -2.4 + 2.2 * frac(t, throwAt, throwAt + 0.2);
  const ranged = f.kind === 'aux' || f.kind === 'empire';
  const lastThrow = f.throws.length ? Math.max(...f.throws) : -Infinity;
  const pose: Pose = {
    walk: m.walking && !dead ? t * 13 + f.seed : 0,
    arm,
    loaded: ranged ? t < lastThrow + 0.1 && !m.walking && !m.fighting : t < lastThrow || (f.throws.length === 0 && !fighting && f.kind !== 'tribe'),
    guard: !dead && !m.walking && !fighting && within(t, f.guards),
    drawing: throwAt !== undefined && t < throwAt,
  };
  const size = sizeOf(f.row);
  const set = spriteSetFor(f.kind);
  if (set) {
    const before = motion(f, Math.max(0, t - 0.03)).dx;
    const retreating = m.walking && (m.dx - before) * DIR[f.side] < 0;
    drawSpriteFigure(c, f, t, set, { dx: m.dx, walking: m.walking && !dead, retreating, fighting, throwing: throwAt !== undefined, fall });
    return;
  }
  c.save();
  c.translate(f.x + m.dx, f.y);
  c.scale(DIR[f.side] * size, size);
  if (fall > 0) {
    c.globalAlpha = 1 - 0.3 * fall;
    // Men fall on their back; horses sink onto their side.
    if (f.kind === 'cav' || f.kind === 'empire') {
      c.rotate(-fall * 0.35);
      c.scale(1, 1 - 0.55 * fall);
    } else c.rotate(-fall * Math.PI * 0.5);
  }
  if (f.kind === 'cav' || f.kind === 'empire') rider(c, f, pose);
  else if (f.kind === 'aux') archer(c, pose);
  else if (f.kind === 'tribe') barbarian(c, f, pose);
  else legionary(c, pose, f.kind === 'stat');
  c.restore();
}

function shotAt(s: Shot, u: number): { x: number; y: number; a: number } {
  const arc = 34 + Math.abs(s.x1 - s.x0) * 0.22;
  const x = s.x0 + (s.x1 - s.x0) * u;
  const y = s.y0 + (s.y1 - s.y0) * u - arc * 4 * u * (1 - u);
  const vx = s.x1 - s.x0;
  const vy = s.y1 - s.y0 - arc * 4 * (1 - 2 * u);
  return { x, y, a: Math.atan2(vy, vx) };
}

function drawMissile(c: CanvasRenderingContext2D, kind: ShotKind, x: number, y: number, a: number, shown = 1): void {
  const len = (kind === 'arrow' ? 14 : 24) * shown;
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.lineCap = 'round';
  c.strokeStyle = kind === 'arrow' ? '#3a2a18' : '#7a5428';
  c.lineWidth = kind === 'arrow' ? 1.4 : 2;
  line(c, -len, 0, 0, 0);
  c.strokeStyle = '#8a929c';
  c.lineWidth = 1.6;
  line(c, 0, 0, kind === 'pilum' ? -8 : -3, 0);
  if (kind === 'arrow' && shown === 1) {
    c.strokeStyle = '#f0ece0';
    line(c, -len, 0, -len - 3, -2.5);
    line(c, -len, 0, -len - 3, 2.5);
  }
  c.restore();
}

function drawShots(c: CanvasRenderingContext2D, shots: Shot[], t: number): void {
  for (const s of shots) {
    if (t < s.launch) continue;
    if (t < s.land) {
      const p = shotAt(s, (t - s.launch) / (s.land - s.launch));
      drawMissile(c, s.kind, p.x, p.y, p.a);
    } else if (!s.hit) {
      // Stuck in the ground, partly buried.
      const p = shotAt(s, 1);
      drawMissile(c, s.kind, p.x, p.y, p.a, 0.6);
    }
  }
}

function drawTree(c: CanvasRenderingContext2D, kind: Tree, x: number, y: number, k: number, colour: string): void {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.fillStyle = colour;
  c.strokeStyle = colour;
  c.lineCap = 'round';
  if (kind === 'cypress') {
    c.beginPath();
    c.ellipse(0, -10, 2.6, 10, 0, 0, Math.PI * 2);
    c.fill();
  } else if (kind === 'pine') {
    c.beginPath();
    c.moveTo(-5, 0);
    c.lineTo(0, -17);
    c.lineTo(5, 0);
    c.fill();
  } else if (kind === 'palm') {
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(2, -9, 1, -17);
    c.stroke();
    for (const a of [-2.6, -2, -1.2, -0.5]) {
      c.beginPath();
      c.moveTo(1, -17);
      c.quadraticCurveTo(1 + Math.cos(a) * 5, -17 + Math.sin(a) * 5 - 2, 1 + Math.cos(a) * 9, -17 + Math.sin(a) * 9 + 3);
      c.stroke();
    }
  } else {
    // Broadleaf tree, or a birch with its white trunk.
    c.lineWidth = 1.4;
    if (kind === 'birch') c.strokeStyle = '#e8e4d8';
    line(c, 0, 0, 0, -8);
    disc(c, 0, -11, kind === 'birch' ? 4 : 6);
  }
  c.restore();
}

/** Sky, hills, trees and ground for the province's region (drawn once per battle). */
function drawField(c: CanvasRenderingContext2D, land: Landscape, seed: number): void {
  const rnd = jitter(seed);
  const sky = c.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, land.sky[0]);
  sky.addColorStop(1, land.sky[1]);
  c.fillStyle = sky;
  c.fillRect(0, 0, W, HORIZON);
  c.fillStyle = land.sun;
  disc(c, 610, 100, 14);
  // Far range: snowy peaks in the highlands, rolling hills elsewhere.
  const shift = rnd() * 100;
  const foot = HORIZON - 6;
  c.fillStyle = land.far.colour;
  c.beginPath();
  c.moveTo(0, HORIZON + 2);
  const peaks: [number, number][] = [];
  if (land.far.snow) {
    for (let x = -40; x <= W + 60; x += 70 + rnd() * 50) {
      const top = foot - land.far.height * (0.55 + 0.45 * rnd());
      peaks.push([x, top]);
      c.lineTo(x - 40, foot);
      c.lineTo(x, top);
      c.lineTo(x + 40, foot);
    }
  } else {
    for (let x = 0; x <= W; x += 20) c.lineTo(x, foot - 2 - land.far.height * (0.6 + 0.4 * Math.sin((x + shift) / 100)) - 5 * Math.sin((x + shift) / 29));
  }
  c.lineTo(W, HORIZON + 2);
  c.fill();
  c.fillStyle = '#f4f6f8';
  for (const [x, top] of peaks) {
    // Snow cap: the top third of the peak, following its slopes.
    const h = (foot - top) / 3;
    const half = (40 * h) / (foot - top);
    c.beginPath();
    c.moveTo(x - half, top + h);
    c.lineTo(x, top);
    c.lineTo(x + half, top + h);
    c.fill();
  }
  // Near hills, with a few trees on their crest.
  const near = (x: number) => HORIZON + 2 - land.near.height * (0.6 + 0.4 * Math.sin((x + shift * 2) / 60)) - 3 * Math.sin((x + shift) / 17);
  c.fillStyle = land.near.colour;
  c.beginPath();
  c.moveTo(0, HORIZON + 4);
  for (let x = 0; x <= W; x += 10) c.lineTo(x, near(x));
  c.lineTo(W, HORIZON + 4);
  c.fill();
  for (let i = 0; i < land.trees.count; i++) {
    const x = 20 + rnd() * (W - 40);
    const k = 0.8 + rnd() * 0.5;
    drawTree(c, land.trees.kind, x, near(x) + 3, k, land.trees.colour);
    if (rnd() < 0.5) drawTree(c, land.trees.kind, x + 8 + rnd() * 6, near(x + 10) + 3, k * 0.8, land.trees.colour);
  }
  const ground = c.createLinearGradient(0, HORIZON, 0, H);
  ground.addColorStop(0, land.ground[0]);
  ground.addColorStop(1, land.ground[1]);
  c.fillStyle = ground;
  c.fillRect(0, HORIZON + 2, W, H - HORIZON - 2);
  // Tufts of grass, for texture.
  c.strokeStyle = land.near.colour;
  c.lineWidth = 1;
  for (let i = 0; i < 60; i++) {
    const x = rnd() * W;
    const y = HORIZON + 8 + rnd() * (H - HORIZON - 10);
    line(c, x, y, x - 2, y - 3);
    line(c, x, y, x + 2, y - 3);
  }
}

function drawPalisade(c: CanvasRenderingContext2D, x: number): void {
  c.strokeStyle = '#5a3818';
  c.lineCap = 'round';
  c.lineWidth = 3;
  for (let y = ROW_Y(0) - 26; y < ROW_Y(ROWS - 1) + 6; y += 8) line(c, x - 5, y + 9, x + 5, y - 9);
}

function densityNote(d: number): string {
  if (d > 1) return `1 unità = ${d} figure`;
  if (d < 1) return `1 figura = ${Math.round(1 / d)} unità`;
  return '';
}

function drawHud(c: CanvasRenderingContext2D, plan: BattlePlan, stage: number, phase: Phase | undefined, land: Landscape): void {
  const lines = Math.max(...(['roman', 'foe'] as const).map((s) => plan.groups.filter((g) => g.side === s).length), 1);
  c.fillStyle = 'rgb(20 18 30 / 0.72)';
  c.fillRect(0, 0, W, 30 + lines * 13);
  c.font = `10px ${FONT}`;
  c.textBaseline = 'top';
  const list = (side: Side, x: number, align: CanvasTextAlign) => {
    c.textAlign = align;
    c.fillStyle = side === 'roman' ? ROMAN_TEXT : '#ece4d0';
    c.fillText(side === 'roman' ? 'ROMA' : 'NEMICI', x, 8);
    plan.groups
      .filter((g) => g.side === side)
      .forEach((g, i) => {
        const n = g.counts[stage];
        const y = 24 + i * 13;
        const text = `${g.label} ${fmt(n)}`;
        const w = c.measureText(text).width;
        c.fillStyle = groupColour(g);
        c.fillRect(align === 'left' ? x : x - w - 12, y, 8, 8);
        if (phase?.target === g.key) {
          // The enemy chosen as target: a gold pointer while the Romans attack it.
          const px = x - w - 16;
          c.fillStyle = ROMAN_TEXT;
          c.beginPath();
          c.moveTo(px - 7, y);
          c.lineTo(px, y + 4);
          c.lineTo(px - 7, y + 8);
          c.fill();
        }
        c.fillStyle = n > 0 ? (side === 'roman' ? ROMAN_TEXT : '#ece4d0') : '#7a7488';
        c.fillText(text, align === 'left' ? x + 12 : x, y);
      });
  };
  list('roman', 10, 'left');
  list('foe', W - 10, 'right');
  const note = densityNote(plan.density);
  if (note) {
    c.textAlign = 'left';
    c.textBaseline = 'bottom';
    c.fillStyle = land.ink;
    c.fillText(note, 10, H - 6);
    c.textBaseline = 'top';
  }
  if (phase?.title) {
    c.textAlign = 'center';
    c.fillStyle = ROMAN_TEXT;
    c.font = `12px ${FONT}`;
    c.fillText(phase.title.toUpperCase(), W / 2, 9);
  }
}

function drawSparks(c: CanvasRenderingContext2D, x: number, t: number): void {
  c.strokeStyle = '#fff6c0';
  c.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    const r = jitter(((t * 30) | 0) * 31 + i);
    const sx = x + (r() - 0.5) * 44;
    const sy = ROW_Y(0) - 34 + r() * (ROW_Y(ROWS - 1) - ROW_Y(0) + 24);
    line(c, sx, sy, sx + (r() - 0.5) * 8, sy - r() * 7);
  }
}

function drawBanner(c: CanvasRenderingContext2D, text: string, colour: string, alpha: number): void {
  c.save();
  c.globalAlpha = alpha;
  c.font = `16px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const w = c.measureText(text).width + 40;
  const y = 104;
  c.fillStyle = 'rgb(20 18 30 / 0.85)';
  c.fillRect(W / 2 - w / 2, y - 17, w, 34);
  c.strokeStyle = colour;
  c.lineWidth = 1.5;
  c.strokeRect(W / 2 - w / 2, y - 17, w, 34);
  c.fillStyle = colour;
  c.fillText(text, W / 2, y + 1);
  c.restore();
}

function outcome(r: BattleReport): [string, string] {
  const before = r.before.mob + r.before.stat;
  const after = r.after.mob + r.after.stat;
  if (before > 0 && after === 0) return [`${provinceName(r.province)} perduta`.toUpperCase(), '#ff8a7a'];
  if (r.romanAttack?.wipedOut) return [`${foeLabel(r.romanAttack.target)} annientati`.toUpperCase(), '#8fcf7a'];
  return [`${provinceName(r.province)} resiste`.toUpperCase(), '#ffd84a'];
}

const SPEEDS = [1, 2, 4];

/**
 * Plays the animated battle above `list` (the classic lines go into `list`).
 * Same contract as playClassic: returns a function that jumps to the end.
 */
export function playModern(list: HTMLElement, r: BattleReport, onFinished: () => void): () => void {
  const plan = planBattle(r);
  const tl = timeline(plan);
  const { figures, shots, sparks, palisadeX } = buildScene(plan, tl, r.province * 7919 + r.year);
  const prefs = loadPrefs();

  const stage = document.createElement('div');
  stage.className = 'bs-stage';
  stage.innerHTML = `
    <canvas width="${W}" height="${H}" role="img" aria-label="Battaglia animata: ${provinceName(r.province)}"></canvas>
    <div class="bs-speed" role="group" aria-label="Velocità">${SPEEDS.map(
      (s) => `<button type="button" data-speed="${s}" aria-pressed="${s === prefs.battleSpeed}">${s}×</button>`,
    ).join('')}</div>`;
  list.before(stage);
  const canvas = stage.querySelector('canvas')!;
  const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const c = canvas.getContext('2d')!;

  const items = classicSteps(r).map((html) => {
    const li = document.createElement('li');
    li.className = 'bs-step';
    li.innerHTML = html;
    list.append(li);
    return li;
  });

  let speed = SPEEDS.includes(prefs.battleSpeed) ? prefs.battleSpeed : 1;
  stage.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) =>
    b.addEventListener('click', () => {
      speed = Number(b.dataset.speed);
      prefs.battleSpeed = speed;
      savePrefs(prefs);
      stage.querySelectorAll('[data-speed]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }),
  );

  const sorted = [...figures].sort((a, b) => a.y - b.y);
  // The landscape does not change: draw it once, then copy it every frame.
  const land = landscapeFor(r.province);
  const backdrop = document.createElement('canvas');
  backdrop.width = W * dpr;
  backdrop.height = H * dpr;
  const b = backdrop.getContext('2d')!;
  b.scale(dpr, dpr);
  drawField(b, land, r.province * 131 + 7);
  if (palisadeX !== undefined) drawPalisade(b, palisadeX);
  const [bannerText, bannerColour] = outcome(r);
  const draw = (t: number) => {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(backdrop, 0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    let k = 0;
    while (k + 1 < tl.starts.length && tl.starts[k + 1] <= t) k++;
    const phase = t < tl.end ? plan.phases[k] : undefined;
    // Counters change once the phase's blows have landed.
    const u = (t - tl.starts[k]) / DURATION[plan.phases[k].kind];
    const shown = t >= tl.end ? plan.phases.length : k + (u >= FIGHT_TO || plan.phases[k].attackers.length === 0 ? 1 : 0);
    // The fallen first, so the living stand over them.
    for (const f of sorted) if (t >= f.dieAt) drawFigure(c, f, t);
    for (const f of sorted) if (t < f.dieAt) drawFigure(c, f, t);
    drawShots(c, shots, t);
    if (phase?.attackers.length && u > ADVANCE_TO && u < FIGHT_TO) {
      const x = sparks[k];
      if (x !== undefined) drawSparks(c, x, t);
    }
    drawHud(c, plan, shown, phase, land);
    if (t >= tl.end - DURATION.settle * 0.4) drawBanner(c, bannerText, bannerColour, frac(t, tl.end - DURATION.settle * 0.4, tl.end - DURATION.settle * 0.1));
  };

  let revealed = 0;
  const reveal = (t: number) => {
    plan.phases.forEach((p, k) => {
      if (t < tl.starts[k] + DURATION[p.kind]) return;
      for (const i of p.captions) {
        if (items[i] && !items[i].classList.contains('shown')) {
          items[i].classList.add('shown');
          revealed++;
        }
      }
    });
  };

  let t = 0;
  let done = false;
  let last = performance.now();
  const finish = () => {
    if (done) return;
    done = true;
    t = tl.end;
    draw(t);
    items.forEach((li) => li.classList.add('shown'));
    onFinished();
  };
  const frame = (now: number) => {
    if (done || !canvas.isConnected) return;
    t = Math.min(tl.end, t + ((now - last) / 1000) * speed);
    last = now;
    draw(t);
    const before = revealed;
    reveal(t);
    if (revealed > before) items[revealed - 1]?.scrollIntoView({ block: 'nearest' });
    if (t >= tl.end) finish();
    else requestAnimationFrame(frame);
  };

  draw(0);
  stage.scrollIntoView({ block: 'nearest' });
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) finish();
  else
    requestAnimationFrame((now) => {
      last = now;
      requestAnimationFrame(frame);
    });
  return finish;
}
