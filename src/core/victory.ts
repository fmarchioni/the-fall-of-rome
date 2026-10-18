// Final evaluation (FALROME L410–L570).

import { PROVINCES } from '../data/provinces';
import { hostilePresence, isRoman, type GameResult, type GameState, type Outcome } from './state';

/**
 * Fully Roman provinces score their income, disputed ones (Roman with tribes or
 * armies present) score half of it. Original thresholds 100/120/140/160; the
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
      score += PROVINCES[i].income / 2;
    }
  });
  return { score, outcome: outcomeFor(score), fullyRoman, disputed };
}

export function outcomeFor(score: number): Outcome {
  const s = Math.ceil(score);
  if (s < 100) return 'STRATEGIC DEFEAT';
  if (s < 120) return 'PARTIAL DEFEAT';
  if (s < 140) return 'HISTORIC RESULT';
  if (s < 160) return 'PARTIAL SUCCESS';
  return 'STRATEGIC VICTORY';
}
