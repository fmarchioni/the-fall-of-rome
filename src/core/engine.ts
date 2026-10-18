// Turn flow (FALROME L200–L300). The original asks for decisions one province at
// a time and interleaves them with random events (growth, migrations, combat),
// so the engine is a cursor over (phase, province): it runs every automatic step
// and stops at the next province that needs the player.
//
// All public functions are pure: they return a new state and never mutate the input.

import type { FoeId } from '../data/foes';
import { PROVINCE_COUNT } from '../data/provinces';
import { needsTargetChoice, resolveCombat } from './combat';
import {
  applyRomanIncome,
  disbandTemporaryUnits,
  evaluateIncome,
  growTribes,
  runArmyEconomy,
  runNonRomanIncome,
  type IncomeDecisions,
} from './economy';
import type { GameEvent } from './events';
import { applyMoves, arriveForces, migrateArmies, migrateTribes, validateMoves, type MoveOrder } from './movement';
import { stateRng, type Rng } from './random';
import {
  LAST_YEAR,
  YEAR_STEP,
  cloneState,
  createInitialState,
  isRoman,
  romanUnits,
  totalTribes,
  type GameState,
} from './state';
import { evaluateGame } from './victory';

export type StepResult = { ok: true; state: GameState; events: GameEvent[] } | { ok: false; error: string };

export interface EngineOptions {
  /** Overrides the state's seeded generator (tests). */
  rng?: Rng;
}

/** Decision the player must take now, or null when the game is over. */
export type PendingDecision =
  | { kind: 'income'; province: number }
  | { kind: 'movement'; province: number }
  | { kind: 'combatTarget'; province: number }
  | null;

export function pendingDecision(s: GameState): PendingDecision {
  switch (s.phase) {
    case 'income':
      return { kind: 'income', province: s.province };
    case 'movement':
      return { kind: 'movement', province: s.province };
    case 'combat':
      return { kind: 'combatTarget', province: s.province };
    case 'over':
      return null;
  }
}

export function newGame(seed: number, opts: EngineOptions = {}): { state: GameState; events: GameEvent[] } {
  const state = createInitialState(seed);
  const events: GameEvent[] = [{ type: 'phase', phase: 'income', year: state.year }];
  advance(state, opts.rng ?? stateRng(state), events);
  return { state, events };
}

/**
 * Runs the automatic steps of a hand-made or freshly loaded state up to the next
 * decision (scenario tests). A state produced by the engine is already positioned.
 */
export function continueFrom(s: GameState, opts: EngineOptions = {}): { state: GameState; events: GameEvent[] } {
  const state = cloneState(s);
  const events: GameEvent[] = [];
  advance(state, opts.rng ?? stateRng(state), events);
  return { state, events };
}

export function submitIncome(s: GameState, d: IncomeDecisions, opts: EngineOptions = {}): StepResult {
  if (s.phase !== 'income') return { ok: false, error: 'Not in the income phase.' };
  const ev = evaluateIncome(s, s.province, d);
  if (!ev.ok) return ev;
  const next = cloneState(s);
  const rng = opts.rng ?? stateRng(next);
  const events: GameEvent[] = [];
  const L = next.province;
  const tt = totalTribes(next.provinces[L]);
  applyRomanIncome(next, L, d, ev.value, events);
  runArmyEconomy(next, L, tt, events);
  growTribes(next.provinces[L], rng);
  next.province++;
  advance(next, rng, events);
  return { ok: true, state: next, events };
}

export function submitMovement(s: GameState, orders: readonly MoveOrder[], opts: EngineOptions = {}): StepResult {
  if (s.phase !== 'movement') return { ok: false, error: 'Not in the movement phase.' };
  const valid = validateMoves(s, s.province, orders);
  if (!valid.ok) return valid;
  const next = cloneState(s);
  const rng = opts.rng ?? stateRng(next);
  const events: GameEvent[] = [];
  const L = next.province;
  const wasRoman = isRoman(next.provinces[L]);
  applyMoves(next, L, orders, events);
  if (wasRoman && !isRoman(next.provinces[L])) events.push({ type: 'provinceLost', province: L });
  migrateTribes(next, L, rng, events);
  next.province++;
  advance(next, rng, events);
  return { ok: true, state: next, events };
}

export function submitCombatTarget(s: GameState, target: FoeId, opts: EngineOptions = {}): StepResult {
  if (s.phase !== 'combat') return { ok: false, error: 'Not in the combat phase.' };
  const next = cloneState(s);
  const rng = opts.rng ?? stateRng(next);
  const events: GameEvent[] = [];
  try {
    combatStep(next, next.province, target, rng, events);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  next.province++;
  advance(next, rng, events);
  return { ok: true, state: next, events };
}

// ---- Automatic progression ------------------------------------------------

function combatStep(s: GameState, L: number, target: FoeId | undefined, rng: Rng, events: GameEvent[]): void {
  const wasRoman = isRoman(s.provinces[L]);
  const report = resolveCombat(s, L, target, rng);
  events.push({ type: 'battle', report });
  if (wasRoman && !isRoman(s.provinces[L])) events.push({ type: 'provinceLost', province: L });
}

/** Runs automatic steps until a decision is needed or the game ends. Mutates `s`. */
function advance(s: GameState, rng: Rng, events: GameEvent[]): void {
  for (;;) {
    if (s.phase === 'over') return;

    if (s.province >= PROVINCE_COUNT) {
      endPhase(s, rng, events);
      continue;
    }
    const L = s.province;
    const p = s.provinces[L];

    if (s.phase === 'income') {
      if (isRoman(p)) {
        disbandTemporaryUnits(p); // L1420, before the province is shown
        return;
      }
      runNonRomanIncome(s, L, rng, events);
    } else if (s.phase === 'movement') {
      if (p.mob + p.cav + p.aux > 0) return;
      migrateTribes(s, L, rng, events);
    } else {
      if (needsTargetChoice(p)) return;
      combatStep(s, L, undefined, rng, events);
    }
    s.province++;
  }
}

function endPhase(s: GameState, rng: Rng, events: GameEvent[]): void {
  s.province = 0;
  if (s.phase === 'income') {
    // L230: money transfers become savings of the destination.
    s.provinces.forEach((p, i) => {
      p.savings += s.transfers[i];
      s.transfers[i] = 0;
    });
    s.phase = 'movement';
    events.push({ type: 'phase', phase: 'movement', year: s.year });
  } else if (s.phase === 'movement') {
    // L3100–L3210
    arriveForces(s, events);
    migrateArmies(s, rng, events);
    s.phase = 'combat';
    events.push({ type: 'phase', phase: 'combat', year: s.year });
  } else if (s.phase === 'combat') {
    // L270: early end when no Roman unit is left anywhere.
    const earlyEnd = s.provinces.every((p) => romanUnits(p) === 0);
    if (earlyEnd || s.year + YEAR_STEP > LAST_YEAR) {
      s.phase = 'over';
      s.result = evaluateGame(s);
      events.push({ type: 'gameOver', earlyEnd });
      return;
    }
    s.year += YEAR_STEP;
    s.phase = 'income';
    events.push({ type: 'phase', phase: 'income', year: s.year });
  }
}
