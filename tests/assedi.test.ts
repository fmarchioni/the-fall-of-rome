// Commander mode: entering a land of the barbarians (RULE R-31), and who leads the assault.
import { describe, expect, it } from 'vitest';
import { battagliaDeiLegati, esitoCampagna, battagliaDiCampagna, cronaca, schieramento } from '../src/battaglia/campagna';
import { newGame, submitBattle, submitIncome, submitMovement } from '../src/core/engine';
import { NO_INCOME_DECISIONS } from '../src/core/economy';
import { besieging, isRoman, type GameState } from '../src/core/state';
import { PROVINCES } from '../src/data/provinces';

const at = (n: string) => PROVINCES.findIndex((p) => p.name === n), FROM = at('BRITANNIA'), TO = at('HIBERNIA');
/** Fourteen legions cross to Hibernia; everybody else stays, and no Roman province has enemies. */
function crossed(commander = true): GameState {
  let s = newGame(5).state;
  s.commander = commander || undefined;
  s.provinces.forEach((p) => { if (isRoman(p)) p.tribes = p.tribes.map(() => 0); });
  Object.assign(s.provinces[FROM], { mob: 14, savings: 60 });
  s.provinces[TO].tribes = s.provinces[TO].tribes.map((_, t) => (t === 0 ? 6 : 0));
  const go = (r: ReturnType<typeof submitIncome>) => { if (!r.ok) throw new Error(r.error); s = r.state; };
  while (s.phase === 'income') go(submitIncome(s, { ...NO_INCOME_DECISIONS, transfers: [] }));
  while (s.phase === 'movement') go(submitMovement(s, s.province === FROM ? [{ to: TO, mob: 12, cav: 0, aux: 0 }] : []));
  while (s.commander && s.phase === 'combat' && s.province !== TO) {
    const p = s.provinces[s.province];
    go(submitBattle(s, { mob: p.mob, stat: p.stat, cav: p.cav, aux: p.aux, tribes: p.tribes.map(() => 0), armenii: 0, persii: 0 }, 'won'));
  }
  return s;
}

describe('assault on a barbarian land', () => {
  it('finds the enemies in their fort, and remembers where the legions came from', () => {
    const s = crossed();
    expect(s.province).toBe(TO);
    expect(besieging(s, TO)).toBe(true);
    expect(s.siegeFrom![TO]).toEqual([FROM]);
    expect(besieging(s, FROM)).toBe(false);
    s.provinces[TO].stat = 1; // a garrison means the city is ours
    expect(besieging(s, TO)).toBe(false);
  });

  it('a victory ends the siege; the other modes do not know it', () => {
    const s = crossed(), { after, result } = battagliaDeiLegati(s);
    expect(result).toBe('won');
    const r = submitBattle(s, after, result);
    if (!r.ok) throw new Error(r.error);
    let next = r.state;
    while (next.phase === 'combat') {
      const p = next.provinces[next.province], b = submitBattle(next, { mob: p.mob, stat: p.stat, cav: p.cav, aux: p.aux, tribes: p.tribes.map(() => 0), armenii: 0, persii: 0 }, 'won');
      if (!b.ok) throw new Error(b.error);
      next = b.state;
    }
    expect(next.sieges ?? []).not.toContain(TO);
    expect(isRoman(next.provinces[TO])).toBe(true);
    expect(crossed(false).sieges).toBeUndefined();
  });

  it('the catapults are not soldiers: neither in the bars nor in the losses', () => {
    const before = { mob: 7, stat: 0, cav: 1, aux: 2, tribes: new Array(11).fill(0), armenii: 0, persii: 0 };
    before.tribes[0] = 5;
    expect(schieramento(before, 3, 1, true).prep.scenario).toBe('conquista');
    const b = battagliaDiCampagna(before, 3, 1, true), { schiere } = cronaca(b);
    expect(schiere.map((x) => x.chi).sort()).toEqual(['aux', 'cav', 'mob', 'scoti']);
    expect(schiere.filter((x) => x.lato === 'romani').reduce((n, x) => n + x.iniziali, 0)).toBe(b.comandi.romani.iniziali);
    expect(esitoCampagna(b, before).dopo.mob).toBeLessThanOrEqual(7);
  });
});
