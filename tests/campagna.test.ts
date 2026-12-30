// Modalità comandante: il ponte fra campagna e battaglia sul campo.
import { describe, expect, it } from 'vitest';
import { affidaAiLegati, battagliaDiCampagna, esitoCampagna, livelloVittoria, probabilitaVittoria, schieramento } from '../src/battaglia/campagna';
import { forcesSnapshot } from '../src/core/combat';
import { continueFrom, newGame, pendingDecision, submitBattle, submitCombatTarget, submitIncome, submitMovement } from '../src/core/engine';
import type { ForcesSnapshot } from '../src/core/events';
import { NO_INCOME_DECISIONS } from '../src/core/economy';
import type { GameState } from '../src/core/state';
import { EMPTY, P, stateWith, tribes } from './helpers';

const forze = (f: Partial<ForcesSnapshot>): ForcesSnapshot => ({ mob: 0, stat: 0, cav: 0, aux: 0, tribes: tribes({}), armenii: 0, persii: 0, ...f });
/** Stato in fase di combattimento, con forze date in due province. */
function inBattaglia(commander: boolean): GameState {
  const s = stateWith(Object.fromEntries(Array.from({ length: 26 }, (_, i) => [i, EMPTY])));
  Object.assign(s.provinces[P.GALLIA], { mob: 6, aux: 2, tribes: tribes({ SAXONES: 10, PICTI: 4 }) });
  Object.assign(s.provinces[P.DACIA], { stat: 3, tribes: tribes({ HUNNI: 6 }) });
  s.phase = 'combat';
  s.province = 0;
  if (commander) s.commander = true;
  return continueFrom(s).state;
}

describe('Motore in modalità comandante', () => {
  it('si ferma a ogni battaglia, anche con un solo nemico o con sole statiche', () => {
    let s = inBattaglia(true);
    expect(pendingDecision(s)).toEqual({ kind: 'battle', province: P.GALLIA });
    const r = submitBattle(s, { ...forcesSnapshot(s.provinces[P.GALLIA]), mob: 4, tribes: tribes({}) }, 'won');
    if (!r.ok) throw new Error(r.error);
    expect(r.state.provinces[P.GALLIA]).toMatchObject({ mob: 4, aux: 2, tribes: tribes({}) });
    expect(pendingDecision(r.state)).toEqual({ kind: 'battle', province: P.DACIA });
    expect(r.state.rngState).not.toBe(s.rngState);
    expect(s.provinces[P.GALLIA].mob).toBe(6);
  });

  it('segnala la provincia perduta e rifiuta esiti impossibili', () => {
    const s = inBattaglia(true), ora = forcesSnapshot(s.provinces[P.GALLIA]);
    const persa = submitBattle(s, { ...ora, mob: 0, aux: 0 }, 'lost');
    expect(persa.ok && persa.events.some((e) => e.type === 'provinceLost' && e.province === P.GALLIA)).toBe(true);
    for (const falso of [{ mob: 7 }, { mob: -1 }, { mob: 1.5 }, { mob: NaN }, { tribes: tribes({ HUNNI: 1 }) }]) expect(submitBattle(s, { ...ora, ...falso }, 'won').ok).toBe(false);
    expect(submitCombatTarget(s, { kind: 'tribe', tribe: 3 }).ok).toBe(false);
  });

  it('le altre modalità non cambiano: la battaglia comandata è rifiutata', () => {
    const s = inBattaglia(false);
    expect(pendingDecision(s)?.kind).toBe('combatTarget');
    expect(submitBattle(s, forcesSnapshot(s.provinces[s.province]), 'won').ok).toBe(false);
  });
});

describe('Dalle legioni ai soldati e ritorno', () => {
  it('fortino con le statiche, campo aperto senza; ogni forza presente è schierata', () => {
    expect(schieramento(forze({ stat: 2, mob: 3, tribes: tribes({ PICTI: 5 }) }), 1).prep.scenario).toBe('fortino');
    const p = schieramento(forze({ mob: 30, cav: 1, tribes: tribes({ PICTI: 90, HUNNI: 1 }), persii: 2 }), 1).prep;
    expect(p.scenario).toBe('campo');
    expect(p.schiere!.map((x) => x[0]).sort()).toEqual(['hunni', 'persii', 'picti']);
    expect(p.romani.cav).toBeGreaterThan(0);
  });

  it('non supera lo spazio in campo nemmeno con forze enormi', () => {
    for (const f of [forze({ mob: 1, tribes: tribes({ HUNNI: 300, VANDALI: 200 }) }), forze({ mob: 60, stat: 40, tribes: tribes({ SCOTI: 1 }) })]) {
      const p = schieramento(f, 1).prep;
      expect(p.nemici).toBeLessThanOrEqual(115);
      expect(Object.values(p.romani).reduce((a, n) => a + n, 0)).toBeLessThanOrEqual(48);
    }
  });

  it('i caduti diventano perdite in proporzione; la vittoria libera la provincia', () => {
    const prima = forze({ mob: 6, tribes: tribes({ PICTI: 12 }) }), b = battagliaDiCampagna(prima, 3);
    expect(esitoCampagna(b, prima).dopo).toEqual(prima);
    const legionari = b.omini.filter((o) => o.lato === 'romani');
    legionari.slice(0, legionari.length / 2).forEach((o) => { o.azione = 'morto'; });
    b.esito = 'sconfitta'; // dei 3 scampati, l'inseguimento ne lascia uno
    expect(esitoCampagna(b, prima)).toMatchObject({ esito: 'lost', dopo: { mob: 1, tribes: prima.tribes } });
    b.esito = 'vittoria';
    expect(esitoCampagna(b, prima)).toMatchObject({ esito: 'won', dopo: { mob: 3, tribes: tribes({}) } });
  });

  it('forze soverchianti vincono, e la stessa battaglia finisce sempre uguale', () => {
    const gioca = (f: ForcesSnapshot) => { const b = battagliaDiCampagna(f, 9); affidaAiLegati(b); return esitoCampagna(b, f); };
    const forte = forze({ mob: 10, cav: 3, aux: 4, tribes: tribes({ SAXONES: 4 }) });
    expect(gioca(forte).esito).toBe('won');
    expect(gioca(forte)).toEqual(gioca(forte));
    expect(gioca(forze({ mob: 1, tribes: tribes({ HUNNI: 80 }) })).esito).toBe('lost');
  });

  it('la probabilità di vittoria si dice in cinque livelli, più bassi contro i popoli più duri e davanti a un fortino', () => {
    expect([0, 9, 10, 35, 65, 90, 100].map(livelloVittoria)).toEqual(['Minima', 'Minima', 'Bassa', 'Media', 'Alta', 'Molto alta', 'Molto alta']);
    const contro = (popolo: string, dove: 'campo' | 'fortino' | 'conquista' = 'campo') => livelloVittoria(probabilitaVittoria(1.2, dove, [[popolo, 50]]));
    expect([contro('picti'), contro('persii'), contro('picti', 'fortino'), contro('picti', 'conquista'), contro('persii', 'conquista')]).toEqual(['Alta', 'Media', 'Molto alta', 'Bassa', 'Minima']);
  });

  it('un turno intero arriva in fondo con i legati', () => {
    let s = newGame(5).state;
    s.commander = true;
    for (let d = pendingDecision(s); d && s.year === 395; d = pendingDecision(s)) {
      const prima = forcesSnapshot(s.provinces[d.province]);
      let r;
      if (d.kind === 'income') r = submitIncome(s, NO_INCOME_DECISIONS);
      else if (d.kind === 'movement') r = submitMovement(s, []);
      else {
        const b = battagliaDiCampagna(prima, s.rngState);
        affidaAiLegati(b);
        const e = esitoCampagna(b, prima);
        r = submitBattle(s, e.dopo, e.esito);
      }
      if (!r.ok) throw new Error(r.error);
      s = r.state;
    }
    expect(s.year).toBe(400);
  });
});
