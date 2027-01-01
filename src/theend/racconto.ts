// Le parole del finale (theend.html), ricavate dallo stato di una partita conclusa. Qui solo testi e anni: il montaggio è in main.ts.
// Ogni testo è una lista di righe; quelle con `grande` sono la parola che deve restare: un anno, un nome.
import { FALL_OF_EAST, WEST, fallsOf, scenario } from '../core/scenario';
import { isRoman, italyLost, shownYear, turnNumber, type GameState } from '../core/state';
import { REAL_FALL } from '../data/history';
import { INITIAL_ROMAN_PROVINCES, PROVINCES } from '../data/provinces';
import { listed, provinceName, provinceThe } from '../ui/text';
import { bilancio, esitoDi, type Esito, type Voce } from './bilancio';

/** Una partita conclusa. */
export interface Partita { state: GameState }
export interface Riga { testo: string; grande?: boolean }
export interface Caduta { province: number; year: number; ovest: boolean }
export interface Racconto {
  /** l'anno dell'ultimo turno giocato: da lì parte la mappa */
  dal: number;
  inizio: Riga[];
  /** quale filmato apre il finale */
  esito: Esito;
  imprese: Riga[];
  rovesci: Riga[];
  restano: Riga[];
  presagio: Riga[];
  occidente: Riga[];
  tramonto: Riga[];
  ultima: Riga[];
  /** le province romane alla fine della partita, nell'ordine in cui cadono */
  cadute: Caduta[];
  /** gli anni a cui la mappa si ferma, con la didascalia */
  fineOvest: { anno: number; testo: string };
  fineEst: { anno: number; testo: string };
  /** com'è andata nella storia vera, com'è andata in questa, e il saluto a chi ha giocato */
  vera: Riga[];
  tua: Riga[];
  congedo: Riga[];
}

const NUMERI = ['nessuna', 'una', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette'];
const maiuscola = (t: string) => t[0].toUpperCase() + t.slice(1);
const r = (testo: string, grande = false): Riga => (grande ? { testo, grande } : { testo });
const anni = (n: number) => (n === 1 ? 'un anno' : `${n} anni`);
const èItalia = (i: number) => PROVINCES[i].name === 'ITALIA';

export function racconta(p: Partita): Racconto {
  const s = p.state, { west, east, wholeWest } = scenario(s), primo = west[0];
  const cadute: Caduta[] = [...west.flatMap((x) => fallsOf(s, x).map((f) => ({ ...f, ovest: true }))), ...(east ? fallsOf(s, east).map((f) => ({ ...f, ovest: false })) : [])];
  const romane = PROVINCES.slice(0, INITIAL_ROMAN_PROVINCES).filter(({ id }) => isRoman(s.provinces[id])).length;
  const dal = shownYear(s.year), turni = turnNumber(s.year), senzaItalia = italyLost(s);
  const fineOvest = primo?.year ?? dal, fineEst = east?.year ?? dal;
  // Le conquiste non hanno un anno loro: vanno con l'ultima parte dell'impero che resta in piedi per prima.
  const vicine = Math.min(...[fineOvest, fineEst].filter((a) => a > dal), Math.max(REAL_FALL, dal));
  s.provinces.forEach((q, i) => { if (i >= INITIAL_ROMAN_PROVINCES && isRoman(q)) cadute.push({ province: i, year: vicine, ovest: true }); });
  cadute.sort((a, b) => a.year - b.year);

  const ordine = primo ? fallsOf(s, primo) : [], ultima = ordine.at(-1)?.province;
  const nomeOvest = !primo ? '' : primo.provinces.some(èItalia) ? 'L’impero d’Occidente' : `L’ultimo Occidente, ${provinceThe(ultima!)},`;
  const diff = fineOvest - REAL_FALL;
  const { imprese, rovesci, comeAllora } = bilancio(s), voci = (v: Voce[]) => v.flatMap((x) => [r(x.testo, true), r(x.nota)]);
  return {
    dal,
    inizio: [r('Anno del Signore'), r(String(dal), true), r(senzaItalia ? 'L’Italia è caduta.' : turni === 1 ? 'Un turno è passato.' : `${maiuscola(NUMERI[turni])} turni sono passati.`)],
    esito: esitoDi(s),
    imprese: imprese.length ? [r('In questa storia sei riuscito a'), ...voci(imprese)] : [r('Questa volta'), r('nessuna impresa', true), r('ha cambiato il corso della storia.')],
    rovesci: rovesci.length ? [r(imprese.length ? 'Ma hai perduto' : 'Hai perduto'), ...voci(rovesci)]
      : comeAllora.length ? [r('Come nella storia, hai perduto'), r(comeAllora.length === 1 ? provinceThe(comeAllora[0]) : `${NUMERI[comeAllora.length]} province`, true), ...(comeAllora.length > 1 ? [r(listed(comeAllora.map(provinceName)))] : [])]
        : [r('Nessuna provincia'), r('è stata perduta', true)],
    restano: romane ? [r(rovesci.length || comeAllora.length ? 'Ma sotto le aquile restano' : 'Sotto le aquile restano'), r(romane === 1 ? 'una provincia' : `${NUMERI[romane]} province`, true), r(`delle ${NUMERI[INITIAL_ROMAN_PROVINCES]} di Teodosio.`)] : [r('Sotto le aquile non resta'), r('più nulla', true)],
    presagio: [r('Nessun impero è eterno.')],
    occidente: primo ? [r(nomeOvest), r('resisterà fino al'), r(String(fineOvest), true)] : [r('L’Occidente'), r('non c’è già più', true)],
    ultima: ultima === undefined ? [r('Roma è solo'), r('un ricordo', true)] : primo!.provinces.length === 1 ? [r('Sola, fino alla fine:'), r(provinceThe(ultima), true)] : [r('L’ultima provincia a cadere sarà'), r(provinceThe(ultima), true)],
    tramonto: [r('Poi, una dopo l’altra,'), r('le luci si spegneranno', true)],
    cadute,
    fineOvest: { anno: fineOvest, testo: primo ? (wholeWest ? 'Tramonta l’Occidente, che era rimasto intero' : 'Tramonta l’Occidente') : 'L’Occidente è già perduto' },
    fineEst: { anno: fineEst, testo: !east ? 'L’Oriente è già perduto' : fineEst === FALL_OF_EAST ? 'Cade Costantinopoli. Con lei finisce Roma' : 'Si spegne anche l’Oriente' },
    vera: [r('Nella storia vera l’Occidente cadde nel'), r(String(REAL_FALL), true)],
    congedo: [r('Questa storia l’hai scritta tu.')],
    tua: senzaItalia ? [r('Nella tua è caduto nel'), r(String(dal), true)] : !primo ? [r('Nella tua è caduto'), r('molto prima', true)]
      : [r('Nella tua è durato'), r(diff > 0 ? `${anni(diff)} di più` : diff < 0 ? `${anni(-diff)} di meno` : 'altrettanto', true)],
  };
}
/** Le parole che ha solo il finale della disfatta (theend2.html). */
export interface Disfatta { data: Riga[]; stato: Riga[]; anticipo: Riga[]; impresa: Riga[]; gente: Riga[]; padroni: Riga[]; congedo: Riga[] }
export function disfatta(p: Partita, { inizio }: Racconto): Disfatta {
  const s = p.state, perduta = italyLost(s), prima = REAL_FALL - shownYear(s.year), [impresa] = bilancio(s).imprese;
  return {
    data: inizio.slice(0, 2),
    stato: inizio.slice(2).map((x) => r(x.testo, perduta)),
    anticipo: !perduta ? [r('Dell’impero di Teodosio'), r('resta ben poco', true)] : prima > 0 ? [r('Nella storia vera resistette altri'), r(anni(prima), true)] : [r('Cadde allora anche'), r('nella storia vera', true)],
    impresa: impresa ? [r('Eri riuscito a'), r(impresa.testo, true), r(impresa.nota)] : [r('Nessuna impresa', true), r('ha cambiato il corso della storia.')],
    gente: [r('Per chi resta, Roma è solo'), r('un ricordo', true)],
    padroni: perduta ? [r('Sulle strade d’Italia passano'), r('altri padroni', true)] : [r('Ai confini non c’è più'), r('nessuno', true)],
    congedo: [r('Questa storia l’hai scritta tu.'), r('Puoi riscriverla', true)],
  };
}
/** Le province dell'Occidente, per i colori della mappa. */
export const diOccidente = (i: number) => WEST.includes(i);
