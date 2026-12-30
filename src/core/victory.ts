// Final evaluation (FALROME L410–L570).

import { HALF_LOST, REAL_FALL, YEARS_GAINED, YEARS_LOST } from '../data/history';
import { PROVINCES } from '../data/provinces';
import { onlyFederates } from './pacts';
import { LAST_YEAR, hostilePresence, isRoman, type Fall, type GameResult, type GameState, type Outcome } from './state';

/**
 * Fully Roman provinces score their income, disputed ones (Roman with tribes or
 * armies present) score half of it. Original thresholds 100/120/140/160; the
 * (Commander mode: a province whose only foreigners are federates scores 3/4.) The
 * overlapping IFs of L530–L570 make an x.5 score round up (Q-01).
 */
export function evaluateGame(s: GameState): GameResult {
  let score = 0;
  const fullyRoman: number[] = [];
  const disputed: number[] = [];
  s.provinces.forEach((p, i) => {
    if (!isRoman(p)) return;
    if (hostilePresence(p) === 0) {
      fullyRoman.push(i);
      score += PROVINCES[i].income;
    } else {
      disputed.push(i);
      score += PROVINCES[i].income * (onlyFederates(s, i) ? 0.75 : 0.5);
    }
  });
  const fall = estimateFall(s, fullyRoman, disputed);
  return { score, outcome: s.history ? outcomeOfFall(fall.year) : outcomeFor(score), fullyRoman, disputed, fall };
}

export function outcomeFor(score: number): Outcome {
  const s = Math.ceil(score);
  if (s < 100) return 'STRATEGIC DEFEAT';
  if (s < 120) return 'PARTIAL DEFEAT';
  if (s < 140) return 'HISTORIC RESULT';
  if (s < 160) return 'PARTIAL SUCCESS';
  return 'STRATEGIC VICTORY';
}

/** When Rome would fall, from the provinces held at the end. Conquered barbarian provinces do not count. */
export function estimateFall(s: GameState, fullyRoman: readonly number[], disputed: readonly number[]): Fall {
  // No legion left anywhere: it has already fallen, maybe before 450.
  if (fullyRoman.length + disputed.length === 0) return { year: Math.min(s.year, LAST_YEAR), remaining: 0, delta: Math.min(s.year, LAST_YEAR) - REAL_FALL, factors: [] };
  const factors: Fall['factors'] = [];
  PROVINCES.forEach(({ name }, province) => {
    const full = fullyRoman.includes(province), held = full || disputed.includes(province);
    if (name in YEARS_GAINED && (HALF_LOST.includes(name) ? full : held)) factors.push({ province, years: YEARS_GAINED[name] });
    if (name in YEARS_LOST && !held) factors.push({ province, years: -YEARS_LOST[name] });
  });
  factors.sort((a, b) => b.years - a.years);
  const year = Math.max(LAST_YEAR, REAL_FALL + factors.reduce((n, f) => n + f.years, 0));
  return { year, remaining: year - LAST_YEAR, delta: year - REAL_FALL, factors };
}

/** Historical games are judged by that year: within ten years of 476 is the historic result. */
export function outcomeOfFall(year: number): Outcome {
  if (year <= LAST_YEAR) return 'STRATEGIC DEFEAT';
  if (year < REAL_FALL - 10) return 'PARTIAL DEFEAT';
  if (year <= REAL_FALL + 10) return 'HISTORIC RESULT';
  if (year <= REAL_FALL + 50) return 'PARTIAL SUCCESS';
  return 'STRATEGIC VICTORY';
}
