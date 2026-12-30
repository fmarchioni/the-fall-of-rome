// "Auto" button (src/ui/autoTurn.ts).
import { describe, expect, it } from 'vitest';
import { foesPresent } from '../src/core/combat';
import { evaluateIncome } from '../src/core/economy';
import { newGame, submitCombatTarget } from '../src/core/engine';
import { createInitialState } from '../src/core/state';
import { autoIncomeDecisions, autoTurn } from '../src/ui/autoTurn';
import { beginHistory } from '../src/core/assaults';
import { fieldFoes } from '../src/core/pacts';
import { fieldOffers } from '../src/ui/treaties';
import { P, stateWith } from './helpers';

const later = (p: Parameters<typeof stateWith>[0]) => ({ ...stateWith(p), year: 400 });

describe('auto turn', () => {
  it('first turn: half the mobile legions become static, the rest buys auxilia', () => {
    // Italia: 25 - 4 - 4 - 12 = 5 left -> one auxilia.
    expect(autoIncomeDecisions(createInitialState(1), P.ITALIA)).toMatchObject({ convert: 4, auxilia: 1, cavalry: 0, recruitLegion: false });
  });

  it('later turns: buys a mobile legion, then a static one, and keeps the rest as savings', () => {
    const s = later({ [P.ITALIA]: { mob: 4, stat: 4 } }), d = autoIncomeDecisions(s, P.ITALIA);
    expect(d).toMatchObject({ convert: 0, recruitLegion: true, recruitStatic: true, cavalry: 0, auxilia: 0 });
    const ev = evaluateIncome(s, P.ITALIA, d);
    expect(ev.ok && ev.value.savings).toBe(0); // 25 - 4 - 12 - 5 - 4
  });

  it('does not buy a legion that next turn could not be paid', () => {
    // 25 + 5 - 4 - 21 = 5: affordable now, but 25 < 4 + 8 x 3 next turn.
    expect(autoIncomeDecisions(later({ [P.ITALIA]: { mob: 7, stat: 4, savings: 5 } }), P.ITALIA).recruitLegion).toBe(false);
  });

  it('short of money, converts rather than disband', () => {
    const s = later({ [P.ITALIA]: { mob: 10, stat: 0 } }), d = autoIncomeDecisions(s, P.ITALIA), ev = evaluateIncome(s, P.ITALIA, d);
    expect(d.convert).toBeGreaterThan(0);
    expect(ev.ok && ev.value.afterUpkeep).toMatchObject({ disbandedMob: 0, disbandedStat: 0 });
  });

  it('commander games: puts aside the price of a treaty before auxilia and legions', () => {
    // First turn, Italia: 5 left. The auxilia would leave 2.
    expect(autoIncomeDecisions({ ...createInitialState(1), commander: true }, P.ITALIA).auxilia).toBe(0);
    // 25 - 4 - 12 - 5 = 4: just enough for both. With one coin less, no legion.
    expect(autoIncomeDecisions({ ...later({ [P.ITALIA]: { mob: 4, stat: 4 } }), commander: true }, P.ITALIA).recruitLegion).toBe(true);
    expect(autoIncomeDecisions({ ...later({ [P.ITALIA]: { mob: 4, stat: 5 } }), commander: true }, P.ITALIA).recruitLegion).toBe(false);
    // In 395 Alaric can be offered a command, in Macedonia.
    const s = newGame(1).state;
    s.commander = true;
    beginHistory(s);
    const after = autoTurn(s).state;
    expect(fieldOffers(after, P.MACEDONIA, fieldFoes(after, P.MACEDONIA)[0])).toContain('office');
  });

  it('stops at the first battle of the turn, or at the next turn, for a whole game', () => {
    let s = newGame(3).state, turns = 0;
    while (s.phase !== 'over') {
      const before = s;
      s = autoTurn(s).state;
      expect(s.phase === 'combat' || s.phase === 'over' || s.year === before.year + 5).toBe(true);
      while (s.phase === 'combat') {
        const r = submitCombatTarget(s, foesPresent(s.provinces[s.province])[0]);
        if (!r.ok) throw new Error(r.error);
        s = r.state;
      }
      expect(++turns).toBeLessThan(13);
    }
  });
});
