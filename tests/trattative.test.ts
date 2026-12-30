// Trattative coi barbari (modalità comandante): scelte, prezzi, patti, rischi.
import { describe, expect, it } from 'vitest';
import { advise, adviseRetreat, denounce, openOffers, retreatsFrom, settlePacts, treatyPrice, type Treaty } from '../src/core/diplomacy';
import { evaluateIncome, NO_INCOME_DECISIONS, romanIncome } from '../src/core/economy';
import { continueFrom, newGame, pendingDecision, submitBattle, submitDenounce, submitIncome, submitMovement, submitAbandon, submitBribe, submitTreaty } from '../src/core/engine';
import type { GameEvent } from '../src/core/events';
import { atPeace, duesOf, federateAuxilia, fieldForces, pactWith, revoltRisk } from '../src/core/pacts';
import type { GameState, ProvinceState } from '../src/core/state';
import { evaluateGame } from '../src/core/victory';
import type { FoeId } from '../src/data/foes';
import { EMPTY, P, T, stateWith, tribes } from './helpers';

const tribu = (n: string): FoeId => ({ kind: 'tribe', tribe: T[n] });
const PERSII: FoeId = { kind: 'empire', empire: 'persii' };
/** Solo le province date, in fase di combattimento. */
function scena(o: Record<string, Partial<ProvinceState>>): GameState {
  const s = stateWith(Object.fromEntries(Array.from({ length: 26 }, (_, i) => [i, structuredClone(EMPTY)])));
  for (const [n, v] of Object.entries(o)) Object.assign(s.provinces[P[n]], structuredClone(v));
  return Object.assign(s, { phase: 'combat', province: 0, commander: true });
}
const firma = (s: GameState, t: Treaty) => { const r = submitTreaty(s, t); if (!r.ok) throw new Error(r.error); return r; };
const gallia = (t: Record<string, number>, altro: Partial<ProvinceState> = {}) => continueFrom(scena({ GALLIA: { mob: 4, savings: 30, tribes: tribes(t), ...altro }, ITALIA: { mob: 1 } })).state;

describe('Corrompere il generale', () => {
  const prova = (s: GameState, denari: number, seme: number) => { const r = submitBribe({ ...s, envoyRng: seme }, tribu('PICTI'), denari); if (!r.ok) throw new Error(r.error); return { ...r, dado: r.events.find((e) => e.type === 'bribe')! }; };

  it('1 denaro riesce con 1-2, 2 denari con 1-4; il denaro è perso comunque', () => {
    const s = gallia({ PICTI: 80, SAXONES: 80 }, { savings: 2 });
    for (const [denari, massimo] of [[1, 2], [2, 4]]) {
      let riusciti = 0;
      const usciti = new Set<number>();
      for (let seme = 0; seme < 600; seme++) {
        const { state, dado } = prova(s, denari, seme * 7919);
        usciti.add(dado.roll);
        expect(dado.accepted).toBe(dado.roll <= massimo);
        expect(atPeace(state, P.GALLIA, tribu('PICTI'))).toBe(dado.accepted);
        expect(state.provinces[P.GALLIA].savings).toBe(2 - denari);
        expect(state.rngState).toBe(s.rngState);
        riusciti += Number(dado.accepted);
      }
      expect([...usciti].sort()).toEqual([1, 2, 3, 4, 5, 6]);
      expect(riusciti / 600).toBeCloseTo(massimo / 6, 1);
    }
  });

  it('vale solo per questo turno; se fallisce non si ritenta né si tratta', () => {
    const s = gallia({ PICTI: 80, SAXONES: 80 }, { savings: 2 }), prove = Array.from({ length: 40 }, (_, i) => prova(s, 1, i * 7919));
    const si = prove.find((r) => r.dado.accepted)!.state, no = prove.find((r) => !r.dado.accepted)!.state;
    expect(atPeace({ ...si, year: s.year + 5 }, P.GALLIA, tribu('PICTI'))).toBe(false);
    expect(submitBribe(no, tribu('PICTI'), 1).ok).toBe(false);
    expect(submitTreaty(no, { kind: 'foedus', foe: tribu('PICTI') }).ok).toBe(false);
    expect(submitBribe(no, tribu('SAXONES'), 1).ok).toBe(true);
  });

  it('non si offre a chi può pagare il dazio, né più di quanto si ha', () => {
    expect(submitBribe(gallia({ PICTI: 80 }, { savings: 10 }), tribu('PICTI'), 1).ok).toBe(false);
    expect(submitBribe(gallia({ PICTI: 80 }, { savings: 1 }), tribu('PICTI'), 2).ok).toBe(false);
  });

  it('non si cedono terre se l’entrata non basta per un altro terzo', () => {
    // 200 tribù: l'entrata è zero e il risparmio pure.
    expect(openOffers(gallia({ PICTI: 200 }, { savings: 0 }), P.GALLIA, tribu('PICTI'))).not.toContain('foedus');
    expect(openOffers(gallia({ PICTI: 200 }, { savings: 1 }), P.GALLIA, tribu('PICTI'))).toContain('foedus');
  });
});

describe('Trattative: scelte e prezzi', () => {
  it('ogni popolo ha il suo menu; il prezzo cresce col numero', () => {
    const s = gallia({ HUNNI: 40, VISIGOTHI: 64, SAXONES: 8 }, { persii: 2 });
    expect(openOffers(s, P.GALLIA, tribu('HUNNI'))).toEqual(['annual', 'hire']);
    expect(openOffers(s, P.GALLIA, tribu('VISIGOTHI'))).toEqual(['foedus', 'tribute', 'marriage', 'plunder']);
    expect(openOffers(s, P.GALLIA, PERSII)).toEqual(['tribute', 'annual', 'partition']);
    expect(treatyPrice(s, P.GALLIA, 'tribute', tribu('VISIGOTHI'))).toBe(8);
    expect(treatyPrice(s, P.GALLIA, 'tribute', tribu('SAXONES'))).toBe(3);
    expect(treatyPrice(s, P.GALLIA, 'tribute', PERSII)).toBe(6);
    expect(treatyPrice(s, P.GALLIA, 'pass', tribu('SAXONES'))).toBe(9);
  });

  it('il tributo dura questo turno e il prossimo; chi resta combatte da solo', () => {
    const s = gallia({ PICTI: 16, SAXONES: 40 }), r = firma(s, { kind: 'tribute', foe: tribu('SAXONES') });
    expect(r.state.provinces[P.GALLIA].savings).toBe(25);
    expect(pendingDecision(r.state)).toEqual({ kind: 'battle', province: P.GALLIA });
    expect(fieldForces(r.state, P.GALLIA).tribes).toEqual(tribes({ PICTI: 16 }));
    const dopo = submitBattle(r.state, { ...fieldForces(r.state, P.GALLIA), mob: 3, tribes: tribes({}) }, 'won');
    if (!dopo.ok) throw new Error(dopo.error);
    expect(dopo.state.provinces[P.GALLIA].tribes[T.SAXONES]).toBeGreaterThan(30);
    expect(dopo.state.provinces[P.GALLIA].tribes[T.PICTI]).toBe(0);
    for (const [anno, pace] of [[395, true], [400, true], [405, false]] as const) expect(atPeace({ ...r.state, year: anno }, P.GALLIA, tribu('SAXONES'))).toBe(pace);
  });

  it('con tutti in pace non si combatte e nessuno subisce perdite', () => {
    const r = firma(gallia({ PICTI: 16 }), { kind: 'tribute', foe: tribu('PICTI') });
    expect(r.events.some((e) => e.type === 'battle' && e.report.province === P.GALLIA)).toBe(false);
    expect(r.state.provinces[P.GALLIA].mob).toBe(4);
  });

  it('rifiuta senza denaro, fuori menu e verso province lontane', () => {
    const s = gallia({ PICTI: 80 }, { savings: 9 });
    expect(submitTreaty(s, { kind: 'tribute', foe: tribu('PICTI') }).ok).toBe(false);
    expect(submitTreaty(s, { kind: 'annual', foe: tribu('PICTI') }).ok).toBe(false);
    expect(submitTreaty(s, { kind: 'foedus', foe: tribu('HUNNI') }).ok).toBe(false);
    expect(submitTreaty(gallia({ PICTI: 8 }), { kind: 'pass', foe: tribu('PICTI'), to: P.PERSIA }).ok).toBe(false);
  });

  it('lasciarli passare sposta le tribù; assoldare gli Unni colpisce un altro popolo', () => {
    const via = firma(gallia({ PICTI: 24 }), { kind: 'pass', foe: tribu('PICTI'), to: P.ITALIA });
    expect(via.state.provinces[P.ITALIA].tribes[T.PICTI] + via.state.provinces[P.GALLIA].tribes[T.PICTI]).toBeGreaterThan(20);
    expect(via.state.provinces[P.GALLIA].tribes[T.PICTI]).toBe(0);
    const s = gallia({ HUNNI: 60, PICTI: 50 }), h = firma(s, { kind: 'hire', foe: tribu('HUNNI'), to: P.GALLIA, against: tribu('PICTI') });
    expect(h.state.provinces[P.GALLIA].tribes[T.PICTI]).toBe(30);
    expect(h.state.provinces[P.GALLIA].tribes[T.HUNNI]).toBe(66);
  });
});

describe('Patti ricorrenti', () => {
  const entrate = (pacts: GameState['pacts'], p: Partial<ProvinceState>, seme = 1) => {
    const s = scena({ GALLIA: { mob: 3, ...p }, ITALIA: { mob: 1 } });
    Object.assign(s, { phase: 'income', province: P.GALLIA, year: 400, pacts, envoyRng: seme });
    const events: GameEvent[] = [];
    settlePacts(s, P.GALLIA, events);
    return { s, events };
  };
  const patto = (nome: string, kind: 'foedus' | 'annual', n: number, price = 0) => ({ province: P.GALLIA, foe: tribu(nome), kind, until: 9999, price, size: n });

  it('il foedus prende un terzo dell’entrata e dà ausiliari', () => {
    const { s } = entrate([patto('BURGUNDII', 'foedus', 45)], { tribes: tribes({ BURGUNDII: 45 }) });
    const entrata = romanIncome(s.provinces[P.GALLIA], P.GALLIA), e = evaluateIncome(s, P.GALLIA, NO_INCOME_DECISIONS);
    expect(duesOf(s, P.GALLIA)).toBe(Math.floor(entrata / 3));
    expect(e.ok && e.value.money).toBe(entrata - Math.floor(entrata / 3));
    expect(federateAuxilia(s, P.GALLIA)).toBe(2);
    const r = submitIncome(s, NO_INCOME_DECISIONS);
    expect(r.ok && r.state.provinces[P.GALLIA].aux).toBe(2);
    expect(r.ok && duesOf(r.state, P.GALLIA)).toBe(0);
  });

  it('il tributo unno cresce della metà; se manca il denaro tornano più forti', () => {
    const ok = entrate([patto('HUNNI', 'annual', 40, 8)], { tribes: tribes({ HUNNI: 40 }), savings: 20 });
    expect(pactWith(ok.s, P.GALLIA, tribu('HUNNI'))).toMatchObject({ kind: 'annual', due: 8, price: 12 });
    const no = entrate([patto('HUNNI', 'annual', 40, 90)], { tribes: tribes({ HUNNI: 40 }) });
    expect(no.s.provinces[P.GALLIA].tribes[T.HUNNI]).toBe(50);
    expect(atPeace(no.s, P.GALLIA, tribu('HUNNI'))).toBe(false);
    expect(openOffers(no.s, P.GALLIA, tribu('HUNNI'))).toEqual([]);
  });

  it('la rivolta segue il rischio dichiarato: 5%, Vandali 15%, di più se crescono', () => {
    const conta = (nome: string, n: number, size: number) => {
      let rotti = 0;
      for (let k = 0; k < 2000; k++) rotti += entrate([patto(nome, 'foedus', size)], { tribes: tribes({ [nome]: n }) }, k * 7919).events.length;
      return rotti / 20;
    };
    expect(conta('BURGUNDII', 40, 40)).toBeCloseTo(5, -0.6);
    expect(conta('VANDALI', 40, 40)).toBeCloseTo(15, -0.6);
    const { s } = entrate([patto('ALLEMANI', 'foedus', 40)], { tribes: tribes({ ALLEMANI: 65 }) });
    expect(revoltRisk(s, { ...patto('ALLEMANI', 'foedus', 40), unpaid: true })).toBe(5 + 15 + 4);
  });

  it('i pagamenti non superano mai il denaro della provincia', () => {
    for (let k = 0; k < 300; k++) {
      const { s } = entrate([patto('VANDALI', 'foedus', 30), patto('ALLEMANI', 'foedus', 30), patto('BURGUNDII', 'foedus', 9), patto('HUNNI', 'annual', 30, k % 20)],
        { savings: k % 7, tribes: tribes({ VANDALI: 30 + (k % 40), ALLEMANI: 30, BURGUNDII: 9, HUNNI: 30 }) }, k * 31);
      const e = evaluateIncome(s, P.GALLIA, NO_INCOME_DECISIONS);
      expect(e.ok && e.value.money).toBeGreaterThanOrEqual(0);
    }
  });

  it('i Sassoni assoldati colpiscono Picti e Scoti a ogni turno, e il rischio cresce col tempo', () => {
    const s = gallia({ SAXONES: 30, PICTI: 40 });
    expect(openOffers(gallia({ SAXONES: 30, HUNNI: 40 }), P.GALLIA, tribu('SAXONES'))).not.toContain('swords');
    const r = firma(s, { kind: 'swords', foe: tribu('SAXONES') });
    expect(r.state.provinces[P.GALLIA]).toMatchObject({ savings: 26 });
    expect([r.state.provinces[P.GALLIA].tribes[T.SAXONES], r.state.provinces[P.GALLIA].tribes[T.PICTI]]).toEqual([33, 30]);
    const x = pactWith(r.state, P.GALLIA, tribu('SAXONES'))!;
    expect([395, 400, 405, 420].map((year) => revoltRisk({ ...r.state, year }, x))).toEqual([5, 15, 25, 55]);
    // Il turno dopo: pagati, colpiscono ancora; senza denaro il patto si rompe.
    const paga = entrate([{ ...x, price: 4 }], { savings: 20, tribes: tribes({ SAXONES: 33, SCOTI: 40 }) }, 5);
    expect(paga.events).toMatchObject([{ type: 'swords', destroyed: 11 }]);
    expect(duesOf(paga.s, P.GALLIA)).toBe(4);
    const no = entrate([{ ...x, price: 99 }], { tribes: tribes({ SAXONES: 33, SCOTI: 40 }) }, 5);
    expect(no.events).toMatchObject([{ type: 'pactBroken', why: 'unpaid' }]);
  });

  it('il saccheggio prende il risparmio e metà della prossima entrata', () => {
    const r = firma(gallia({ VANDALI: 40 }), { kind: 'plunder', foe: tribu('VANDALI') });
    expect(r.state.provinces[P.GALLIA].savings).toBe(0);
    const { s } = entrate([pactWith(r.state, P.GALLIA, tribu('VANDALI'))!], { tribes: tribes({ VANDALI: 40 }) });
    expect(duesOf(s, P.GALLIA)).toBe(Math.floor(romanIncome(s.provinces[P.GALLIA], P.GALLIA) / 2));
    expect(atPeace({ ...s, year: 405 }, P.GALLIA, tribu('VANDALI'))).toBe(false);
  });

  it('la spartizione cede la provincia ai Persiani e dà pace ovunque per 5 turni', () => {
    const s = gallia({}, { persii: 5, stat: 1 }), r = firma(s, { kind: 'partition', foe: PERSII, to: P.ITALIA });
    expect(r.state.provinces[P.GALLIA]).toMatchObject({ mob: 0, stat: 0, savings: 0 });
    expect(r.state.provinces[P.ITALIA].mob).toBe(5);
    for (const [year, pace] of [[395, true], [415, true], [420, false]] as const) expect(atPeace({ ...r.state, year }, P.ITALIA, PERSII)).toBe(pace);
    expect(submitTreaty(s, { kind: 'partition', foe: PERSII, to: P.PERSIA }).ok).toBe(false);
  });

  it('un patto rotto dal giocatore rimette il popolo in campo e annulla il pagamento', () => {
    const { s } = entrate([patto('BURGUNDII', 'foedus', 45)], { tribes: tribes({ BURGUNDII: 45 }) }, 3);
    const r = submitDenounce(s, tribu('BURGUNDII'));
    if (!r.ok) throw new Error(r.error);
    expect(duesOf(r.state, P.GALLIA)).toBe(0);
    expect(atPeace(r.state, P.GALLIA, tribu('BURGUNDII'))).toBe(false);
    expect(denounce(r.state, P.GALLIA, tribu('BURGUNDII'), [])).toBe(false);
  });
});

describe('Abbandonare la provincia', () => {
  const lascia = (s: GameState, to: number) => { const r = submitAbandon(s, to); if (!r.ok) throw new Error(r.error); return r; };

  it('legioni mobili e denaro si salvano a fine combattimenti, le statiche si sciolgono', () => {
    // La Hispania (3) viene dopo la Gallia (1): chi si ritira non deve combatterci in questo turno.
    const s = continueFrom(scena({ GALLIA: { mob: 4, stat: 2, savings: 30, tribes: tribes({ PICTI: 90 }) }, HISPANIA: { stat: 1, savings: 5, tribes: tribes({ SCOTI: 9 }) } })).state;
    const r = lascia(s, P.HISPANIA);
    expect(r.state.provinces[P.GALLIA]).toMatchObject({ mob: 0, stat: 0, savings: 0 });
    // Restano: solo il logoramento originale delle province senza Romani.
    expect(r.state.provinces[P.GALLIA].tribes[T.PICTI]).toBeGreaterThanOrEqual(85);
    expect(pendingDecision(r.state)).toEqual({ kind: 'battle', province: P.HISPANIA });
    expect(fieldForces(r.state, P.HISPANIA)).toMatchObject({ mob: 0, stat: 1 });
    const f = submitBattle(r.state, { ...fieldForces(r.state, P.HISPANIA), tribes: tribes({}) }, 'won');
    if (!f.ok) throw new Error(f.error);
    expect(f.state.phase).toBe('income');
    expect(f.state.provinces[P.HISPANIA]).toMatchObject({ mob: 4, savings: 35 });
    expect(f.state.moving.every((m) => m.mob + m.cav + m.aux === 0) && f.state.transfers.every((x) => x === 0)).toBe(true);
    expect(f.events.concat(r.events).filter((e) => e.type === 'abandon')).toHaveLength(1);
  });

  it('se il rifugio cade nel frattempo, chi arriva lo tiene', () => {
    const s = continueFrom(scena({ GALLIA: { mob: 3, tribes: tribes({ PICTI: 90 }) }, HISPANIA: { stat: 1, tribes: tribes({ SCOTI: 60 }) } })).state;
    const r = lascia(s, P.HISPANIA), f = submitBattle(r.state, { ...fieldForces(r.state, P.HISPANIA), stat: 0 }, 'lost');
    if (!f.ok) throw new Error(f.error);
    expect(f.state.phase).not.toBe('over');
    expect(f.state.provinces[P.HISPANIA].mob).toBe(3);
  });

  it('serve una provincia romana confinante, e la modalità comandante', () => {
    const s = gallia({ PICTI: 90 });
    expect(retreatsFrom(s, P.GALLIA)).toEqual([P.ITALIA]);
    expect(submitAbandon(s, P.BRITANNIA).ok).toBe(false);
    expect(submitAbandon(s, P.PERSIA).ok).toBe(false);
    expect(submitAbandon({ ...s, commander: undefined }, P.ITALIA).ok).toBe(false);
  });

  it('il consigliere lo propone solo se non può trattare ed è spacciato', () => {
    expect(adviseRetreat(gallia({ HUNNI: 200 }, { savings: 0 }), P.GALLIA)).toBe(P.ITALIA);
    expect(adviseRetreat(gallia({ HUNNI: 200 }, { savings: 90 }), P.GALLIA)).toBeNull();
    expect(adviseRetreat(gallia({ HUNNI: 2 }, { savings: 0 }), P.GALLIA)).toBeNull();
  });
});

describe('Trattative: punteggio, consigli, modalità originali', () => {
  it('una provincia di soli federati vale tre quarti', () => {
    const s = scena({ GALLIA: { stat: 1, tribes: tribes({ BURGUNDII: 9 }) } });
    expect(evaluateGame(s).score).toBe(12.5);
    s.pacts = [{ province: P.GALLIA, foe: tribu('BURGUNDII'), kind: 'foedus', until: 9999, price: 0, size: 9 }];
    expect(evaluateGame(s).score).toBe(18.75);
    s.provinces[P.GALLIA].persii = 1;
    expect(evaluateGame(s).score).toBe(12.5);
  });

  it('il consigliere combatte se è più forte, tratta se è più debole', () => {
    expect(advise(gallia({ PICTI: 2 }), P.GALLIA)).toBeNull();
    expect(advise(gallia({ PICTI: 90 }), P.GALLIA)).toMatchObject({ kind: 'foedus' });
  });

  it('una partita guidata dal consigliere arriva in fondo e resta valida in JSON', () => {
    let s = newGame(11).state;
    s.commander = true;
    for (let d = pendingDecision(s), n = 0; d; d = pendingDecision(s)) {
      if (++n > 3000) throw new Error('non finisce');
      const t = d.kind === 'battle' ? advise(s, d.province) : null, f = fieldForces(s, d.province);
      const r = d.kind === 'income' ? submitIncome(s, NO_INCOME_DECISIONS) : d.kind === 'movement' ? submitMovement(s, [])
        : t ? submitTreaty(s, t) : submitBattle(s, { ...f, mob: Math.floor(f.mob / 2), tribes: f.tribes.map((x) => Math.floor(x / 2)) }, 'draw');
      if (!r.ok) throw new Error(r.error);
      s = JSON.parse(JSON.stringify(r.state));
      for (const p of s.provinces) expect([p.savings, p.mob, p.stat, p.aux, ...p.tribes].every((x) => Number.isInteger(x) && x >= 0)).toBe(true);
    }
    expect(s.phase).toBe('over');
  });

  it('fuori dalla modalità comandante non si tratta', () => {
    const s = scena({ GALLIA: { mob: 2, savings: 9, tribes: tribes({ PICTI: 9, SCOTI: 9 }) } });
    delete s.commander;
    expect(submitTreaty(continueFrom(s).state, { kind: 'tribute', foe: tribu('PICTI') }).ok).toBe(false);
  });
});
