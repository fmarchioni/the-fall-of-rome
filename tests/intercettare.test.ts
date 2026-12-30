// Commander mode, rule R-32: newcomers met in the open (src/core/intercept.ts), and catapults against towers.
import { describe, expect, it } from 'vitest';
import { battagliaDiCampagna, esitoCampagna, affidaAiLegati, pesoSortita, schieramento } from '../src/battaglia/campagna';
import { batti, colpisciOpera, passo } from '../src/battaglia/sim';
import { beginHistory } from '../src/core/assaults';
import { NO_INCOME_DECISIONS } from '../src/core/economy';
import { newGame, submitBattle, submitIncome, submitIntercept, submitMovement, type StepResult } from '../src/core/engine';
import { canIntercept, maxSally, sallyForces } from '../src/core/intercept';
import { fieldForces } from '../src/core/pacts';
import { queueRng } from '../src/core/random';
import { isRoman, type GameState } from '../src/core/state';

const ok = (r: StepResult): GameState => { if (!r.ok) throw new Error(r.error); return r.state; };
const none = new Array(11).fill(0);
/** The first battle of a historical game: the Visigoths come into a province that had nobody. */
function first(before: (s: GameState) => void = () => {}): GameState {
  let s = newGame(5).state;
  s.commander = true;
  beginHistory(s);
  before(s);
  while (s.phase === 'income') s = ok(submitIncome(s, { ...NO_INCOME_DECISIONS, convert: s.provinces[s.province].mob > 2 ? 2 : 0, transfers: [] }));
  while (s.phase === 'movement') s = ok(submitMovement(s, []));
  return s;
}
const won = (s: GameState) => ok(submitBattle(s, { ...fieldForces(s, s.province), tribes: none, armenii: 0, persii: 0 }, 'won'));

describe('meeting the enemies in the open', () => {
  it('is offered where no enemy stood before, with everybody but the static legions', () => {
    const s = first(), L = s.province, p = s.provinces[L];
    expect(s.phase).toBe('combat');
    expect(p.stat).toBeGreaterThan(0);
    expect(canIntercept(s, L)).toBe(true);
    expect(maxSally(s, L)).toEqual({ mob: p.mob, cav: p.cav, aux: p.aux });
    expect(sallyForces(s, L, { mob: 1, cav: 0, aux: 0 })).toMatchObject({ mob: 1, stat: 0, cav: 0, aux: 0 });
    // Without static legions one mobile stays on guard.
    p.stat = 0;
    expect(maxSally(s, L).mob).toBe(p.mob - 1);
    expect(canIntercept({ ...s, commander: undefined }, L)).toBe(false);
  });

  it('is not offered where the enemy already was', () => {
    const L = first().province;
    const s = first((g) => { g.provinces[L].tribes[4] = 3; });
    expect(s.province).toBe(L);
    expect(canIntercept(s, L)).toBe(false);
    expect(submitIntercept(s, { mob: 1, cav: 0, aux: 0 }, sallyForces(s, L, { mob: 1, cav: 0, aux: 0 }), 'draw').ok).toBe(false);
  });

  it('a defeat costs the troops sent, never the province; next turn it can only be defended', () => {
    let s = first();
    const L = s.province, p = s.provinces[L], sent = maxSally(s, L), field = sallyForces(s, L, sent);
    s = ok(submitIntercept(s, sent, { ...field, mob: 0, cav: 0, aux: 0, tribes: p.tribes.map((n) => Math.round(n / 2)) }, 'lost', { rng: { next: () => 0.99 } }));
    expect(s.province).not.toBe(L);
    expect(s.provinces[L]).toMatchObject({ mob: p.mob - sent.mob, stat: p.stat });
    expect(isRoman(s.provinces[L])).toBe(true);
    expect(s.provinces[L].tribes).toEqual(p.tribes.map((n) => Math.round(n / 2)));
    while (s.phase === 'combat') s = won(s);
    while (s.phase === 'income') s = ok(submitIncome(s, { ...NO_INCOME_DECISIONS, transfers: [] }));
    expect(s.open).not.toContain(L);
  });

  it('the winners go on against the fort as often as the share of them still standing', () => {
    const s = first((g) => g), L = s.province, p = s.provinces[L], sent = maxSally(s, L);
    s.provinces[L].tribes = p.tribes.map((n) => (n ? 20 : 0));
    const field = sallyForces(s, L, sent), half = { ...field, mob: 0, cav: 0, aux: 0, tribes: field.tribes.map((n) => n / 2) };
    const go = (roll: number, after = half, result: 'lost' | 'draw' = 'lost') => { const r = submitIntercept(s, sent, after, result, { rng: queueRng([roll, ...new Array(500).fill(0.5)]) }); if (!r.ok) throw new Error(r.error); return r; };
    const on = go(0.49), off = go(0.51);
    expect(on.events).toContainEqual({ type: 'pursuit', province: L, left: 0.5, attack: true });
    expect(on.state).toMatchObject({ phase: 'combat', province: L });
    expect(canIntercept(on.state, L)).toBe(false); // now the fort
    expect(fieldForces(on.state, L)).toMatchObject({ mob: p.mob - sent.mob, stat: p.stat });
    expect(off.events).toContainEqual({ type: 'pursuit', province: L, left: 0.5, attack: false });
    expect(off.state.province).not.toBe(L);
    // Nobody hurt: they always go on. At nightfall nobody has won.
    expect(go(0.999, { ...half, tribes: field.tribes }).state.province).toBe(L);
    expect(go(0, half, 'draw').state.province).not.toBe(L);
  });

  it('a victory leaves the province free: the next newcomers can be met again', () => {
    let s = first();
    const L = s.province, sent = maxSally(s, L), field = sallyForces(s, L, sent);
    s = ok(submitIntercept(s, sent, { ...field, tribes: none, armenii: 0, persii: 0 }, 'won'));
    while (s.phase === 'combat') s = won(s);
    while (s.phase === 'income') s = ok(submitIncome(s, { ...NO_INCOME_DECISIONS, transfers: [] }));
    expect(s.open).toContain(L);
  });

  it('refuses troops that are not there', () => {
    const s = first(), most = maxSally(s, s.province), field = sallyForces(s, s.province, most);
    for (const bad of [{ mob: 0, cav: 0, aux: 0 }, { ...most, mob: most.mob + 1 }, { ...most, mob: -1 }, { ...most, mob: 0.5 }]) expect(submitIntercept(s, bad, field, 'draw').ok).toBe(false);
    expect(submitIntercept(s, most, { ...field, stat: 1 }, 'draw').ok).toBe(false);
  });

  it('is fought in the open, against as many enemies as at the walls', () => {
    const f = { mob: 6, stat: 0, cav: 1, aux: 2, tribes: none.map((_, t) => (t === 4 ? 12 : 0)), armenii: 0, persii: 0 };
    const out = schieramento(f, 3, 1, false, true).prep, even = schieramento(f, 3).prep;
    expect(out.scenario).toBe('campo');
    expect(out.nemici).toBeGreaterThan(even.nemici);
    expect(pesoSortita(out.schiere)).toBeLessThan(0.9);
    const b = battagliaDiCampagna(f, 3, 1, false, true);
    affidaAiLegati(b);
    expect(esitoCampagna(b, f).dopo.stat).toBe(0);
  });
});

describe('catapults against the towers of a fort', () => {
  it('bring a tower down, and its archer shoots no more', () => {
    const f = { mob: 8, stat: 0, cav: 1, aux: 2, tribes: none.map((_, t) => (t === 0 ? 9 : 0)), armenii: 0, persii: 0 };
    const b = battagliaDiCampagna(f, 3, 1, true);
    const k = b.torri.findIndex((t) => batti(b, 'romani', 'macchine', { che: 'torre', k: b.torri.indexOf(t) }));
    expect(k).toBeGreaterThanOrEqual(0);
    const start = b.torri[k].hp;
    let fallen = false;
    for (let i = 0; i < 20 * 200 && b.torri[k].hp > 0 && !b.esito; i++) { passo(b); fallen ||= b.eventi.some((e) => e.tipo === 'crollo'); b.eventi.length = 0; }
    expect(b.torri[k].hp).toBeLessThan(start);
    if (b.torri[k].hp > 0) colpisciOpera(b, { che: 'torre', k }, 9999);
    const last = b.torri[k].tiraDa;
    for (let i = 0; i < 400; i++) passo(b);
    expect(b.torri[k].giuA).toBeDefined();
    expect(b.torri[k].tiraDa).toBe(last);
  });
});
