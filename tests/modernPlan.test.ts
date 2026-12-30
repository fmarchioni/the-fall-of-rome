// The animated battle plan must show exactly the engine's result (src/ui/battle/modernPlan.ts).
import { describe, expect, it } from 'vitest';
import { foesPresent } from '../src/core/combat';
import { newGame, pendingDecision, submitCombatTarget } from '../src/core/engine';
import type { BattleReport } from '../src/core/events';
import { classicSteps } from '../src/ui/battle/classicBattle';
import { MAX_FIGURES_PER_SIDE, densityFor, figureCount, planBattle } from '../src/ui/battle/modernPlan';
import { quickStep } from '../src/ui/quickMode';

/** All battles of a few quick-mode games, picking a different target each time. */
function battles(): BattleReport[] {
  const out: BattleReport[] = [];
  for (const seed of [3, 11, 42]) {
    let s = newGame(seed).state;
    let n = 0;
    while (pendingDecision(s)) {
      const foes = foesPresent(s.provinces[s.province]);
      const r = quickStep(s) ?? submitCombatTarget(s, foes[n % foes.length]);
      if (!r.ok) throw new Error(r.error);
      for (const e of r.events) if (e.type === 'battle') out.push(e.report);
      s = r.state;
      n++;
    }
  }
  return out;
}

const ALL = battles();

describe('modern battle plan', () => {
  it('has battles of every kind to check', () => {
    expect(ALL.length).toBeGreaterThan(100);
    expect(ALL.some((b) => b.counterAttacks.some((c) => c.waves.length > 1))).toBe(true);
  });

  it('ends with exactly the numbers the engine computed', () => {
    for (const r of ALL) {
      const plan = planBattle(r);
      for (const g of plan.groups) {
        const last = g.counts[g.counts.length - 1];
        const expected = g.tribe !== undefined ? r.after.tribes[g.tribe] : r.after[g.key as 'mob'];
        expect(last).toBeCloseTo(expected, 9);
        expect(g.counts[0]).toBe(g.tribe !== undefined ? r.before.tribes[g.tribe] : r.before[g.key as 'mob']);
      }
    }
  });

  it('never revives figures and keeps one while any unit survives', () => {
    for (const r of ALL) {
      const plan = planBattle(r);
      for (const g of plan.groups) {
        g.figures.forEach((f, i) => {
          if (i > 0) expect(f).toBeLessThanOrEqual(g.figures[i - 1]);
          expect(f > 0).toBe(g.counts[i] > 0);
        });
      }
      for (const side of ['roman', 'foe'] as const) {
        const figs = plan.groups.filter((g) => g.side === side).reduce((s, g) => s + g.figures[0], 0);
        // Rounding can add at most one figure per group over the cap.
        expect(figs).toBeLessThanOrEqual(MAX_FIGURES_PER_SIDE + plan.groups.length);
      }
    }
  });

  it('plays one phase per engine step and reveals every classic line once', () => {
    for (const r of ALL) {
      const plan = planBattle(r);
      const waves = r.counterAttacks.reduce((s, c) => s + c.waves.length, 0);
      expect(plan.phases.length).toBe(2 + (r.romanAttack ? 1 : 0) + waves);
      const captions = plan.phases.flatMap((p) => p.captions).sort((a, b) => a - b);
      expect(captions).toEqual(classicSteps(r).map((_, i) => i));
    }
  });

  it('Roman losses fall in the wave that caused them', () => {
    for (const r of ALL) {
      const plan = planBattle(r);
      const mob = plan.groups.find((g) => g.key === 'mob');
      if (!mob) continue;
      const first = plan.phases.findIndex((p) => p.kind === 'counter');
      const wave = r.counterAttacks.flatMap((c) => c.waves)[0];
      if (first < 0 || !wave) continue;
      expect(mob.counts[first] - mob.counts[first + 1]).toBe(Math.min(wave.romanLosses.mob, mob.counts[first]));
    }
  });

  it('counts figures with a floor of one', () => {
    expect(figureCount(0, 3)).toBe(0);
    expect(figureCount(0.1, 1 / 3)).toBe(1);
    expect(figureCount(5, 3)).toBe(15);
    expect(figureCount(90, 1 / 2)).toBe(45);
  });

  it('uses the larger army to pick one scale for both', () => {
    for (const r of ALL) {
      const plan = planBattle(r);
      const units = (side: 'roman' | 'foe') => plan.groups.filter((g) => g.side === side).reduce((s, g) => s + g.counts[0], 0);
      expect(plan.density).toBe(densityFor(Math.max(units('roman'), units('foe'))));
    }
  });

  it('shows small armies with 2 or 3 figures per unit, big ones with 1 figure per N', () => {
    expect(densityFor(9)).toBe(3); // 27 figures
    expect(densityFor(16)).toBe(3); // 48
    expect(densityFor(20)).toBe(2); // 40
    expect(densityFor(40)).toBe(1);
    expect(densityFor(100)).toBe(1 / 3); // 34 figures
  });
});
