// Partite intere come le gioca chi usa "Auto" e le scelte del pannello delle trattative, battaglie ai legati:
//   npx vite-node tools/aoe/partite.ts [partite] [politica] [primo seme]
// Se i legati vincono almeno 6 volte su 10 si combatte. Se no, popolo per popolo dal più forte:
//   corrompi  dazio, se no corruzione con 2 denari, se no terre, se no corruzione con 1
//   terre     dazio, se no terre, se no corruzione
//   senza     dazio, se no terre (com'era prima della corruzione)
//   guerra    combatte sempre
// Chi resta spacciato e ha legioni mobili abbandona la provincia. Una riga JSON per partita.
// CONQUISTA=1.5: le legioni mobili entrano nelle terre dei barbari quando valgono almeno tanto (conquiste.ts).
// OBIETTIVO=HIBERNIA: le province accanto si preparano solo a prendere quella terra.
// SORTITA=60: chi può intercetta in campo aperto con tutte le forze mobili, se vince almeno 60 volte su 100. SORTITA=uno: manda
// sempre una sola unità, per vedere se conviene come trucco.
// ODOACRE=terre: accetta di cedergli un terzo dell'Italia nel 476 (senza, rifiuta come Oreste).
// RIPARAZIONI=0: quanti denari costa un portone sfondato (R-35); senza, quelli del gioco.
// STORIA=0: senza la taratura storica. PROVA='{"engaged":0.3}': altri valori di HISTORY (src/data/history.ts).
// STATO=src/theend/esempio.json: scrive lo stato finale (con una partita sola), per theend.html.
// CAMPIONE=tools/aoe/out/campione.txt: battaglie pescate, centinaia di partite in un minuto (per tarare).
import { writeFileSync } from 'node:fs';
import { affidaAiLegati, battagliaDiCampagna, esitoCampagna, pesoSortita, portoneSfondato, probabilitaVittoria, schieramento } from '../../src/battaglia/campagna';
import { beginHistory } from '../../src/core/assaults';
import { HOPELESS, bribesFor, evenFor, fieldRatio, retreatsFrom, termsFor } from '../../src/core/diplomacy';
import { REPAIRS } from '../../src/core/economy';
import { newGame, submitAbandon, submitBattle, submitBribe, submitIntercept, submitTreaty, type StepResult } from '../../src/core/engine';
import type { GameEvent } from '../../src/core/events';
import { canIntercept, maxSally, sallyForces } from '../../src/core/intercept';
import { conquiste, preparativi } from './conquiste';
import { fieldFoes, fieldForces, foeCount } from '../../src/core/pacts';
import { besieging, hostilePresence, isRoman, type GameState } from '../../src/core/state';
import { TRIBES } from '../../src/data/foes';
import { HISTORY } from '../../src/data/history';
import { PROVINCES } from '../../src/data/provinces';
import { autoTurn } from '../../src/ui/autoTurn';
import { fieldOffers } from '../../src/ui/treaties';
import { campione, pescata } from './pescata';

if (process.env.PROVA) Object.assign(HISTORY, JSON.parse(process.env.PROVA));
if (process.env.RIPARAZIONI) REPAIRS.gate = Number(process.env.RIPARAZIONI);
const N = Number(process.argv[2] ?? 5), politica = process.argv[3] ?? 'corrompi', primo = Number(process.argv[4] ?? 1);

function mossa(s: GameState, conta: Record<string, number>): StepResult {
  const L = s.province, p = s.provinces[L], segna = (k: string) => { conta[k] = (conta[k] ?? 0) + 1; };
  const rapporto = fieldRatio(s, L);
  if (process.env.SORTITA && canIntercept(s, L)) {
    const tutti = maxSally(s, L), uno = process.env.SORTITA === 'uno';
    const manda = !uno ? tutti : tutti.aux ? { mob: 0, cav: 0, aux: 1 } : tutti.mob ? { mob: 1, cav: 0, aux: 0 } : { mob: 0, cav: 1, aux: 0 };
    const fuori = sallyForces(s, L, manda), { schiere } = schieramento(fuori, s.rngState, 1, false, true).prep;
    const spera = probabilitaVittoria(fieldRatio(s, L, undefined, manda.mob + manda.cav + manda.aux) * pesoSortita(schiere), 'campo', schiere);
    if (uno || spera >= Number(process.env.SORTITA)) {
      const b = battagliaDiCampagna(fuori, s.rngState, 1, false, true);
      affidaAiLegati(b);
      const e = esitoCampagna(b, fuori);
      segna(`sortita ${e.esito}`);
      return submitIntercept(s, manda, e.dopo, e.esito);
    }
    segna('sortita no');
  }
  if (politica !== 'guerra' && probabilitaVittoria(rapporto, p.stat > 0 ? 'fortino' : besieging(s, L) ? 'conquista' : 'campo') < 60) {
    const popoli = fieldFoes(s, L).sort((a, b) => foeCount(p, b) / evenFor(b) - foeCount(p, a) / evenFor(a));
    for (const foe of popoli) {
      const offerte = fieldOffers(s, L, foe).filter((k) => k !== 'foedus' || PROVINCES[L].name !== 'ITALIA' || !!process.env.ODOACRE), denari = politica === 'senza' ? 0 : bribesFor(s, L, foe).at(-1)?.coins ?? 0;
      const paga = (['market', 'office', 'pass', 'annual', 'tribute'] as const).find((k) => offerte.includes(k));
      if (s.history && politica !== 'senza') {
        if (offerte.includes('huns') && rapporto > 0.35) { segna('unni'); return submitTreaty(s, { kind: 'huns', foe }); }
        const kind = paga ?? (offerte.includes('foedus') ? 'foedus' : offerte.includes('plunder') ? 'plunder' : undefined);
        if (kind) { segna(kind); return submitTreaty(s, { kind, foe, ...(kind === 'pass' ? { to: PROVINCES.findIndex((x) => x.name === termsFor(s, L, foe, 'pass')!.to) } : {}) }); }
      }
      const dazio = offerte.find((k) => k === 'tribute' || k === 'annual'), terre = offerte.includes('foedus');
      if (dazio) { segna('dazio'); return submitTreaty(s, { kind: dazio, foe }); }
      if (denari && (!terre || (politica === 'corrompi' && denari === 2))) {
        const r = submitBribe(s, foe, denari);
        segna(r.ok && r.events.some((e) => e.type === 'bribe' && e.accepted) ? 'corrotti' : 'rifiuti');
        return r;
      }
      if (terre) { segna('terre'); return submitTreaty(s, { kind: 'foedus', foe }); }
    }
    const vicine = retreatsFrom(s, L).sort((a, b) => PROVINCES[b].income - PROVINCES[a].income);
    if (rapporto < HOPELESS && p.mob > 0 && vicine.length) { segna('abbandoni'); return submitAbandon(s, vicine[0]); }
  }
  const prima = fieldForces(s, L), assalto = besieging(s, L);
  if (campione) { const e = pescata(prima, rapporto, assalto); if (assalto) segna(`assalto ${PROVINCES[L].name} ${e.esito}`); segna(e.esito === 'won' ? 'vinte' : 'perse'); return submitBattle(s, e.dopo, e.esito); }
  const b = battagliaDiCampagna(prima, s.rngState, 1, assalto);
  affidaAiLegati(b);
  const e = esitoCampagna(b, prima);
  if (assalto) segna(`assalto ${PROVINCES[L].name} ${e.esito}`);
  segna(e.esito === 'won' ? 'vinte' : e.esito === 'lost' ? 'perse' : 'pari');
  const r = submitBattle(s, e.dopo, e.esito, { gate: portoneSfondato(b) });
  if (p.stat) segna('assedi');
  if (portoneSfondato(b)) segna(r.ok && isRoman(r.state.provinces[L]) ? 'portoni' : 'portoni e provincia');
  return r;
}

/** OBIETTIVO=HIBERNIA: tutto per quella terra. Senza, si prende quello che capita. */
const obiettivo = PROVINCES.findIndex((p) => p.name === process.env.OBIETTIVO);
/** Romana e senza nemici. */
const libera = (p: GameState['provinces'][number]) => hostilePresence(p) === 0;

for (let seme = primo; seme < primo + N; seme++) {
  let s = newGame(seme).state;
  s.commander = true;
  if (process.env.STORIA !== '0') beginHistory(s);
  const conta: Record<string, number> = {}, perTurno: number[] = [];
  let anno = s.year;
  /** Orde entrate in una provincia romana: anno, provincia, popolo, tribù (o eserciti). */
  const orde: [number, string, string, number][] = [];
  const segui = (eventi: GameEvent[], prima: GameState) => {
    for (const e of eventi) {
      if ((e.type !== 'tribeMigration' && e.type !== 'armyMigration') || !isRoman(prima.provinces[e.to])) continue;
      orde.push([prima.year, PROVINCES[e.to].name, e.type === 'tribeMigration' ? TRIBES[e.tribe] : e.empire.toUpperCase(), e.type === 'tribeMigration' ? e.count : e.count ?? 1]);
    }
  };
  /** Terre non romane all'inizio, prese almeno una volta: turni in mano romana. */
  const inizio = s.provinces.map(isRoman), prese: Record<string, number> = {};
  while (s.phase !== 'over') {
    if (s.phase === 'combat') {
      const r = mossa(s, conta);
      if (!r.ok) throw new Error(r.error);
      segui(r.events, s);
      s = r.state;
    } else {
      const r = process.env.CONQUISTA && s.phase === 'movement' ? conquiste(s, Number(process.env.CONQUISTA), obiettivo) : process.env.CONQUISTA ? preparativi(s, obiettivo) : autoTurn(s);
      segui(r.events, s);
      s = r.state;
    }
    if (s.year !== anno) {
      s.provinces.forEach((p, i) => { if (!inizio[i] && isRoman(p) && libera(p)) prese[PROVINCES[i].name] = (prese[PROVINCES[i].name] ?? 0) + 1; });
      perTurno.push(s.provinces.filter(isRoman).length); anno = s.year; }
  }
  if (process.env.STATO) writeFileSync(process.env.STATO, `${JSON.stringify({ seme, state: s })}\n`);
  const province = s.provinces.flatMap((p, i) => (isRoman(p) ? [PROVINCES[i].name] : []));
  console.log(JSON.stringify({ seme, province: province.length, quali: province, contese: s.result!.disputed.map((i) => PROVINCES[i].name), anno: s.result!.fall!.year, punti: s.result!.score, esito: s.result!.outcome, perTurno, conta, prese, orde, domino: s.dominoes ?? [], battuti: s.beaten ?? [] }));
}
