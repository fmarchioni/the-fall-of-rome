// docs/test-cases.md §C
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../src/core/events';
import { applyMoves, arriveForces, migrateArmies, migrateTribes, validateMoves } from '../src/core/movement';
import { queueRng } from '../src/core/random';
import { createInitialState, isRoman } from '../src/core/state';
import { P, T, stateWith, tribes } from './helpers';

describe('Movement', () => {
  it('TC-C1 forces travel through the buffer and arrive at the start of combat', () => {
    const s = createInitialState(1);
    const orders = [{ to: P.GALLIA, mob: 3, cav: 0, aux: 0 }];
    expect(validateMoves(s, P.ITALIA, orders)).toEqual({ ok: true });
    applyMoves(s, P.ITALIA, orders, []);
    expect(s.provinces[P.ITALIA].mob).toBe(5);
    expect(s.provinces[P.GALLIA].mob).toBe(8);
    arriveForces(s, []);
    expect(s.provinces[P.GALLIA].mob).toBe(11);
  });

  it('TC-C1 invalid orders are refused with the original messages', () => {
    const s = createInitialState(1);
    expect(validateMoves(s, P.ITALIA, [{ to: P.GALLIA, mob: 9, cav: 0, aux: 0 }])).toEqual({
      ok: false, error: 'YOU DO NOT HAVE THAT MANY MOBILE LEGIONS',
    });
    expect(validateMoves(s, P.ITALIA, [{ to: P.PERSIA, mob: 1, cav: 0, aux: 0 }])).toEqual({
      ok: false, error: 'DESTINATION TOO FAR',
    });
    // Two orders together cannot exceed what is available.
    expect(validateMoves(s, P.ITALIA, [
      { to: P.GALLIA, mob: 5, cav: 0, aux: 0 },
      { to: P.AFRICA, mob: 4, cav: 0, aux: 0 },
    ]).ok).toBe(false);
  });

  it('TC-C2 entering a barbarian province with legions conquers it', () => {
    const s = createInitialState(1);
    const events: GameEvent[] = [];
    applyMoves(s, P.GALLIA, [{ to: P.FRISIA, mob: 2, cav: 0, aux: 0 }], events);
    arriveForces(s, events);
    expect(isRoman(s.provinces[P.FRISIA])).toBe(true);
    expect(events).toContainEqual({ type: 'provinceGained', province: P.FRISIA });
  });
});

describe('Migrations', () => {
  it('TC-C3 Vandali leave Germania for Helvetia (slot 0)', () => {
    const s = createInitialState(1);
    migrateTribes(s, P.GERMANIA, queueRng([0.1, 0.9]), []);
    expect(s.provinces[P.GERMANIA].tribes[T.VANDALI]).toBe(165);
    expect(s.provinces[P.HELVETIA].tribes[T.VANDALI]).toBe(135);
    expect(s.provinces[P.HELVETIA].tribes[T.ALLEMANI]).toBe(150);
  });

  it('TC-C4 no migration below 30 or from Roman provinces (no random draw)', () => {
    const s = stateWith({ [P.HIBERNIA]: { tribes: tribes({ SCOTI: 29 }) } });
    s.provinces[P.BRITANNIA].tribes = tribes({ SCOTI: 80 });
    const rng = queueRng([]);
    migrateTribes(s, P.HIBERNIA, rng, []);
    migrateTribes(s, P.BRITANNIA, rng, []);
    expect(s.provinces[P.HIBERNIA].tribes[T.SCOTI]).toBe(29);
    expect(s.provinces[P.BRITANNIA].tribes[T.SCOTI]).toBe(80);
  });

  it('TC-C5 army migration: Armenia -> Pontus, Persia -> Orientis', () => {
    const s = createInitialState(1);
    s.provinces[P.ARMENIA].armenii = 8;
    migrateArmies(s, queueRng([0, 0, 0.2, 0.5]), []);
    expect(s.provinces[P.ARMENIA].armenii).toBe(7);
    expect(s.provinces[P.PONTUS].armenii).toBe(1);
    expect(s.provinces[P.PERSIA].persii).toBe(14);
    expect(s.provinces[P.ORIENTIS].persii).toBe(1);
  });

  it('TC-C5 no army migration from Roman provinces or with a single army', () => {
    const s = createInitialState(1);
    s.provinces[P.ARMENIA].armenii = 1;
    s.provinces[P.PERSIA].persii = 0;
    s.provinces[P.ORIENTIS].persii = 5; // Roman province
    migrateArmies(s, queueRng([]), []);
    expect(s.provinces[P.ORIENTIS].persii).toBe(5);
    expect(s.provinces[P.ARMENIA].armenii).toBe(1);
  });
});
