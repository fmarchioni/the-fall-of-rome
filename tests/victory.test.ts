// docs/test-cases.md §E
import { describe, expect, it } from 'vitest';
import { evaluateGame, outcomeFor } from '../src/core/victory';
import { createInitialState } from '../src/core/state';
import { EMPTY, P, stateWith, tribes } from './helpers';

describe('Final evaluation', () => {
  it('TC-E1 the 13 starting provinces, all free: 250 -> STRATEGIC VICTORY', () => {
    const r = evaluateGame(createInitialState(1));
    expect(r.score).toBe(250);
    expect(r.fullyRoman).toHaveLength(13);
    expect(r.outcome).toBe('STRATEGIC VICTORY');
  });

  it('TC-E2 Britannia lost, Gallia disputed: 227.5', () => {
    const s = stateWith({
      [P.BRITANNIA]: { ...EMPTY },
      [P.GALLIA]: { mob: 8, tribes: tribes({ SAXONES: 5 }) },
    });
    const r = evaluateGame(s);
    expect(r.score).toBe(227.5);
    expect(r.disputed).toEqual([P.GALLIA]);
  });

  it('TC-E3 thresholds, x.5 rounds up', () => {
    expect(outcomeFor(99)).toBe('STRATEGIC DEFEAT');
    expect(outcomeFor(99.5)).toBe('PARTIAL DEFEAT');
    expect(outcomeFor(100)).toBe('PARTIAL DEFEAT');
    expect(outcomeFor(119.5)).toBe('HISTORIC RESULT');
    expect(outcomeFor(139.5)).toBe('PARTIAL SUCCESS');
    expect(outcomeFor(159.5)).toBe('STRATEGIC VICTORY');
    expect(outcomeFor(160)).toBe('STRATEGIC VICTORY');
  });

  it('TC-E4 cavalry alone does not hold a province', () => {
    const s = stateWith({ [P.BRITANNIA]: { ...EMPTY, cav: 2 } });
    expect(evaluateGame(s).score).toBe(240);
  });

  it('TC-E6 a conquered barbarian province free of enemies scores its income', () => {
    const s = stateWith({ [P.FRISIA]: { ...EMPTY, mob: 2 } });
    expect(evaluateGame(s).score).toBe(260);
  });

  it('armies make a province disputed', () => {
    const s = stateWith({ [P.ORIENTIS]: { mob: 5, persii: 1 } });
    expect(evaluateGame(s).score).toBe(242.5);
  });
});
