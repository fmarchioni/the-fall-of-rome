// Campagne intere giocate dal computer, per confrontare la modalità comandante con il
// combattimento originale, e le politiche con i barbari sugli stessi semi:
//   npx vite-node tools/aoe/campagna.ts [partite] [modo] [primo seme]
// Modi: classica (regole originali); legati (combatti sempre); inerte (senza ordini);
//   paga (tributo sempre), foedus (foedus sempre, se no tributo), passa (mandali via, se no tributo),
//   gli stessi con un + (paga+ ...) trattano solo quando sono in svantaggio;
//   lascia (combatte, ma abbandona la provincia quando è spacciato);
//   consiglio (quello che direbbe il consigliere: tratta solo se è in svantaggio).
import { affidaAiLegati, battagliaDiCampagna, esitoCampagna } from '../../src/battaglia/campagna';
import { passo } from '../../src/battaglia/sim';
import { campione, pescata } from './pescata';
import { foesPresent } from '../../src/core/combat';
import { FIGHT_ABOVE, HOPELESS, advise, adviseRetreat, fieldRatio, openOffers, retreatsFrom, treatyError, treatyPrice, tributeFor, type Treaty, type TreatyKind } from '../../src/core/diplomacy';
import { evaluateIncome } from '../../src/core/economy';
import { newGame, pendingDecision, submitBattle, submitCombatTarget, submitIncome, submitMovement, submitAbandon, submitTreaty } from '../../src/core/engine';
import { fieldFoes, fieldForces, foeCount } from '../../src/core/pacts';
import { PROVINCES } from '../../src/data/provinces';
import { isRoman, type GameState } from '../../src/core/state';
import { quickIncomeDecisions } from '../../src/ui/quickMode';

const N = Number(process.argv[2] ?? 3), scelto = process.argv[3] ?? 'legati', modo = scelto.replace('+', ''), soloDeboli = scelto.endsWith('+') || modo === 'consiglio', primo = Number(process.argv[4] ?? 1);
const TRATTA = ['paga', 'foedus', 'passa', 'consiglio', 'sassoni', 'sacco', 'spartizione'].includes(modo);
const ORDINE: Record<string, TreatyKind[]> = { paga: ['tribute', 'annual', 'marriage'], foedus: ['foedus', 'marriage', 'annual', 'tribute'], passa: ['pass', 'tribute', 'annual'],
  // le novità, poi il foedus: si confrontano con foedus
  sassoni: ['swords', 'foedus', 'marriage', 'annual', 'tribute'], sacco: ['plunder', 'foedus', 'marriage', 'annual', 'tribute'], spartizione: ['partition', 'foedus', 'marriage', 'annual', 'tribute'] };
/** Chi tratta tiene da parte il denaro per i popoli presenti, rinunciando alle truppe extra. */
function entrate(s: GameState, L: number) {
  const d = quickIncomeDecisions(s, L);
  if (!TRATTA) return d;
  if (soloDeboli && fieldRatio(s, L) >= FIGHT_ABOVE) return d;
  const p = s.provinces[L];
  const serve = fieldFoes(s, L).reduce((n, f) => n + (ORDINE[modo]?.includes('foedus') && openOffers(s, L, f).includes('foedus') ? 0 : Math.ceil(tributeFor(f, foeCount(p, f)) * (modo === 'passa' ? 3.1 : 1.1))), 0);
  const basta = () => { const e = evaluateIncome(s, L, d); return e.ok && e.value.savings >= serve; };
  while (!basta() && d.auxilia) d.auxilia--;
  while (!basta() && d.cavalry) d.cavalry--;
  if (!basta()) d.recruitLegion = false;
  return d;
}
function tratta(s: GameState): Treaty | null {
  const L = s.province;
  if (modo === 'consiglio') return advise(s, L);
  if (soloDeboli && fieldRatio(s, L) >= FIGHT_ABOVE) return null;
  for (const foe of fieldFoes(s, L)) for (const kind of ORDINE[modo]) {
    if (!openOffers(s, L, foe).includes(kind) || treatyPrice(s, L, kind, foe) > s.provinces[L].savings) continue;
    const vicini = PROVINCES[L].neighbours, t: Treaty = { kind, foe, to: kind === 'pass' ? vicini.find((n) => !isRoman(s.provinces[n])) ?? vicini[0] : kind === 'partition' ? retreatsFrom(s, L)[0] : undefined };
    if (!treatyError(s, L, t)) return t;
  }
  return null;
}
const patti: Record<string, number> = {};
/** vittorie per rapporto di forze: scenario → fascia → [vinte, totale, perdite romane] */
const fasce: Record<string, number[]> = {};
const righe: number[][] = [];
const esiti: Record<string, number> = {};
let secondi = 0, quante = 0;
for (let g = primo; g < primo + N; g++) {
  let { state } = newGame(g);
  if (modo !== 'classica') state.commander = true;
  const province: number[] = [];
  for (let d = pendingDecision(state); d; d = pendingDecision(state)) {
    const anno = state.year;
    let r: any;
    if (d.kind === 'income') r = submitIncome(state, entrate(state, d.province));
    else if (d.kind === 'movement') r = submitMovement(state, []); // nessuno spostamento
    else if (d.kind === 'combatTarget') r = submitCombatTarget(state, foesPresent(state.provinces[d.province])[0]);
    else if (TRATTA && (r = tratta(state))) {
      patti[r.kind] = (patti[r.kind] ?? 0) + 1;
      r = submitTreaty(state, r);
    } else if ((modo === 'lascia' && fieldRatio(state, d.province) < HOPELESS || modo === 'consiglio') && (r = adviseRetreat({ ...state, provinces: state.provinces }, d.province)) !== null) {
      patti.abbandono = (patti.abbandono ?? 0) + 1;
      r = submitAbandon(state, r);
    } else {
      const rapp = fieldRatio(state, d.province);
      const prima = fieldForces(state, d.province);
      if (campione) {
        const e = pescata(prima, rapp);
        quante++;
        esiti[e.esito] = (esiti[e.esito] ?? 0) + 1;
        state = (submitBattle(state, e.dopo, e.esito) as any).state;
        if (state.year !== anno || state.phase === 'over') province.push(state.provinces.filter(isRoman).length);
        continue;
      }
      const b = battagliaDiCampagna(prima, state.rngState);
      if (modo === 'legati') affidaAiLegati(b);
      else while (!b.esito) { passo(b); b.eventi.length = 0; }
      const e = esitoCampagna(b, prima);
      esiti[e.esito] = (esiti[e.esito] ?? 0) + 1;
      const f = (fasce[`${b.scenario} ${[0.2, 0.35, 0.5, 0.7, 0.9, 1.2, 1.6, 2.5, 99].find((x) => rapp < x)}`] ??= [0, 0, 0]);
      f[0] += e.esito === 'won' ? 1 : 0; f[1]++; f[2] += 1 - b.comandi.romani.vivi / b.comandi.romani.iniziali;
      secondi += b.t; quante++;
      r = submitBattle(state, e.dopo, e.esito);
    }
    if (!r.ok) throw new Error(r.error);
    state = r.state;
    if (state.year !== anno || state.phase === 'over') province.push(state.provinces.filter(isRoman).length);
  }
  righe.push([state.result!.score, ...province]);
}
const media = (i: number) => { const v = righe.map((r) => r[i] ?? 0); return (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1); };
console.log(`${scelto} semi ${primo}-${primo + N - 1}: punteggio ${media(0)} ${N <= 10 ? `[${righe.map((r) => r[0]).join(' ')}]` : ''} province per turno ${Array.from({ length: 12 }, (_, i) => media(i + 1)).join(' ')}`);
if (quante) console.log(`  battaglie a partita ${(quante / N).toFixed(0)}, durata media ${(secondi / quante).toFixed(0)}s, esiti ${JSON.stringify(esiti)}`);
if (TRATTA || patti.abbandono) console.log('  patti', JSON.stringify(patti));
if (process.env.FASCE) console.log('FASCE', JSON.stringify(fasce));
