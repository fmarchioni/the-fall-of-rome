// docs/test-cases.md §D
import { describe, expect, it } from 'vitest';
import { foesPresent, needsTargetChoice, resolveCombat } from '../src/core/combat';
import { queueRng } from '../src/core/random';
import { EMPTY, P, T, stateWith, tribes } from './helpers';

/** Resolves combat with a fixed random queue and checks the queue was fully consumed. */
function fight(overrides: Parameters<typeof stateWith>[0], province: number, rolls: number[], target?: Parameters<typeof resolveCombat>[2]) {
  const s = stateWith(overrides);
  const rng = queueRng(rolls);
  const report = resolveCombat(s, province, target, rng);
  expect(rng.remaining()).toBe(0);
  return { p: s.provinces[province], report };
}

describe('Combat', () => {
  it('TC-D1 attacking 300 Vandali with 11 units is suicide', () => {
    const { p, report } = fight(
      { [P.GERMANIA]: { ...EMPTY, mob: 6, cav: 2, aux: 3, tribes: tribes({ VANDALI: 300 }) } },
      P.GERMANIA,
      [0.37, 0.5, 0.5],
    );
    expect(report.romanAttack?.strength).toBe(65);
    expect(report.romanAttack?.damage).toBeCloseTo(24.05);
    expect(p).toMatchObject({ mob: 0, stat: 0, cav: 0, aux: 0 });
    expect(report.counterAttacks[0].waves[0].romanLosses).toEqual({ mob: 6, stat: 0, cav: 2, aux: 3 });
    expect(report.tribalLosses).toBe(4);
    expect(p.tribes[T.VANDALI]).toBe(271);
  });

  it('TC-D2 attrition: a few Scoti still kill one legion (RULE R-29)', () => {
    const { p } = fight(
      { [P.BRITANNIA]: { ...EMPTY, mob: 3, tribes: tribes({ SCOTI: 10 }) } },
      P.BRITANNIA,
      [0.4, 0.3, 0.5],
    );
    expect(p.mob).toBe(2);
    expect(p.tribes[T.SCOTI]).toBe(4);
  });

  it('TC-D3 Persian onslaught: one surviving army destroys all mobile legions (RULE R-28)', () => {
    const { p, report } = fight({ [P.ORIENTIS]: { ...EMPTY, mob: 5, persii: 1 } }, P.ORIENTIS, [0.05]);
    expect(report.romanAttack?.destroyed).toBe(0);
    expect(p.mob).toBe(0);
    expect(p.persii).toBe(1);
    const persian = report.counterAttacks.find((c) => c.by === 'persii')!;
    expect(persian.waves).toHaveLength(6); // 5 waves on the mobiles + the final blow on an empty garrison
  });

  it('TC-D4 Persian onslaught ends with a final blow on the static legions', () => {
    const { p, report } = fight(
      { [P.ORIENTIS]: { ...EMPTY, mob: 2, stat: 3, persii: 4 } },
      P.ORIENTIS,
      [0, 0.9, 0.9, 0.9],
    );
    expect(p).toMatchObject({ mob: 0, stat: 2, persii: 4 });
    expect(report.counterAttacks[0].waves).toHaveLength(3);
  });

  it('TC-D5 Armenians strike once; leftover force destroys Persian armies', () => {
    const { p, report } = fight(
      { [P.ORIENTIS]: { ...EMPTY, stat: 1, armenii: 10, persii: 3 } },
      P.ORIENTIS,
      [0.9],
    );
    expect(report.romanAttack).toBeUndefined(); // statics do not attack
    expect(p).toMatchObject({ stat: 0, armenii: 10, persii: 0 });
    expect(report.counterAttacks[0].waves[0].armiesHit).toBe(3);
    expect(report.tribalLosses).toBeCloseTo(1);
  });

  it('TC-D6 FIX B-01d: wiping out the garrison does not crash', () => {
    const { p, report } = fight({ [P.ORIENTIS]: { ...EMPTY, mob: 1, persii: 10 } }, P.ORIENTIS, [0, 0.9]);
    expect(p.mob).toBe(0);
    expect(report.counterAttacks[0].waves).toHaveLength(1);
    expect(report.tribalLosses).toBeCloseTo(7);
  });

  it('TC-D7 FIX B-04: tribes never become negative', () => {
    const { p } = fight(
      { [P.HIBERNIA]: { ...EMPTY, tribes: tribes({ SCOTI: 3 }), persii: 10 } },
      P.HIBERNIA,
      [0.9, 0.5, 0.5],
    );
    expect(p.tribes[T.SCOTI]).toBe(0);
  });

  it('TC-D8 FIX: no fractional tribes left after combat', () => {
    const { p } = fight({ [P.HIBERNIA]: { ...EMPTY, mob: 1, tribes: tribes({ SCOTI: 2 }) } }, P.HIBERNIA, [0.3]);
    expect(p.tribes[T.SCOTI]).toBe(0);
    expect(p.mob).toBe(1);
  });

  it('TC-D9 RULE R-29 edge case: a lone cavalry unit is lost to a weak blow', () => {
    const { p } = fight({ [P.PONTUS]: { ...EMPTY, cav: 1, armenii: 1 } }, P.PONTUS, [0.1]);
    expect(p.cav).toBe(0);
    expect(p.armenii).toBe(1);
  });

  it('TC-D10 no foes: nothing happens and no random draw', () => {
    const { report } = fight({}, P.ITALIA, []);
    expect(report.romanAttack).toBeUndefined();
    expect(report.counterAttacks).toEqual([]);
  });

  it('tribes alone in a province suffer attrition every turn (L3740–L3790)', () => {
    // force 0.5 * INT(50/2) = 12.5, nobody to hit -> TL = INT(12.5 / (0.5*7+8)) = 1
    const { p } = fight({ [P.HIBERNIA]: {} }, P.HIBERNIA, [0.5, 0.5]);
    expect(p.tribes[T.SCOTI]).toBe(49);
  });

  it('target choice is required with 2+ foes and must be present', () => {
    const s = stateWith({ [P.ORIENTIS]: { ...EMPTY, mob: 5, armenii: 1, persii: 1 } });
    expect(needsTargetChoice(s.provinces[P.ORIENTIS])).toBe(true);
    expect(foesPresent(s.provinces[P.ORIENTIS])).toHaveLength(2);
    expect(() => resolveCombat(s, P.ORIENTIS, { kind: 'tribe', tribe: 0 }, queueRng([0.5]))).toThrow('FOE NOT IN PROVINCE');
  });

  it('attacking armies removes INT(damage/2) of them', () => {
    const { p } = fight(
      { [P.ORIENTIS]: { ...EMPTY, mob: 5, armenii: 1, persii: 15 } },
      P.ORIENTIS,
      [0.5, 0.5, 0.5, 0.5],
      { kind: 'empire', empire: 'persii' },
    );
    // 25 * 0.5 = 12.5 -> 6 Persian armies destroyed; 9 left.
    // Armenians (1 army): force 1, no draw -> 1 mobile lost. Persians: waves of 0.5 * 9 = 4.5 -> 2 losses each.
    // mob 4 -> wave 1: mob 2 -> wave 2: mob 0, residual 0.5 < 2, so a final wave follows:
    // no Romans left, its 4.5 points destroy the Armenian army (2) and 2.5 go to tribal losses.
    expect(p.persii).toBe(9);
    expect(p.mob).toBe(0);
    expect(p.armenii).toBe(0);
  });
});
