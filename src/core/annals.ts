// What the final state alone cannot tell: when provinces were lost and retaken, and the battles worth
// remembering. Historical games only; the finale (src/theend) reads it. It changes nothing in the game.

import { INITIAL_ROMAN_PROVINCES } from '../data/provinces';
import { peopleId } from './assaults';
import { fieldRatio } from './diplomacy';
import type { BattleResult } from './events';
import { fieldFoes } from './pacts';
import { isRoman, type GameState } from './state';
import { PROVINCES } from '../data/provinces';

/** A battle won against a known leader, or against the odds. */
export interface Feat {
  province: number;
  year: number;
  /** Roman units for each enemy equivalent: 1 is even. */
  ratio: number;
  /** Peoples that had just come with a known leader. */
  against: { people: string; who: string }[];
}
export interface Annals {
  /** Provinces of the empire of 395; `back`: the year it was Roman again. */
  lost: { province: number; year: number; back?: number }[];
  feats: Feat[];
}

/** Below this, a victory is a surprise. */
const AGAINST_ODDS = 0.85;
const annals = (s: GameState): Annals => (s.annals ??= { lost: [], feats: [] });

/** To be read before the battle: who is there, and how strong. `units`: only the troops sent out. */
export function battleNote(s: GameState, province: number, units?: number): Feat {
  const foes = fieldFoes(s, province).map((f) => JSON.stringify(f));
  return {
    province, year: s.year, ratio: Math.round(100 * fieldRatio(s, province, undefined, units)) / 100,
    against: (s.arrivals ?? []).flatMap((a) => (a.who && a.to === PROVINCES[province].name && foes.includes(JSON.stringify(peopleId(a.people))) ? [{ people: a.people, who: a.who }] : [])),
  };
}
/** Mutates `s`. */
export function recordBattle(s: GameState, note: Feat, result: BattleResult): void {
  if (s.history && result === 'won' && (note.against.length || note.ratio < AGAINST_ODDS)) annals(s).feats.push(note);
}

/** End of the turn. Mutates `s`. */
export function recordLosses(s: GameState): void {
  if (!s.history) return;
  const { lost } = annals(s);
  for (let i = 0; i < INITIAL_ROMAN_PROVINCES; i++) {
    const open = lost.find((x) => x.province === i && x.back === undefined);
    if (!isRoman(s.provinces[i]) && !open) lost.push({ province: i, year: s.year });
    else if (isRoman(s.provinces[i]) && open) open.back = s.year;
  }
}
