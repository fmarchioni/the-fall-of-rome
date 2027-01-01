import { describe, expect, it } from 'vitest';
import { newGame, submitBattle } from '../src/core/engine';
import { fieldForces } from '../src/core/pacts';
import { GENERALS, generalOf, LED_STRENGTH, ledByPlayer } from '../src/data/generals';
import { ASSAULTS, HISTORY } from '../src/data/history';
import { INITIAL_ROMAN_PROVINCES } from '../src/data/provinces';
import { affidaAiLegati, battagliaDeiLegati, battagliaDiCampagna, esitoCampagna } from '../src/battaglia/campagna';
import { RITRATTI } from '../src/ui/ritratti';

describe('generals', () => {
  it('one general with his portrait for each province that starts Roman', () => {
    expect(GENERALS).toHaveLength(INITIAL_ROMAN_PROVINCES);
    expect(Object.keys(RITRATTI).map(Number)).toEqual(GENERALS.map((_, i) => i));
  });

  it('the names follow the years, and no one is in two provinces at once', () => {
    expect([395, 405, 410, 430, 450, 455, 475].map((y) => generalOf(0, y))).toEqual(['Flavio Stilicone', 'Flavio Stilicone', 'Flavio Costanzo', 'Flavio Ezio', 'Flavio Ezio', 'Ricimero', 'Flavio Oreste']);
    expect(generalOf(18, 400)).toBeUndefined();
    for (const l of GENERALS) expect(l.map(([y]) => y)).toEqual([...new Set(l.map(([y]) => y))].sort((a, b) => a - b));
    for (let y = 395; y <= 475; y += 5) { const now = GENERALS.map((_, p) => generalOf(p, y)); expect(new Set(now).size).toBe(now.length); }
  });

  it('no general also leads the enemies', () => {
    const foes = JSON.stringify([ASSAULTS, HISTORY]);
    expect(GENERALS.flat().map(([, name]) => name).filter((name) => foes.includes(`"${name}"`))).toEqual([]);
  });

  it('the player leads the chosen provinces only; all of them in older saves', () => {
    expect([0, 1, 18].map((p) => ledByPlayer([1, 4], p))).toEqual([false, true, false]);
    expect(ledByPlayer(undefined, 7)).toBe(true);
  });

  it('a battle of the legates is repeatable and accepted by the engine', () => {
    const { state } = newGame(5);
    state.commander = true;
    state.phase = 'combat';
    state.province = 1;
    Object.assign(state.provinces[1], { mob: 3, stat: 2 });
    state.provinces[1].tribes[4] = 20;
    const before = fieldForces(state, 1);
    const one = battagliaDeiLegati(state);
    expect(battagliaDeiLegati(state)).toEqual(one);
    expect(one.after.mob).toBeLessThanOrEqual(before.mob);
    const r = submitBattle(state, one.after, one.result);
    expect(r.ok).toBe(true);
  });

  it('a chosen general adds a tenth to the strength: more victories in even battles', () => {
    const before = { mob: 6, stat: 0, cav: 0, aux: 0, tribes: new Array(11).fill(0), armenii: 0, persii: 0 };
    before.tribes[4] = 14;
    const won = (strength?: number) => Array.from({ length: 14 }, (_, i) => {
      const b = battagliaDiCampagna(before, i * 977 + 5, strength);
      affidaAiLegati(b);
      return esitoCampagna(b, before).esito === 'won';
    }).filter(Boolean).length;
    expect(LED_STRENGTH).toBe(1.1);
    expect(won(LED_STRENGTH)).toBeGreaterThan(won());
  });
});
