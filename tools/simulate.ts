// Monte-Carlo sanity check of the engine: plays many automatic games with simple
// strategies and prints outcome statistics. Not a test; run with:
//   npx vite-node tools/simulate.ts [games]

import { foesPresent } from '../src/core/combat';
import { NO_INCOME_DECISIONS, evaluateIncome, type IncomeDecisions } from '../src/core/economy';
import { newGame, pendingDecision, submitCombatTarget, submitIncome, submitMovement, type StepResult } from '../src/core/engine';
import type { GameEvent } from '../src/core/events';
import { isRoman, type GameState } from '../src/core/state';
import { PROVINCES } from '../src/data/provinces';

type Strategy = { name: string; income(s: GameState, province: number): IncomeDecisions };

const passive: Strategy = { name: 'passive (no spending, no moves)', income: () => NO_INCOME_DECISIONS };

/** Converts half the mobile legions to statics, then recruits whatever is affordable. */
const garrison: Strategy = {
  name: 'garrison (convert half, recruit all)',
  income(s, L) {
    const half = Math.floor(s.provinces[L].mob / 2);
    for (let convert = half; convert >= 0; convert--) {
      const base = { ...NO_INCOME_DECISIONS, convert };
      const ev = evaluateIncome(s, L, base);
      if (!ev.ok) continue;
      const d: IncomeDecisions = { ...base, recruitLegion: ev.value.legionOffered };
      const ev2 = evaluateIncome(s, L, d);
      if (!ev2.ok) continue;
      d.cavalry = ev2.value.cavalryMax;
      const ev3 = evaluateIncome(s, L, d);
      if (ev3.ok) d.auxilia = ev3.value.auxiliaMax;
      if (evaluateIncome(s, L, d).ok) return d;
    }
    return NO_INCOME_DECISIONS;
  },
};

function unwrap(r: StepResult) {
  if (!r.ok) throw new Error(r.error);
  return r;
}

function play(seed: number, strategy: Strategy) {
  let { state, events } = newGame(seed);
  let all: GameEvent[] = events;
  for (let d = pendingDecision(state); d; d = pendingDecision(state)) {
    let r;
    if (d.kind === 'income') r = unwrap(submitIncome(state, strategy.income(state, d.province)));
    else if (d.kind === 'movement') r = unwrap(submitMovement(state, []));
    else r = unwrap(submitCombatTarget(state, foesPresent(state.provinces[d.province])[0]));
    state = r.state;
    all = all.concat(r.events);
  }
  return { state, events: all };
}

const games = Number(process.argv[2] ?? 300);
for (const strategy of [passive, garrison]) {
  const outcomes = new Map<string, number>();
  let score = 0;
  let earlyEnds = 0;
  let onslaughts = 0;
  const lostCount = new Array(PROVINCES.length).fill(0);
  for (let seed = 1; seed <= games; seed++) {
    const { state, events } = play(seed, strategy);
    const r = state.result!;
    outcomes.set(r.outcome, (outcomes.get(r.outcome) ?? 0) + 1);
    score += r.score;
    for (const e of events) {
      if (e.type === 'gameOver' && e.earlyEnd) earlyEnds++;
      if (e.type === 'battle') {
        const persian = e.report.counterAttacks.find((c) => c.by === 'persii');
        if (persian && persian.waves.length > 1) onslaughts++;
      }
    }
    for (let i = 0; i < 13; i++) if (!isRoman(state.provinces[i])) lostCount[i]++;
  }
  console.log(`\n== ${strategy.name}: ${games} games ==`);
  console.log(`average score ${(score / games).toFixed(1)}, early ends ${earlyEnds}, Persian onslaughts ${onslaughts}`);
  for (const [o, n] of [...outcomes].sort((a, b) => b[1] - a[1])) console.log(`  ${o.padEnd(18)} ${((100 * n) / games).toFixed(1)}%`);
  console.log('  starting provinces lost by the end (% of games):');
  console.log(
    '  ' + lostCount.slice(0, 13).map((n, i) => `${PROVINCES[i].name} ${Math.round((100 * n) / games)}`).join(', '),
  );
}
