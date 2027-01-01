// Turn flow (FALROME L200–L300). The original asks for decisions one province at
// a time and interleaves them with random events (growth, migrations, combat),
// so the engine is a cursor over (phase, province): it runs every automatic step
// and stops at the next province that needs the player.
//
// All public functions are pure: they return a new state and never mutate the input.

import type { FoeId } from '../data/foes';
import { PROVINCE_COUNT } from '../data/provinces';
import { battleNote, recordBattle, recordLosses } from './annals';
import { historicalAssaults, recordBeaten } from './assaults';
import { commandedReport, needsTargetChoice, resolveCombat } from './combat';
import { abandon, bribe, bribesFor, closeDues, denounce, retreatsFrom, settlePacts, signTreaty, treatyError, type Treaty } from './diplomacy';
import {
  REPAIRS,
  applyRomanIncome,
  disbandTemporaryUnits,
  evaluateIncome,
  growTribes,
  runArmyEconomy,
  runNonRomanIncome,
  waning,
  type IncomeDecisions,
} from './economy';
import type { BattleResult, ForcesSnapshot, GameEvent } from './events';
import { recordConquests } from './conquest';
import { freeProvinces, sallyError, sallyForces, standing } from './intercept';
import { applyMoves, arriveForces, migrateArmies, migrateTribes, validateMoves, type MoveOrder } from './movement';
import { fieldForces, isBattle } from './pacts';
import { stateRng, type Rng } from './random';
import {
  YEAR_STEP,
  cloneState,
  createInitialState,
  isRoman,
  italyLost,
  lastYear,
  romanUnits,
  shownYear,
  totalTribes,
  type GameState,
  type Movers,
} from './state';
import { evaluateGame } from './victory';

export type StepResult = { ok: true; state: GameState; events: GameEvent[] } | { ok: false; error: string };

/** What a battle leaves behind, besides the troops. */
export interface BattleDamage {
  /** The gate of the Roman city was broken (RULE R-35). */
  gate?: boolean;
}

export interface EngineOptions {
  /** Overrides the state's seeded generator (tests). */
  rng?: Rng;
}

/** Decision the player must take now, or null when the game is over. */
export type PendingDecision =
  | { kind: 'income'; province: number }
  | { kind: 'movement'; province: number }
  | { kind: 'combatTarget'; province: number }
  | { kind: 'battle'; province: number }
  | null;

export function pendingDecision(s: GameState): PendingDecision {
  switch (s.phase) {
    case 'income':
      return { kind: 'income', province: s.province };
    case 'movement':
      return { kind: 'movement', province: s.province };
    case 'combat':
      return { kind: s.commander ? 'battle' : 'combatTarget', province: s.province };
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
  closeDues(next, L, events);
  runArmyEconomy(next, L, tt, events);
  growTribes(next.provinces[L], rng, waning(next));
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
  if (s.commander) return { ok: false, error: 'This battle is fought on the field.' };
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

/** Commander mode: the outcome of the battle the player has just fought. */
export function submitBattle(s: GameState, after: ForcesSnapshot, result: BattleResult, opts: EngineOptions & BattleDamage = {}): StepResult {
  if (s.phase !== 'combat' || !s.commander) return { ok: false, error: 'No battle to fight.' };
  const next = cloneState(s);
  const rng = opts.rng ?? stateRng(next);
  const L = next.province;
  const wasRoman = isRoman(next.provinces[L]);
  const events: GameEvent[] = [];
  try {
    events.push({ type: 'battle', report: commandedReport(next, L, fieldForces(next, L), after, result) });
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  recordBattle(next, battleNote(s, L), result);
  recordBeaten(next, s, L, result);
  if (wasRoman && !isRoman(next.provinces[L])) events.push({ type: 'provinceLost', province: L });
  else if (opts.gate && REPAIRS.gate) {
    next.provinces[L].repairs = REPAIRS.gate;
    events.push({ type: 'gateBroken', province: L, cost: REPAIRS.gate });
  }
  rng.next(); // the battle seed comes from the generator: the next battle must differ
  next.province++;
  advance(next, rng, events);
  return { ok: true, state: next, events };
}

/** Commander mode: the outcome of a battle in the open against peoples coming into a province still free of them. */
export function submitIntercept(s: GameState, sent: Movers, after: ForcesSnapshot, result: BattleResult, opts: EngineOptions = {}): StepResult {
  const error = sallyError(s, s.province, sent);
  if (error) return { ok: false, error };
  const next = cloneState(s);
  const rng = opts.rng ?? stateRng(next);
  const events: GameEvent[] = [];
  const L = next.province, before = sallyForces(next, L, sent), left = standing(next, L, before, after);
  try {
    events.push({ type: 'battle', report: { ...commandedReport(next, L, before, after, result), intercept: true } });
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  recordBattle(next, battleNote(s, L, sent.mob + sent.cav + sent.aux), result);
  recordBeaten(next, s, L, result, true);
  const roll = rng.next(); // drawn whatever happens, as in submitBattle
  if (result === 'lost') {
    const attack = roll < left;
    events.push({ type: 'pursuit', province: L, left, attack });
    if (attack) {
      next.open = next.open?.filter((i) => i !== L); // no second battle in the open: the next one is at the fort
      return { ok: true, state: next, events };
    }
  }
  next.province++;
  advance(next, rng, events);
  return { ok: true, state: next, events };
}

/** Commander mode: a treaty with one of the peoples about to fight. With none left, the turn goes on. */
export function submitTreaty(s: GameState, t: Treaty, opts: EngineOptions = {}): StepResult {
  if (s.phase !== 'combat' || !s.commander) return { ok: false, error: 'No battle to fight.' };
  const error = treatyError(s, s.province, t);
  if (error) return { ok: false, error };
  const next = cloneState(s);
  const events: GameEvent[] = [];
  signTreaty(next, next.province, t, events);
  if (t.kind === 'partition') advance(next, opts.rng ?? stateRng(next), events); // the province is no longer Roman
  else if (!isBattle(next, next.province)) {
    next.province++;
    advance(next, opts.rng ?? stateRng(next), events);
  }
  return { ok: true, state: next, events };
}

/** Commander mode: one or two coins for the general of a people about to fight; a die decides (event 'bribe'). */
export function submitBribe(s: GameState, foe: FoeId, coins: number, opts: EngineOptions = {}): StepResult {
  if (s.phase !== 'combat' || !s.commander) return { ok: false, error: 'No battle to fight.' };
  const offer = bribesFor(s, s.province, foe).find((b) => b.coins === coins);
  if (!offer) return { ok: false, error: 'They will not talk about that.' };
  const next = cloneState(s);
  const events: GameEvent[] = [];
  bribe(next, next.province, foe, offer, events);
  if (!isBattle(next, next.province)) {
    next.province++;
    advance(next, opts.rng ?? stateRng(next), events);
  }
  return { ok: true, state: next, events };
}

/** Commander mode, instead of a battle: the garrison leaves for a Roman province next door. */
export function submitAbandon(s: GameState, to: number, opts: EngineOptions = {}): StepResult {
  if (s.phase !== 'combat' || !s.commander) return { ok: false, error: 'No battle to fight.' };
  if (!retreatsFrom(s, s.province).includes(to)) return { ok: false, error: 'No Roman province to fall back to.' };
  const next = cloneState(s);
  const events: GameEvent[] = [];
  abandon(next, next.province, to, events);
  advance(next, opts.rng ?? stateRng(next), events); // now a province without Romans, resolved like the others
  return { ok: true, state: next, events };
}

/** Commander mode, income step: tears up a pact with a people of the current province. */
export function submitDenounce(s: GameState, foe: FoeId): StepResult {
  if (s.phase !== 'income' || !s.commander) return { ok: false, error: 'Not in the income phase.' };
  const next = cloneState(s);
  const events: GameEvent[] = [];
  if (!denounce(next, next.province, foe, events)) return { ok: false, error: 'No pact with them.' };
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
      settlePacts(s, L, events);
      if (isRoman(p)) {
        disbandTemporaryUnits(p); // L1420, before the province is shown
        return;
      }
      runNonRomanIncome(s, L, rng, events);
    } else if (s.phase === 'movement') {
      if (p.mob + p.cav + p.aux > 0) return;
      migrateTribes(s, L, rng, events);
    } else {
      if (s.commander ? isBattle(s, L) : needsTargetChoice(p)) return;
      // Commander mode: Romans among peoples at peace have nobody to fight.
      if (!s.commander || romanUnits(p) === 0) combatStep(s, L, undefined, rng, events);
    }
    s.province++;
  }
}

/** Money transfers become savings of the destination. */
function deliverMoney(s: GameState): void {
  s.provinces.forEach((p, i) => {
    p.savings += s.transfers[i];
    s.transfers[i] = 0;
  });
}

function endPhase(s: GameState, rng: Rng, events: GameEvent[]): void {
  s.province = 0;
  if (s.phase === 'income') {
    deliverMoney(s); // L230
    s.phase = 'movement';
    if (s.commander) s.open = freeProvinces(s);
    events.push({ type: 'phase', phase: 'movement', year: s.year });
  } else if (s.phase === 'movement') {
    // L3100–L3210
    arriveForces(s, events);
    historicalAssaults(s, rng, events);
    migrateArmies(s, rng, events);
    s.phase = 'combat';
    events.push({ type: 'phase', phase: 'combat', year: s.year });
  } else if (s.phase === 'combat') {
    // Garrisons of the provinces abandoned this turn reach safety.
    if (s.commander) {
      arriveForces(s, events);
      deliverMoney(s);
    }
    // A siege goes on next turn while both sides are still there.
    if (s.sieges) s.sieges = s.sieges.filter((i) => isRoman(s.provinces[i]) && totalTribes(s.provinces[i]) + s.provinces[i].armenii + s.provinces[i].persii > 0);
    recordConquests(s);
    recordLosses(s);
    // L270: early end when no Roman unit is left anywhere.
    const earlyEnd = s.provinces.every((p) => romanUnits(p) === 0);
    // R-36: reinforcements have arrived and the battles are over: Italy without legions is lost.
    const fallen = italyLost(s);
    if (earlyEnd || fallen || s.year + YEAR_STEP > lastYear(s)) {
      s.phase = 'over';
      s.result = evaluateGame(s);
      events.push({ type: 'gameOver', earlyEnd, ...(fallen ? { italyLost: shownYear(s.year) } : {}) });
      return;
    }
    s.year += YEAR_STEP;
    s.phase = 'income';
    events.push({ type: 'phase', phase: 'income', year: s.year });
  }
}
