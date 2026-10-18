// Serializable game state. Field names map to the original arrays:
//   R(c,0..4) -> savings, mob, stat, cav, aux
//   T(c,0..10) -> tribes
//   A(c,0..3) -> armeniiMoney, armenii, persiiMoney, persii

import { INITIAL_ARMIES, INITIAL_TRIBES, TRIBE_COUNT, type Empire } from '../data/foes';
import { INITIAL_ROMAN_PROVINCES, PROVINCE_COUNT, PROVINCES } from '../data/provinces';

export interface ProvinceState {
  savings: number;
  mob: number;
  stat: number;
  cav: number;
  aux: number;
  /** Tribes per people; may hold fractions during combat resolution only. */
  tribes: number[];
  armeniiMoney: number;
  armenii: number;
  persiiMoney: number;
  persii: number;
}

export type Phase = 'income' | 'movement' | 'combat' | 'over';

export interface Movers {
  mob: number;
  cav: number;
  aux: number;
}

export interface GameResult {
  score: number;
  outcome: Outcome;
  fullyRoman: number[];
  disputed: number[];
}

export type Outcome =
  | 'STRATEGIC DEFEAT'
  | 'PARTIAL DEFEAT'
  | 'HISTORIC RESULT'
  | 'PARTIAL SUCCESS'
  | 'STRATEGIC VICTORY';

export interface GameState {
  version: 1;
  year: number;
  phase: Phase;
  /** Province whose decision is pending in the current phase. */
  province: number;
  provinces: ProvinceState[];
  /** S(c,0) during income: money in transit, credited at the start of movement. */
  transfers: number[];
  /** S(c,0..2) during movement: forces in transit, credited at the start of combat. */
  moving: Movers[];
  rngState: number;
  result?: GameResult;
}

export const FIRST_YEAR = 395;
export const LAST_YEAR = 450;
export const YEAR_STEP = 5;

export function turnNumber(year: number): number {
  return (year - 390) / 5;
}

function emptyProvince(): ProvinceState {
  return {
    savings: 0,
    mob: 0,
    stat: 0,
    cav: 0,
    aux: 0,
    tribes: new Array(TRIBE_COUNT).fill(0),
    armeniiMoney: 0,
    armenii: 0,
    persiiMoney: 0,
    persii: 0,
  };
}

/**
 * Initial state (L86–L92). The engine positions the cursor on the first decision;
 * use `newGame` from engine.ts rather than this function directly.
 */
export function createInitialState(seed: number): GameState {
  const provinces = Array.from({ length: PROVINCE_COUNT }, emptyProvince);
  for (let c = 0; c < INITIAL_ROMAN_PROVINCES; c++) {
    provinces[c].mob = Math.floor(PROVINCES[c].income / 3); // L91
  }
  for (const t of INITIAL_TRIBES) provinces[t.province].tribes[t.tribe] = t.count;
  for (const a of INITIAL_ARMIES) provinces[a.province][a.empire] = a.count;
  return {
    version: 1,
    year: FIRST_YEAR,
    phase: 'income',
    province: 0,
    provinces,
    transfers: new Array(PROVINCE_COUNT).fill(0),
    moving: Array.from({ length: PROVINCE_COUNT }, () => ({ mob: 0, cav: 0, aux: 0 })),
    rngState: seed | 0,
  };
}

export function cloneState(s: GameState): GameState {
  return structuredClone(s);
}

// ---- Queries -------------------------------------------------------------

/** L2250: a province is Roman while it holds at least one legion (mobile or static). */
export function isRoman(p: ProvinceState): boolean {
  return p.mob + p.stat > 0;
}

export function romanUnits(p: ProvinceState): number {
  return p.mob + p.stat + p.cav + p.aux;
}

export function totalTribes(p: ProvinceState): number {
  return p.tribes.reduce((a, b) => a + b, 0);
}

export function armies(p: ProvinceState, e: Empire): number {
  return p[e];
}

/** L3500: (mobile + 2 x cavalry + auxilia) x 5. Static legions do not attack. */
export function attackStrength(p: ProvinceState): number {
  return (p.mob + p.cav * 2 + p.aux) * 5;
}

/** Hostile presence used by the final evaluation (L440): tribes + all armies. */
export function hostilePresence(p: ProvinceState): number {
  return totalTribes(p) + p.armenii + p.persii;
}
