// Script of an animated ("modern") battle, derived only from the engine's
// BattleReport: who is on the field, which phases are played and how many
// figures fall in each. No DOM here, so it can be tested. The animation draws
// this plan; it never decides an outcome of its own.

import type { BattleReport, ForcesSnapshot } from '../../core/events';
import { TRIBES, type Empire, type FoeId } from '../../data/foes';
import { UNIT_LABEL, empireName, foeLabel, tribeName } from '../text';

export type FigureKind = 'mob' | 'stat' | 'cav' | 'aux' | 'tribe' | 'empire';
export type Side = 'roman' | 'foe';

export interface Group {
  key: string;
  side: Side;
  kind: FigureKind;
  label: string;
  tribe?: number;
  empire?: Empire;
  /** Real numbers at each stage: stage 0 = before, stage k+1 = after phase k. */
  counts: number[];
  /** Figures drawn at each stage (`density` figures per unit). */
  figures: number[];
}

export type PhaseKind = 'intro' | 'romanAttack' | 'counter' | 'settle';

export interface Phase {
  kind: PhaseKind;
  /** Keys of the groups that charge in this phase. */
  attackers: string[];
  /** Roman attack only: the group chosen as target (the only one hit by it). */
  target?: string;
  /** Short title shown during the phase. */
  title: string;
  /** Indexes of the classic text steps revealed when the phase ends. */
  captions: number[];
}

export interface BattlePlan {
  groups: Group[];
  phases: Phase[];
  /** Figures per unit, the same for both armies: 3 or 2 for small battles, 1, or 1/N for big ones. */
  density: number;
}

export const MAX_FIGURES_PER_SIDE = 48;
const ROMAN_KEYS = ['mob', 'stat', 'cav', 'aux'] as const;

type Counts = Record<string, number>;

const tribeKey = (t: number) => `t${t}`;
const foeKey = (f: FoeId) => (f.kind === 'tribe' ? tribeKey(f.tribe) : f.empire);

/** Figures for `n` units: at least one while any unit is left. */
export function figureCount(n: number, density: number): number {
  return n <= 0 ? 0 : Math.max(1, Math.round(n * density));
}

/** Up to 3 figures per unit while the larger army fits in MAX_FIGURES_PER_SIDE, else 1 figure per N units. */
export function densityFor(units: number): number {
  for (const d of [3, 2, 1]) if (units * d <= MAX_FIGURES_PER_SIDE) return d;
  return 1 / Math.ceil(units / MAX_FIGURES_PER_SIDE);
}

export function planBattle(r: BattleReport): BattlePlan {
  const groups: Omit<Group, 'counts' | 'figures'>[] = [];
  for (const k of ROMAN_KEYS) {
    if (r.before[k] > 0) groups.push({ key: k, side: 'roman', kind: k, label: UNIT_LABEL[k] });
  }
  TRIBES.forEach((_, t) => {
    if (r.before.tribes[t] > 0) groups.push({ key: tribeKey(t), side: 'foe', kind: 'tribe', label: tribeName(t), tribe: t });
  });
  for (const e of ['armenii', 'persii'] as const) {
    if (r.before[e] > 0) groups.push({ key: e, side: 'foe', kind: 'empire', label: empireName(e), empire: e });
  }

  const read = (f: ForcesSnapshot): Counts => {
    const c: Counts = {};
    for (const g of groups) c[g.key] = g.tribe !== undefined ? f.tribes[g.tribe] : f[g.key as (typeof ROMAN_KEYS)[number] | Empire];
    return c;
  };

  const stages: Counts[] = [read(r.before)];
  const phases: Phase[] = [];
  // Numbers never grow during a battle; clamping keeps the figures consistent.
  const push = (phase: Phase, next: Counts) => {
    const cur = stages[stages.length - 1];
    const clamped: Counts = {};
    for (const g of groups) clamped[g.key] = Math.max(0, Math.min(cur[g.key], next[g.key] ?? cur[g.key]));
    phases.push(phase);
    stages.push(clamped);
  };
  const current = () => ({ ...stages[stages.length - 1] });

  // Classic steps: [attack or "no attack", one per wave..., result table, outcome].
  const a = r.romanAttack;
  push({ kind: 'intro', attackers: [], title: '', captions: a ? [] : [0] }, current());
  if (a) {
    const next = current();
    const key = foeKey(a.target);
    if (key in next) next[key] -= a.destroyed;
    const cur = current();
    const attackers = (['mob', 'cav', 'aux'] as const).filter((k) => (cur[k] ?? 0) > 0);
    push({ kind: 'romanAttack', attackers, target: key, title: `Attacco romano: ${foeLabel(a.target)}`, captions: [0] }, next);
  }
  let step = 1;
  for (const c of r.counterAttacks) {
    const attackers = c.by === 'tribes' ? groups.filter((g) => g.kind === 'tribe').map((g) => g.key) : [c.by];
    c.waves.forEach((w, i) => {
      const next = current();
      for (const k of ROMAN_KEYS) if (k in next) next[k] -= w.romanLosses[k];
      if (w.armiesHit > 0 && c.by !== 'tribes') {
        const other = c.by === 'armenii' ? 'persii' : 'armenii';
        if (other in next) next[other] -= w.armiesHit;
      }
      const title =
        c.waves.length > 1 ? `Assalto persiano ${i + 1}/${c.waves.length}` : c.by === 'tribes' ? 'Contrattacco delle tribù' : `Contrattacco: ${empireName(c.by)}`;
      push({ kind: 'counter', attackers, title, captions: [step++] }, next);
    });
  }
  // Whatever the waves did not account for (attrition, truncation) settles here.
  push({ kind: 'settle', attackers: [], title: '', captions: [step, step + 1] }, read(r.after));

  const total = (side: Side) => groups.filter((g) => g.side === side).reduce((s, g) => s + stages[0][g.key], 0);
  // One scale for both armies, so their sizes compare at a glance.
  const density = densityFor(Math.max(total('roman'), total('foe')));
  return {
    groups: groups.map((g) => {
      const counts = stages.map((s) => s[g.key]);
      return { ...g, counts, figures: counts.map((n) => figureCount(n, density)) };
    }),
    phases,
    density,
  };
}
