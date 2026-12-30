// Monte-Carlo sanity check of the engine: plays many automatic games with simple
// strategies and prints outcome statistics. Not a test; run with:
//   npx vite-node tools/simulate.ts [games]

import { foesPresent } from '../src/core/combat';
import { NO_INCOME_DECISIONS, evaluateIncome, type IncomeDecisions } from '../src/core/economy';
import { newGame, pendingDecision, submitCombatTarget, submitIncome, submitMovement, type StepResult } from '../src/core/engine';
import type { GameEvent } from '../src/core/events';
import { isRoman, type GameState } from '../src/core/state';
import { PROVINCES } from '../src/data/provinces';
import { quickIncomeDecisions } from '../src/ui/quickMode';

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

/** The browser quick mode: convert half, spend the rest on extra troops. */
const quick: Strategy = { name: 'quick mode (convert half, spend the rest)', income: quickIncomeDecisions };

function unwrap(r: StepResult) {
  if (!r.ok) throw new Error(r.error);
  return r;
}

function play(seed: number, strategy: Strategy) {
  let { state, events } = newGame(seed);
  let all: GameEvent[] = events;
  /** Roman provinces and Roman units at the start of each turn's income phase. */
  const turns: { year: number; provinces: number; units: number }[] = [];
  const record = () => turns.push({
    year: state.year,
    provinces: state.provinces.filter(isRoman).length,
    units: state.provinces.reduce((n, p) => n + p.mob + p.stat + p.cav + p.aux, 0),
  });
  record();
  for (let d = pendingDecision(state); d; d = pendingDecision(state)) {
    let r;
    if (d.kind === 'income') r = unwrap(submitIncome(state, strategy.income(state, d.province)));
    else if (d.kind === 'movement') r = unwrap(submitMovement(state, []));
    else r = unwrap(submitCombatTarget(state, foesPresent(state.provinces[d.province])[0]));
    state = r.state;
    all = all.concat(r.events);
    if (r.events.some((e) => e.type === 'phase' && e.phase === 'income')) record();
  }
  return { state, events: all, turns };
}

const games = Number(process.argv[2] ?? 300);
for (const strategy of [passive, garrison, quick]) {
  const outcomes = new Map<string, number>();
  let score = 0;
  let earlyEnds = 0;
  let onslaughts = 0;
  const lostCount = new Array(PROVINCES.length).fill(0);
  const alive = new Array(12).fill(0);
  const provinces = new Array(12).fill(0);
  const units = new Array(12).fill(0);
  for (let seed = 1; seed <= games; seed++) {
    const { state, events, turns } = play(seed, strategy);
    for (const t of turns) {
      const i = (t.year - 395) / 5;
      alive[i]++;
      provinces[i] += t.provinces;
      units[i] += t.units;
    }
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
  console.log('  turn: % of games still running / avg Roman provinces / avg Roman units, at the start of the turn');
  for (let i = 0; i < 12; i++) {
    if (!alive[i]) continue;
    console.log(`    ${String(i + 1).padStart(2)} (${395 + i * 5})  ${((100 * alive[i]) / games).toFixed(0).padStart(3)}%   ${(provinces[i] / alive[i]).toFixed(1).padStart(4)}   ${(units[i] / alive[i]).toFixed(0).padStart(4)}`);
  }
  console.log('  starting provinces lost by the end (% of games):');
  console.log(
    '  ' + lostCount.slice(0, 13).map((n, i) => `${PROVINCES[i].name} ${Math.round((100 * n) / games)}`).join(', '),
  );
}
