// What became of Rome after 450 (rule R-34): the pieces of the West that still hold, each with the year it lasts to,
// and the East. It only tells the story of the final state: score, year of the fall and outcome come from victory.ts.

import { YEARS_GAINED, YEARS_LOST } from '../data/history';
import { PROVINCES } from '../data/provinces';
import { LAST_YEAR, hostilePresence, isRoman, type GameState } from './state';

export const WEST = ['ITALIA', 'GALLIA', 'BRITANNIA', 'HISPANIA', 'ILLYRIA', 'AFRICA'].map((n) => PROVINCES.findIndex((p) => p.name === n));
export const EAST = ['THRACIA', 'MACEDONIA', 'DACIA', 'PONTUS', 'ASIA', 'ORIENTIS', 'AEGYPTUS'].map((n) => PROVINCES.findIndex((p) => p.name === n));
/** Constantinople, in the real history. */
export const FALL_OF_EAST = 1453;

export interface Piece {
  provinces: number[];
  disputed: number[];
  legions: number;
  /** Legions against those a province of that wealth usually has in 450: 1 is normal. */
  guard: number;
  year: number;
}
export interface Scenario {
  /** Bordering provinces hold out together; the longest-lived piece first. */
  west: Piece[];
  /** Every western province Roman and free of foreigners. */
  wholeWest: boolean;
  east?: Piece;
}

const legionsOf = (s: GameState, i: number) => s.provinces[i].mob + s.provinces[i].stat;
/** One legion for every 2 of income, as in most final positions (Italy 12). */
const usual = (i: number) => PROVINCES[i].income / 2;

/**
 * Each province adds the years of data/history.ts (Italy 26: alone and with its usual legions it falls in 476),
 * half if disputed, times its garrison over the usual one, from half to double: legions gathered in a few places make them last.
 */
function piece(s: GameState, provinces: number[]): Piece {
  const years = provinces.reduce((n, i) => {
    const { name } = PROVINCES[i], guard = Math.min(2, Math.max(0.5, legionsOf(s, i) / usual(i)));
    return n + (YEARS_GAINED[name] ?? YEARS_LOST[name]) * (hostilePresence(s.provinces[i]) ? 0.5 : 1) * guard;
  }, 0);
  const legions = provinces.reduce((n, i) => n + legionsOf(s, i), 0);
  return {
    provinces, legions, guard: legions / provinces.reduce((n, i) => n + usual(i), 0),
    disputed: provinces.filter((i) => hostilePresence(s.provinces[i]) > 0), year: LAST_YEAR + Math.round(years),
  };
}

export function scenario(s: GameState): Scenario {
  const held = (ids: readonly number[]) => ids.filter((i) => isRoman(s.provinces[i]));
  const left = new Set(held(WEST)), west: Piece[] = [];
  for (const start of left) {
    const group = [start];
    left.delete(start);
    for (const i of group) for (const n of PROVINCES[i].neighbours) if (left.delete(n)) group.push(n);
    west.push(piece(s, group));
  }
  west.sort((a, b) => b.year - a.year);
  const eastern = held(EAST);
  let east = eastern.length ? piece(s, eastern) : undefined;
  // With the Straits and Anatolia it outlives even the loss of Egypt and Syria, as it did.
  if (east && ['THRACIA', 'ASIA'].every((n) => eastern.some((i) => PROVINCES[i].name === n))) east = { ...east, year: FALL_OF_EAST };
  return { west, east, wholeWest: west.length === 1 && west[0].provinces.length === WEST.length && !west[0].disputed.length };
}
