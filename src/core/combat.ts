// Combat phase for one province (FALROME L3500–L3820, L3900–L3980, L4100–L4150).
// Authority on battle outcomes in the classic and modern modes: both views render
// the BattleReport produced here. In commander mode the player fights the battle
// (src/battaglia) and commandedReport applies the outcome instead.

import { TRIBE_COUNT, type Empire, type FoeId } from '../data/foes';
import type { BattleReport, BattleResult, CounterAttack, CounterAttackWave, ForcesSnapshot, UnitCounts } from './events';
import type { Rng } from './random';
import { attackStrength, romanUnits, totalTribes, type GameState, type ProvinceState } from './state';

/** Foes present in a province, in the original listing order (L3340–L3395). */
export function foesPresent(p: ProvinceState): FoeId[] {
  const foes: FoeId[] = [];
  for (let t = 0; t < TRIBE_COUNT; t++) if (p.tribes[t] > 0) foes.push({ kind: 'tribe', tribe: t });
  if (p.armenii > 0) foes.push({ kind: 'empire', empire: 'armenii' });
  if (p.persii > 0) foes.push({ kind: 'empire', empire: 'persii' });
  return foes;
}

export function sameFoe(a: FoeId, b: FoeId): boolean {
  return a.kind === 'tribe' ? b.kind === 'tribe' && a.tribe === b.tribe : b.kind === 'empire' && a.empire === b.empire;
}

/** True when the player must pick the target (Romans can attack and 2+ foes are present). */
export function needsTargetChoice(p: ProvinceState): boolean {
  return attackStrength(p) >= 1 && foesPresent(p).length >= 2;
}

/**
 * Commander mode: applies the forces left after a battle fought by the player.
 * Mutates the province. Nobody can come out of a battle with more than went in.
 * `field` are the forces that fought: peoples at peace are not among them and stay as they are.
 */
export function commandedReport(s: GameState, provinceId: number, field: ForcesSnapshot, after: ForcesSnapshot, result: BattleResult): BattleReport {
  const p = s.provinces[provinceId];
  const before = forcesSnapshot(p);
  const valid = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
  const units = ['mob', 'stat', 'cav', 'aux', 'armenii', 'persii'] as const;
  if (units.some((k) => !valid(after[k], field[k])) || after.tribes.length !== TRIBE_COUNT || after.tribes.some((n, t) => !valid(n, field.tribes[t]))) {
    throw new Error('Invalid battle outcome.');
  }
  for (const k of units) p[k] -= field[k] - after[k];
  p.tribes = p.tribes.map((n, t) => n - field.tribes[t] + after.tribes[t]);
  return { province: provinceId, year: s.year, before, after: forcesSnapshot(p), counterAttacks: [], tribalLosses: 0, commanded: result };
}

const LOSS_ORDER = ['mob', 'stat', 'cav', 'aux'] as const;

/**
 * Roman losses from one enemy blow (L3900): each loss costs 2 points, order
 * mobile -> static -> cavalry -> auxilia.
 * RULE R-29: the first loss is always inflicted, even with force < 2, on the
 * first non-empty category (the original skipped it in one edge case).
 * `overflowed` is true when the blow reached past the mobile legions: it ends a
 * Persian onslaught (RULE R-28).
 */
function inflictRomanLosses(p: ProvinceState, force: number): { residual: number; losses: UnitCounts; overflowed: boolean } {
  const losses: UnitCounts = { mob: 0, stat: 0, cav: 0, aux: 0 };
  let ra = force;
  let first = true;
  let overflowed = false;
  while (first || ra >= 2) {
    const cat = LOSS_ORDER.find((k) => p[k] > 0);
    if (cat !== 'mob') overflowed = true;
    if (cat === undefined) break;
    p[cat] -= 1;
    losses[cat] += 1;
    ra -= 2;
    first = false;
  }
  return { residual: Math.max(0, ra), losses, overflowed };
}

/** Leftover force destroys armies of an empire, 2 points each (L4100–L4150). */
function hitArmies(p: ProvinceState, empire: Empire, force: number): { residual: number; destroyed: number } {
  let ra = force;
  let destroyed = 0;
  while (ra >= 2 && p[empire] >= 1) {
    p[empire] -= 1;
    destroyed += 1;
    ra -= 2;
  }
  return { residual: Math.max(0, ra), destroyed };
}

/** Forces in a province as shown on the battle screen. */
export function forcesSnapshot(p: ProvinceState): ForcesSnapshot {
  return {
    mob: p.mob,
    stat: p.stat,
    cav: p.cav,
    aux: p.aux,
    tribes: [...p.tribes],
    armenii: p.armenii,
    persii: p.persii,
  };
}

function otherEmpire(e: Empire): Empire {
  return e === 'armenii' ? 'persii' : 'armenii';
}

/**
 * Resolves combat in one province. Mutates `s.provinces[provinceId]`.
 * `target` is required only when the player has a choice (see needsTargetChoice);
 * it is ignored when a single foe is present.
 */
export function resolveCombat(
  s: GameState,
  provinceId: number,
  target: FoeId | undefined,
  rng: Rng,
): BattleReport {
  const p = s.provinces[provinceId];
  const report: BattleReport = {
    province: provinceId,
    year: s.year,
    before: forcesSnapshot(p),
    after: forcesSnapshot(p),
    counterAttacks: [],
    tribalLosses: 0,
  };

  // 1. Roman attack (L3500–L3675).
  const strength = attackStrength(p);
  if (strength >= 1) {
    const foes = foesPresent(p);
    if (foes.length === 0) return report; // "NONE": nothing else can happen here (L3550)
    const chosen = foes.length === 1 ? foes[0] : foes.find((f) => target && sameFoe(f, target));
    if (!chosen) throw new Error('FOE NOT IN PROVINCE');
    const damage = rng.next() * strength;
    let destroyed: number;
    if (chosen.kind === 'tribe') {
      const before = p.tribes[chosen.tribe];
      p.tribes[chosen.tribe] = before > damage ? before - damage : 0;
      destroyed = before - p.tribes[chosen.tribe];
    } else {
      const before = p[chosen.empire];
      const kills = Math.floor(damage / 2);
      p[chosen.empire] = before > kills ? before - kills : 0;
      destroyed = before - p[chosen.empire];
    }
    const wipedOut = chosen.kind === 'tribe' ? p.tribes[chosen.tribe] === 0 : p[chosen.empire] === 0;
    report.romanAttack = { target: chosen, strength, damage, destroyed, wipedOut };
  }

  // 2. Army counter-attacks, Armenians then Persians (L3680–L3720).
  let tl = 0;
  for (const empire of ['armenii', 'persii'] as const) {
    if (p[empire] < 1) continue;
    const attack: CounterAttack = { by: empire, waves: [] };
    // RULE R-28 (Persian onslaught): Persian waves repeat while each wave started
    // with mobile legions and was absorbed by them; the wave that finds none left
    // is the final blow. FIX B-01b/c/d: leftovers always hit the other empire,
    // the Persians always get their turn, and no crash when the garrison is gone.
    for (;;) {
      const force = p[empire] > 1 ? rng.next() * p[empire] : p[empire];
      const wave: CounterAttackWave = { force, romanLosses: { mob: 0, stat: 0, cav: 0, aux: 0 }, armiesHit: 0 };
      let residual = force;
      let repeat = false;
      if (romanUnits(p) > 0) {
        const r = inflictRomanLosses(p, force);
        residual = r.residual;
        wave.romanLosses = r.losses;
        repeat = empire === 'persii' && !r.overflowed;
      }
      const hit = hitArmies(p, otherEmpire(empire), residual);
      wave.armiesHit = hit.destroyed;
      if (hit.residual > 0) tl += hit.residual;
      attack.waves.push(wave);
      if (!repeat || p[empire] < 1) break;
    }
    report.counterAttacks.push(attack);
  }

  // 3. Tribal counter-attack and attrition (L3730–L3790).
  const tt = totalTribes(p);
  if (tt >= 1) {
    const force = rng.next() * Math.floor(tt / 2);
    const wave: CounterAttackWave = { force, romanLosses: { mob: 0, stat: 0, cav: 0, aux: 0 }, armiesHit: 0 };
    let residual = force;
    if (romanUnits(p) > 0) {
      const r = inflictRomanLosses(p, force);
      residual = r.residual;
      wave.romanLosses = r.losses;
    }
    const a = hitArmies(p, 'armenii', residual);
    const b = hitArmies(p, 'persii', a.residual);
    wave.armiesHit = a.destroyed + b.destroyed;
    tl += Math.floor(b.residual / (rng.next() * 7 + 8));
    report.counterAttacks.push({ by: 'tribes', waves: [wave] });
    const ratio = (tt - tl) / tt;
    for (let i = 0; i < TRIBE_COUNT; i++) {
      p.tribes[i] = Math.max(0, Math.floor(ratio * p.tribes[i])); // FIX B-04: never negative
    }
  }
  // FIX §5.6: no fractional tribes survive a combat step (e.g. 0.5 left by the attack).
  for (let i = 0; i < TRIBE_COUNT; i++) p.tribes[i] = Math.floor(p.tribes[i]);

  report.tribalLosses = tl;
  report.after = forcesSnapshot(p);
  return report;
}
