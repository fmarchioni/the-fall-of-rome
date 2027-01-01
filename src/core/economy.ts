// Income & expenditure phase (FALROME L1400–L1690, L2100–L2230).

import { TRIBES, TRIBE_COUNT } from '../data/foes';
import { HISTORY } from '../data/history';
import { PROVINCES, isNeighbour } from '../data/provinces';
import { conquestAt } from './conquest';
import type { GameEvent } from './events';
import { duesOf, federateAuxilia } from './pacts';
import type { Rng } from './random';
import { isRoman, totalTribes, type GameState, type ProvinceState } from './state';

export const COST = {
  legion: 5,
  legionUpkeep: 3,
  /** RULE R-30: a static legion recruited directly (the original only converted mobile ones). */
  staticLegion: 4,
  convert: 2,
  staticUpkeep: 1,
  cavalry: 4,
  auxilia: 3,
  armyUpkeep: 2,
  armyRecruit: 3,
} as const;

/** RULE R-35: what a city gate broken in battle takes from the next income. */
export const REPAIRS = { gate: 1 };

export interface IncomeDecisions {
  convert: number;
  recruitLegion: boolean;
  /** RULE R-30: one new static legion, besides the mobile one. */
  recruitStatic?: boolean;
  cavalry: number;
  auxilia: number;
  transfers: { to: number; amount: number }[];
}

export const NO_INCOME_DECISIONS: IncomeDecisions = {
  convert: 0,
  recruitLegion: false,
  cavalry: 0,
  auxilia: 0,
  transfers: [],
};

/** Everything the player sees while deciding, step by step (useful for UI previews). */
export interface IncomeEvaluation {
  /** Money available at the start: income share + savings (L1455–L1465). */
  money: number;
  convertMax: number;
  /** After conversion and automatic upkeep (L1510–L1535). */
  afterUpkeep: { money: number; mob: number; stat: number; disbandedMob: number; disbandedStat: number };
  legionOffered: boolean;
  afterLegion: { money: number; mob: number; stat: number };
  staticOffered: boolean;
  cavalryOffered: boolean;
  cavalryMax: number;
  auxiliaOffered: boolean;
  auxiliaMax: number;
  transferOffered: boolean;
  /** Final savings R(L,0). */
  savings: number;
}

export type Evaluated<T> = { ok: true; value: T } | { ok: false; error: string };

/** RULE R-33: in historical games the poorest conquests yield less than they cost to hold. */
export const baseIncome = (provinceId: number, history = false): number => (history ? conquestAt(provinceId)?.land?.income : undefined) ?? PROVINCES[provinceId].income;

/** Roman share of the income (L1450–L1465) less the repairs of the gate (R-35), before adding savings. */
export function romanIncome(p: ProvinceState, provinceId: number, history = false): number {
  const tt = totalTribes(p);
  const legions = p.mob + p.stat;
  const share = Math.floor(
    ((baseIncome(provinceId, history) - tt / 5) * legions) / (legions + p.armenii + p.persii),
  );
  return Math.max(0, share - (p.repairs ?? 0));
}

/**
 * Validates the decisions for a Roman province in the original prompt order and
 * returns the intermediate figures. Pure: does not touch the state.
 */
export function evaluateIncome(
  s: GameState,
  provinceId: number,
  d: IncomeDecisions,
): Evaluated<IncomeEvaluation> {
  const p = s.provinces[provinceId];
  if (!isRoman(p)) return { ok: false, error: 'Province is not Roman.' };
  if (!isWhole(d.convert) || !isWhole(d.cavalry) || !isWhole(d.auxilia)) {
    return { ok: false, error: 'Quantities must be whole numbers ≥ 0.' };
  }

  let ix = romanIncome(p, provinceId, s.history) + p.savings - duesOf(s, provinceId);
  const money = ix;
  let mob = p.mob;
  let stat = p.stat;

  // Conversion (L1480–L1510): checked against 2 per legion, charges 1 (+1 upkeep below).
  const convertMax = Math.min(mob, Math.floor(ix / COST.convert));
  if (d.convert > 0) {
    if (d.convert * COST.convert > ix) return { ok: false, error: 'THERE IS NOT ENOUGH MONEY FOR THAT.' };
    if (d.convert > mob) return { ok: false, error: 'NOT ENOUGH MOBILE LEGIONS AVAILABLE.' };
  }
  mob -= d.convert;
  stat += d.convert;
  ix -= d.convert;

  // Automatic upkeep, statics first (L1520–L1535).
  let disbandedStat = 0;
  ix -= stat * COST.staticUpkeep;
  if (ix < 0) {
    disbandedStat = -ix;
    stat += ix;
    ix = 0;
  }
  let disbandedMob = 0;
  if (mob * COST.legionUpkeep > ix) {
    const kept = Math.floor(ix / COST.legionUpkeep);
    disbandedMob = mob - kept;
    mob = kept;
  }
  ix -= mob * COST.legionUpkeep;
  const afterUpkeep = { money: ix, mob, stat, disbandedMob, disbandedStat };

  // One new mobile legion (L1550–L1564).
  const legionOffered = ix >= COST.legion;
  if (d.recruitLegion) {
    if (!legionOffered) return { ok: false, error: 'THERE IS NOT ENOUGH MONEY FOR THAT.' };
    ix -= COST.legion;
    mob += 1;
  }

  // RULE R-30: one new static legion a turn, that takes no mobile one away.
  const staticOffered = ix >= COST.staticLegion;
  if (d.recruitStatic) {
    if (!staticOffered) return { ok: false, error: 'THERE IS NOT ENOUGH MONEY FOR THAT.' };
    ix -= COST.staticLegion;
    stat += 1;
  }
  const afterLegion = { money: ix, mob, stat };

  // Cavalry (L1570): offered with money >= 4 and more than 2 mobile legions; 1 per 3.
  const cavalryOffered = ix >= COST.cavalry && mob > 2;
  const cavalryMax = cavalryOffered ? Math.min(Math.floor(mob / 3), Math.floor(ix / COST.cavalry)) : 0;
  if (d.cavalry > 0) {
    if (!cavalryOffered || d.cavalry * COST.cavalry > ix) {
      return { ok: false, error: 'THERE IS NOT ENOUGH MONEY FOR THAT.' };
    }
    if (d.cavalry > mob / 3) return { ok: false, error: 'ONLY 1 CAVALRY TO 3 MOBILE LEGIONS.' };
    ix -= d.cavalry * COST.cavalry;
  }

  // Auxilia (L1580): offered with money >= 3 and more than 1 mobile legion; 1 per 2.
  const auxiliaOffered = ix >= COST.auxilia && mob > 1;
  const auxiliaMax = auxiliaOffered ? Math.min(Math.floor(mob / 2), Math.floor(ix / COST.auxilia)) : 0;
  if (d.auxilia > 0) {
    if (!auxiliaOffered || d.auxilia * COST.auxilia > ix) {
      return { ok: false, error: 'THERE IS NOT ENOUGH MONEY FOR THAT.' };
    }
    if (d.auxilia > mob / 2) return { ok: false, error: 'ONLY 1 AUXILIES TO 2 MOBILE LEGIONS.' };
    ix -= d.auxilia * COST.auxilia;
  }

  // Money transfers to adjacent Roman provinces (L1590–L1650).
  const transferOffered =
    ix >= 1 && PROVINCES[provinceId].neighbours.some((n) => isRoman(s.provinces[n]));
  for (const t of d.transfers) {
    if (!transferOffered) return { ok: false, error: 'No money can be moved from this province.' };
    if (!isWhole(t.amount) || t.amount < 1) return { ok: false, error: 'Transfer amounts must be ≥ 1.' };
    if (t.amount > ix) return { ok: false, error: 'THERE IS NOT ENOUGH MONEY FOR THAT.' };
    if (!isNeighbour(provinceId, t.to)) return { ok: false, error: 'DESTINATION TOO FAR' };
    if (!isRoman(s.provinces[t.to])) return { ok: false, error: 'THAT PROVINCE IS NOT ROMAN!' };
    ix -= t.amount;
  }

  return {
    ok: true,
    value: {
      money,
      convertMax,
      afterUpkeep,
      legionOffered,
      afterLegion,
      staticOffered,
      cavalryOffered,
      cavalryMax,
      auxiliaOffered,
      auxiliaMax,
      transferOffered,
      savings: ix,
    },
  };
}

/** Start of a province's income step for every province (L1420). */
export function disbandTemporaryUnits(p: ProvinceState): void {
  p.cav = 0;
  p.aux = 0;
}

/** Commits validated decisions for a Roman province. Mutates `s`. */
export function applyRomanIncome(
  s: GameState,
  provinceId: number,
  d: IncomeDecisions,
  ev: IncomeEvaluation,
  events: GameEvent[],
): void {
  const p = s.provinces[provinceId];
  events.push({ type: 'income', province: provinceId, amount: ev.money - p.savings + duesOf(s, provinceId), savings: ev.savings });
  if (d.convert > 0) events.push({ type: 'convert', province: provinceId, count: d.convert });
  if (ev.afterUpkeep.disbandedStat > 0) {
    events.push({ type: 'disband', province: provinceId, unit: 'stat', count: ev.afterUpkeep.disbandedStat });
  }
  if (ev.afterUpkeep.disbandedMob > 0) {
    events.push({ type: 'disband', province: provinceId, unit: 'mob', count: ev.afterUpkeep.disbandedMob });
  }
  if (d.recruitLegion) events.push({ type: 'recruit', province: provinceId, unit: 'mob', count: 1 });
  if (d.recruitStatic) events.push({ type: 'recruit', province: provinceId, unit: 'stat', count: 1 });
  if (d.cavalry > 0) events.push({ type: 'recruit', province: provinceId, unit: 'cav', count: d.cavalry });
  if (d.auxilia > 0) events.push({ type: 'recruit', province: provinceId, unit: 'aux', count: d.auxilia });
  for (const t of d.transfers) {
    s.transfers[t.to] += t.amount;
    events.push({ type: 'transfer', from: provinceId, to: t.to, amount: t.amount });
  }
  p.mob = ev.afterLegion.mob;
  p.stat = ev.afterLegion.stat;
  p.cav = d.cavalry;
  p.aux = d.auxilia + federateAuxilia(s, provinceId);
  p.savings = ev.savings;
  delete p.repairs;
  if (!isRoman(p)) events.push({ type: 'provinceLost', province: provinceId });
}

/**
 * Enemy army economy for one province (L2100–L2190), Armenians then Persians.
 * `tt` is the tribe total read before growth.
 * FIX B-02: always the province's own tribes (the original reused a stale value
 * for non-Roman provinces). FIX B-03: an empire without armies here keeps its
 * money untouched. FIX B-08: the income share is floored at 0 like the Roman one.
 */
export function runArmyEconomy(s: GameState, provinceId: number, tt: number, events: GameEvent[]): void {
  const p = s.provinces[provinceId];
  const income = PROVINCES[provinceId].income;
  for (const empire of ['armenii', 'persii'] as const) {
    const moneyKey = empire === 'armenii' ? 'armeniiMoney' : 'persiiMoney';
    const existing = p[empire];
    if (existing < 1) continue; // FIX B-03
    const denominator = p.mob + p.stat + p.armenii + p.persii;
    const share = Math.max(0, Math.floor(((income - tt / 5) * existing) / denominator)); // FIX B-02, B-08
    let ix = share + p[moneyKey];
    let count = 0;
    while (ix >= 2 && count !== existing) {
      count++;
      ix -= 2;
    }
    while (ix >= 3) {
      count++;
      ix -= 3;
    }
    p[empire] = count;
    p[moneyKey] = ix;
    if (count !== existing) events.push({ type: 'armyEconomy', province: provinceId, empire, before: existing, after: count });
  }
}

/** Historical games: once Attila is dead the Huns shrink instead of growing. */
export function waning(s: GameState): { tribe: number; kept: number } | undefined {
  const kept = s.history ? HISTORY.hunsKept[s.year] : undefined;
  return kept === undefined ? undefined : { tribe: TRIBES.indexOf('HUNNI'), kept };
}

/** Tribal growth x(0.95–1.15) for every people present (L2200–L2220). */
export function growTribes(p: ProvinceState, rng: Rng, wane?: { tribe: number; kept: number }): void {
  for (let i = 0; i < TRIBE_COUNT; i++) {
    if (p.tribes[i] < 1) continue;
    if (wane?.tribe === i) {
      p.tribes[i] = Math.floor(p.tribes[i] * wane.kept);
      continue;
    }
    p.tribes[i] = Math.floor((p.tribes[i] * (rng.next() * 20 + 95)) / 100);
  }
}

/** Full income step for a non-Roman province: savings lost, enemy economy, growth. */
export function runNonRomanIncome(s: GameState, provinceId: number, rng: Rng, events: GameEvent[]): void {
  const p = s.provinces[provinceId];
  disbandTemporaryUnits(p);
  p.savings = 0; // L1430
  delete p.repairs;
  runArmyEconomy(s, provinceId, totalTribes(p), events);
  growTribes(p, rng, waning(s));
}

function isWhole(n: number): boolean {
  return Number.isInteger(n) && n >= 0;
}
