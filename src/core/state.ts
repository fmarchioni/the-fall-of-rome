// Serializable game state. Field names map to the original arrays:
//   R(c,0..4) -> savings, mob, stat, cav, aux
//   T(c,0..10) -> tribes
//   A(c,0..3) -> armeniiMoney, armenii, persiiMoney, persii

import type { Assault } from '../data/history';
import type { Annals } from './annals';
import { INITIAL_ARMIES, INITIAL_TRIBES, TRIBE_COUNT, type Empire } from '../data/foes';
import type { Pact } from './pacts';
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
  /** Commander mode, RULE R-35: coins the next income loses to rebuild the city gate broken in battle. */
  repairs?: number;
}

export type Phase = 'income' | 'movement' | 'combat' | 'over';

export interface Movers {
  mob: number;
  cav: number;
  aux: number;
}

/** Estimated end of the empire (durata-impero.md). */
export interface Fall {
  year: number;
  /** Years after the last turn played. */
  remaining: number;
  /** Against the real 476. */
  delta: number;
  /** Provinces that moved the date, with the years gained (> 0) or lost (< 0). */
  factors: { province: number; years: number }[];
}

export interface GameResult {
  /** Absent in games finished before it existed. */
  fall?: Fall;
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
  /** Commander mode: the engine stops at every battle and takes its outcome from the field. */
  commander?: boolean;
  /** Historical calibration (data/history.ts): new commander games. Older saves go on without it. */
  history?: boolean;
  /** Commander mode: pacts with the peoples in the provinces (pacts.ts). */
  pacts?: Pact[];
  /** Commander mode: provinces the Romans have entered from outside and not yet taken: their peoples hold a fort there. */
  sieges?: number[];
  /** Commander mode: where the legions of each siege came from (by province), and those marching this turn: tells who leads. */
  siegeFrom?: Record<number, number[]>;
  marchFrom?: Record<number, number[]>;
  /** Commander mode: Roman provinces with no people at war inside when this turn's movement began: newcomers can be met in the open (intercept.ts). */
  open?: number[];
  /** Historical games: barbarian lands whose people withdrew before the legions (conquest.ts). */
  displaced?: number[];
  /** Historical games: barbarian lands held by Rome, first and last year of each time. */
  conquests?: { province: number; from: number; to: number }[];
  /** Historical games: who came where this turn, to tell it before the battle. */
  arrivals?: (Pick<Assault, 'people' | 'to' | 'who' | 'called'> & { /** Only because the game has left the real history (R-37). */ whatIf?: true })[];
  /** Historical games, RULE R-37: peoples wiped out in battle, by province and turn, and how the calendar has changed so far (data/whatif.ts). */
  beaten?: { people: string; province: string; year: number; /** Met in the open. */ open?: boolean }[];
  dominoes?: { id: string; year: number }[];
  /** Historical games: losses and memorable victories, for the finale (annals.ts). */
  annals?: Annals;
  /** Last year the Huns were hired against another people: one army a turn, for the whole empire. */
  hunsHired?: number;
  /** The Visigothic marriage happens once per game. */
  married?: boolean;
  /** Separate generator for the talks. */
  envoyRng?: number;
  result?: GameResult;
}

export const FIRST_YEAR = 395;
export const LAST_YEAR = 450;
export const YEAR_STEP = 5;
/** RULE R-36: historical games go on to the fall of the West, five turns more. The last one is played as 476 (shownYear). */
export const LAST_HISTORICAL_YEAR = 475;
export const lastYear = (s: Pick<GameState, 'history'>): number => (s.history ? LAST_HISTORICAL_YEAR : LAST_YEAR);
/** The year to show the player: turn 475 is the one of 476. */
export const shownYear = (year: number): number => (year === LAST_HISTORICAL_YEAR ? 476 : year);
const ITALIA = PROVINCES.findIndex((p) => p.name === 'ITALIA');
/** RULE R-36: with no legion left in Italy the western empire is over. Plundered or disputed is not lost. */
export const italyLost = (s: GameState): boolean => !!s.history && !isRoman(s.provinces[ITALIA]);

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

/** The Romans are outside the enemy's fort: they came from another province, and have no garrison (static legions) of their own here. */
export function besieging(s: GameState, province: number): boolean {
  return !!s.sieges?.includes(province) && s.provinces[province].stat === 0;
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
