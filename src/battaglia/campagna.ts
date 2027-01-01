// Ponte fra la campagna (legioni, tribù, eserciti) e la battaglia sul campo (soldati).
// Senza DOM: dalle forze di una provincia ricava lo schieramento, e dalla battaglia finita
// le forze che restano. Lo stato della campagna lo cambia solo src/core (submitBattle).

import { evenFor } from '../core/diplomacy';
import type { BattleResult, ForcesSnapshot } from '../core/events';
import { fieldForces } from '../core/pacts';
import { besieging, type GameState } from '../core/state';
import { TRIBES, type FoeId } from '../data/foes';
import { fazione, ROMANI, type Romano } from './dati';
import { eMacchina, nuovaBattaglia, passo, type Battaglia, type Lato, type Preparazione } from './sim';

/** Soldati che valgono un'unità romana, se le forze sono poche; di più non ce ne stanno. */
const PER_UNITA = 6;
const MAX_ROMANI = 44;
const MAX_NEMICI = 110;
/** Nel fortino dei barbari ce ne stanno meno. */
const MAX_NEL_FORTINO = 70;
/** Di chi va in rotta e scampa alla battaglia, quanti sfuggono anche all'inseguimento. */
export const SCAMPATI = 0.35;
/*
 * Forze pari: quante tribù (o eserciti) valgono una legione, vedi evenFor in src/core/diplomacy.ts. Il combattimento originale dà in
 * media perdite uguali con 4,5 tribù (o 2,2 eserciti) per legione, ma lì una vittoria non libera
 * la provincia di colpo: con quei numeri la campagna diventava troppo facile. La metà la riporta
 * vicino all'originale, un po' sopra per chi comanda bene (tools/aoe/campagna.ts).
 */
/** Guarnigione su cui sono tarati gli attaccanti proposti (dati.ts). */
const GUARNIGIONE = 42;
/** Secondi dopo i quali cala la notte e i due eserciti si separano. */
export const LIMITE = 240;

const ROMANE = Object.keys(ROMANI) as Romano[];

export interface Schieramento {
  prep: Preparazione;
  /** soldati in campo per una unità romana */
  scala: number;
}

/**
 * Chi difende con legioni statiche combatte dalle mura della sua città; chi entra in una provincia dei barbari
 * (`assalto`, vedi besieging in src/core/state.ts) li trova chiusi nel loro fortino; gli altri in campo aperto.
 * `sortita`: chi esce a intercettare trova in campo aperto tanti nemici quanti ne avrebbe avuti sotto le mura, che lì
 * sono di più perché le mura aiutano: per questo a parità di forze è più debole.
 */
export function schieramento(prima: ForcesSnapshot, seme: number, forza = 1, assalto = false, sortita = false): Schieramento {
  const scenario = prima.stat > 0 ? 'fortino' : assalto ? 'conquista' : 'campo';
  const unita = ROMANE.reduce((s, k) => s + prima[k], 0);
  const forze: [string, number][] = [];
  prima.tribes.forEach((n, t) => { if (n > 0) forze.push([TRIBES[t].toLowerCase(), n / evenFor({ kind: 'tribe', tribe: t })]); });
  for (const e of ['armenii', 'persii'] as const) if (prima[e] > 0) forze.push([e, prima[e] / evenFor({ kind: 'empire', empire: e })]);
  const perLegione = forze.map(([f, n]) => (n * fazione(f)[scenario === 'fortino' || sortita ? 'proposti' : 'propostiCampo']) / GUARNIGIONE);
  const scala = Math.min(PER_UNITA, MAX_ROMANI / unita, (scenario === 'conquista' ? MAX_NEL_FORTINO : MAX_NEMICI) / perLegione.reduce((a, n) => a + n, 0));
  const schiere = forze.map(([f], i) => [f, Math.max(1, Math.round(perLegione[i] * scala))] as [string, number]).sort((a, b) => b[1] - a[1]);
  const romani = Object.fromEntries(ROMANE.map((k) => [k, prima[k] ? Math.max(1, Math.round(prima[k] * scala)) : 0])) as Record<Romano, number>;
  return { scala, prep: { scenario, fazione: schiere[0][0], nemici: schiere.reduce((s, x) => s + x[1], 0), schiere, romani, seme, limite: LIMITE, forza } };
}

/** Quanto vale una forza in sortita rispetto a un campo aperto alla pari (da moltiplicare per fieldRatio). */
export function pesoSortita(schiere: Preparazione['schiere'] = []): number {
  const pari = schiere.reduce((n, [f, k]) => n + (k * fazione(f).propostiCampo) / fazione(f).proposti, 0), tutti = schiere.reduce((n, x) => n + x[1], 0);
  return tutti ? pari / tutti : 1;
}

/** Il portone della città romana è stato sfondato: la prossima entrata paga le riparazioni (R-35). */
export const portoneSfondato = (b: Battaglia): boolean => b.scenario === 'fortino' && b.porta.hp <= 0;

/** Le forze che restano nella provincia. Chi va in rotta la abbandona: per i nemici, tutti. */
export function esitoCampagna(b: Battaglia, prima: ForcesSnapshot): { dopo: ForcesSnapshot; esito: BattleResult } {
  const esito: BattleResult = b.esito === 'vittoria' ? 'won' : b.esito === 'sconfitta' ? 'lost' : 'draw';
  const resta = (lato: Lato, n: number, suo: (o: Battaglia['omini'][number]) => boolean) => {
    const schierati = b.omini.filter((o) => o.lato === lato && !eMacchina(o) && suo(o));
    if (!n || !schierati.length) return n;
    const caduti = schierati.filter((o) => o.azione === 'morto').length / schierati.length;
    // Chi è in rotta viene inseguito.
    return Math.round(n * (1 - caduti) * (lato === 'romani' && esito === 'lost' ? SCAMPATI : 1));
  };
  const nemici = (n: number, f: string) => (esito === 'won' ? 0 : resta('nemici', n, (o) => o.fazione === f));
  const romani = Object.fromEntries(ROMANE.map((k) => [k, resta('romani', prima[k], (o) => o.tipo === ROMANI[k])])) as Record<Romano, number>;
  return {
    esito,
    dopo: { ...romani, tribes: prima.tribes.map((n, t) => nemici(n, TRIBES[t].toLowerCase())), armenii: nemici(prima.armenii, 'armenii'), persii: nemici(prima.persii, 'persii') },
  };
}

/** I legati (il bot, che segue i consigli) portano a termine la battaglia. */
export function affidaAiLegati(b: Battaglia): void {
  b.bot.romani = true;
  while (!b.esito) { passo(b); b.eventi.length = 0; }
}

/** Una forza in campo: quale (mob, stat, cav, aux, o il popolo) e con quanti soldati. */
export interface Schiera { lato: Lato; chi: string; iniziali: number }
/**
 * Come affidaAiLegati, ma tiene il conto dei vivi di ogni schiera: un quadro ogni mezzo secondo di battaglia,
 * da poco prima del primo caduto alla fine. `morale`: quello dei due eserciti in ogni quadro.
 */
export function cronaca(b: Battaglia): { schiere: Schiera[]; quadri: number[][]; morale: Record<Lato, number>[] } {
  const chiE = (o: Battaglia['omini'][number]) => (o.lato === 'romani' ? ROMANE.find((k) => ROMANI[k] === o.tipo)! : o.fazione);
  const schiere: Schiera[] = [];
  const soldati = b.omini.filter((o) => !eMacchina(o)); // le macchine non sono uomini
  const indice = soldati.map((o) => {
    const chi = chiE(o);
    let i = schiere.findIndex((s) => s.lato === o.lato && s.chi === chi);
    if (i < 0) i = schiere.push({ lato: o.lato, chi, iniziali: 0 }) - 1;
    schiere[i].iniziali++;
    return i;
  });
  const conta = () => {
    const vivi = schiere.map(() => 0);
    indice.forEach((s, i) => { if (soldati[i].azione !== 'morto') vivi[s]++; });
    return vivi;
  };
  const animo = () => ({ romani: b.comandi.romani.morale, nemici: b.comandi.nemici.morale });
  const quadri = [conta()], morale = [animo()];
  b.bot.romani = true;
  for (let n = 1; !b.esito; n++) {
    passo(b);
    b.eventi.length = 0;
    if (n % 10 === 0) { quadri.push(conta()); morale.push(animo()); }
  }
  quadri.push(conta());
  morale.push(animo());
  const primo = quadri.findIndex((q) => q.some((n, i) => n < schiere[i].iniziali));
  const da = Math.max(0, primo - 2);
  return { schiere, quadri: quadri.slice(da), morale: morale.slice(da) };
}

/**
 * Quando mostrare ogni quadro, da 0 a 1: quasi tutto il tempo va a quelli in cui cade qualcuno, così le barre
 * calano con regolarità invece di fermarsi mentre gli eserciti manovrano.
 */
export function ritmo(quadri: readonly number[][]): number[] {
  const vivi = quadri.map((q) => q.reduce((a, n) => a + n, 0));
  const calma = Math.max(1, vivi[0] - vivi[vivi.length - 1]) / (4 * quadri.length); // un quinto del tempo, diviso fra tutti
  let somma = 0;
  const a = vivi.map((n, i) => (somma += (i ? vivi[i - 1] - n : 0) + calma));
  return a.map((x) => x / somma);
}

/** `forza`: quanto vale un Romano rispetto al solito, 1,1 con un generale scelto dal giocatore. */
export function battagliaDiCampagna(prima: ForcesSnapshot, seme: number, forza = 1, assalto = false, sortita = false): Battaglia {
  return nuovaBattaglia(schieramento(prima, seme, forza, assalto, sortita).prep);
}

/**
 * Probabilità di vittoria coi legati, in centesimi, secondo il rapporto di forze (fieldRatio): una curva a S che vale 50
 * a `pari`. Da quasi duemila battaglie del 30 dicembre 2026 col motore nuovo (tools/aoe/campione.ts); chi comanda bene
 * può fare meglio. `popoli`: di quanto si sposta la parità contro chi vale più (o meno) di quanto dicano le forze.
 */
const VITTORIE: Record<Preparazione['scenario'], { pari: number; ripida: number; popoli: Record<string, number> }> = {
  fortino: { pari: 0.98, ripida: 11.8, popoli: { saxones: 1.15, persii: 1.12, vandali: 0.9, ostragothi: 0.88, hunni: 0.88, arabi: 0.92 } },
  campo: { pari: 1.04, ripida: 5.9, popoli: { saxones: 1.24, burgundii: 1.15, persii: 1.14, armenii: 1.12, berberi: 0.8, hunni: 0.75 } },
  conquista: { pari: 1.36, ripida: 8.1, popoli: { persii: 1.38, ostragothi: 1.3, saxones: 1.2, allemani: 0.87, hunni: 0.65 } },
};
/** `schiere`: i nemici in campo, popolo e soldati. */
export function probabilitaVittoria(rapporto: number, scenario: Preparazione['scenario'], schiere: Preparazione['schiere'] = []): number {
  if (rapporto <= 0) return 0;
  const { pari, ripida, popoli } = VITTORIE[scenario], tutti = schiere.reduce((n, x) => n + x[1], 0);
  const peso = tutti ? schiere.reduce((k, [chi, n]) => k + ((popoli[chi] ?? 1) * n) / tutti, 0) : 1;
  return Math.round(100 / (1 + (rapporto / (pari * peso)) ** -ripida));
}

/** Quante unità romane servono, più o meno, per avere una probabilità di vittoria "Alta" contro il forte di questi nemici. */
export function unitaPerConquistare(nemici: readonly { foe: FoeId; count: number }[]): number {
  const forze = nemici.map(({ foe, count }) => [foe.kind === 'tribe' ? TRIBES[foe.tribe].toLowerCase() : foe.empire, count / evenFor(foe)] as [string, number]);
  const somma = forze.reduce((n, x) => n + x[1], 0);
  let unita = 1;
  while (somma && unita < 999 && probabilitaVittoria(unita / somma, 'conquista', forze) < 65) unita++;
  return unita;
}

/** La stessa probabilità a parole, in cinque livelli: è una stima, e la percentuale la faceva sembrare esatta. */
export function livelloVittoria(centesimi: number): string {
  return centesimi < 10 ? 'Minima' : centesimi < 35 ? 'Bassa' : centesimi < 65 ? 'Media' : centesimi < 90 ? 'Alta' : 'Molto alta';
}

/** La battaglia che il motore aspetta, affidata ai legati senza schermata: stesso campo e stesso seme di quando la cede il giocatore. */
export function battagliaDeiLegati(s: GameState): { after: ForcesSnapshot; result: BattleResult } {
  const prima = fieldForces(s, s.province), b = battagliaDiCampagna(prima, s.rngState, 1, besieging(s, s.province));
  affidaAiLegati(b);
  const { dopo, esito } = esitoCampagna(b, prima);
  return { after: dopo, result: esito };
}
