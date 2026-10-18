// Turn flow, determinism and serialization (docs/test-cases.md §E5, §F, TC-B10).
import { describe, expect, it } from 'vitest';
import { foesPresent } from '../src/core/combat';
import { NO_INCOME_DECISIONS } from '../src/core/economy';
import {
  continueFrom,
  newGame,
  pendingDecision,
  submitCombatTarget,
  submitIncome,
  submitMovement,
  type StepResult,
} from '../src/core/engine';
import type { GameEvent } from '../src/core/events';
import { createInitialState, type GameState } from '../src/core/state';
import { EMPTY, P } from './helpers';

function unwrap(r: StepResult): { state: GameState; events: GameEvent[] } {
  if (!r.ok) throw new Error(r.error);
  return r;
}

/** Passive player: never spends, never moves, attacks the first foe listed. */
function passiveStep(s: GameState): { state: GameState; events: GameEvent[] } {
  const d = pendingDecision(s);
  if (!d) throw new Error('game over');
  if (d.kind === 'income') return unwrap(submitIncome(s, NO_INCOME_DECISIONS));
  if (d.kind === 'movement') return unwrap(submitMovement(s, []));
  return unwrap(submitCombatTarget(s, foesPresent(s.provinces[d.province])[0]));
}

function playPassive(seed: number): { state: GameState; events: GameEvent[]; steps: number } {
  let { state, events } = newGame(seed);
  let steps = 0;
  while (pendingDecision(state)) {
    const r = passiveStep(state);
    state = r.state;
    events = events.concat(r.events);
    if (++steps > 2000) throw new Error('game does not terminate');
  }
  return { state, events, steps };
}

describe('Turn flow', () => {
  it('a new game waits for the Italia income decision in 395', () => {
    const { state } = newGame(42);
    expect(state.year).toBe(395);
    expect(pendingDecision(state)).toEqual({ kind: 'income', province: P.ITALIA });
  });

  it('decisions are asked province by province in the original order', () => {
    let { state } = newGame(42);
    const asked: number[] = [];
    while (state.phase === 'income' && state.year === 395) {
      asked.push(state.province);
      state = unwrap(submitIncome(state, NO_INCOME_DECISIONS)).state;
    }
    expect(asked).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(state.phase).toBe('movement');
    expect(pendingDecision(state)).toEqual({ kind: 'movement', province: P.ITALIA });
  });

  it('TC-B10 transferred money becomes savings of the destination', () => {
    let { state } = newGame(42);
    state = unwrap(submitIncome(state, { ...NO_INCOME_DECISIONS, transfers: [{ to: P.GALLIA, amount: 1 }] })).state;
    expect(state.provinces[P.ITALIA].savings).toBe(0);
    while (state.phase === 'income') state = unwrap(submitIncome(state, NO_INCOME_DECISIONS)).state;
    expect(state.provinces[P.GALLIA].savings).toBe(2);
  });

  it('wrong-phase submissions are refused', () => {
    const { state } = newGame(42);
    expect(submitMovement(state, []).ok).toBe(false);
    expect(submitIncome(state, { ...NO_INCOME_DECISIONS, convert: 99 }).ok).toBe(false);
  });

  it('a passive game runs 12 turns to the final evaluation', () => {
    const { state, events } = playPassive(7);
    expect(state.phase).toBe('over');
    expect(state.year).toBe(450);
    expect(state.result).toBeDefined();
    expect(events.filter((e) => e.type === 'phase' && e.phase === 'income')).toHaveLength(12);
    expect(events.at(-1)).toEqual({ type: 'gameOver', earlyEnd: false });
  });

  it('TC-E5 the game ends early when no Roman unit is left', () => {
    const s = createInitialState(3);
    for (const p of s.provinces) Object.assign(p, { mob: 0, stat: 0, cav: 0, aux: 0 });
    const { state, events } = continueFrom(s);
    expect(state.phase).toBe('over');
    expect(state.year).toBe(395);
    expect(state.result).toMatchObject({ score: 0, outcome: 'STRATEGIC DEFEAT' });
    expect(events.at(-1)).toEqual({ type: 'gameOver', earlyEnd: true });
  });

  it('inputs are never mutated', () => {
    const { state } = newGame(42);
    const copy = structuredClone(state);
    submitIncome(state, { ...NO_INCOME_DECISIONS, convert: 8, recruitLegion: true });
    expect(state).toEqual(copy);
  });
});

describe('Determinism and serialization', () => {
  it('TC-F1 same seed and same decisions give the same game', () => {
    expect(JSON.stringify(playPassive(11).state)).toBe(JSON.stringify(playPassive(11).state));
  });

  it('different seeds give different games', () => {
    expect(JSON.stringify(playPassive(11).state)).not.toBe(JSON.stringify(playPassive(12).state));
  });

  it('TC-F3 a JSON round-trip mid-game does not change the outcome', () => {
    let a = newGame(5).state;
    for (let i = 0; i < 40; i++) a = passiveStep(a).state;
    let b = JSON.parse(JSON.stringify(a)) as GameState;
    while (pendingDecision(a)) {
      a = passiveStep(a).state;
      b = passiveStep(b).state;
    }
    expect(b).toEqual(a);
  });

  it('a scenario can start from a hand-made state', () => {
    const s = createInitialState(1);
    Object.assign(s.provinces[P.BRITANNIA], { ...EMPTY });
    const { state } = continueFrom(s);
    expect(pendingDecision(state)).toEqual({ kind: 'income', province: P.ITALIA });
  });
});
