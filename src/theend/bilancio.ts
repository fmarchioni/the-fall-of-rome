// Il bilancio del finale: le imprese e i rovesci che più hanno cambiato la storia, al massimo due e due.
// Il confronto è con gli anni veri; una provincia persa entro cinque anni da allora è andata "come nella storia".
import type { Annals } from '../core/annals';
import { hostilePresence, isRoman, italyLost, shownYear, type GameState } from '../core/state';
import { INITIAL_ROMAN_PROVINCES, PROVINCES } from '../data/provinces';
import { provinceThe } from '../ui/text';

export interface Voce {
  /** le parole grandi: "tenere l’Africa", "l’Aegyptus" */
  testo: string;
  nota: string;
  peso: number;
  province: number;
}
export interface Bilancio {
  imprese: Voce[];
  rovesci: Voce[];
  /** perdute più o meno quando le perse Roma */
  comeAllora: number[];
}

/** Quando Roma perse davvero le province d'Occidente (docs/the-fall-of-rome-2027-gemini.md, sezione 5). Della Illyria resistette la Dalmazia, fino al 480. */
const PERDUTA: Record<string, number> = { BRITANNIA: 410, AFRICA: 439, HISPANIA: 473, GALLIA: 475, ITALIA: 476 };
/** Quanto conta tenere, o perdere, ciascuna. */
const TENUTA: Record<string, number> = { AFRICA: 100, GALLIA: 86, HISPANIA: 84, BRITANNIA: 82, ITALIA: 88 };
const PERSA: Record<string, number> = { ITALIA: 100, THRACIA: 95, AEGYPTUS: 86, ASIA: 84, ORIENTIS: 80, AFRICA: 76, GALLIA: 75, HISPANIA: 72, MACEDONIA: 70, PONTUS: 65, DACIA: 60, ILLYRIA: 55, BRITANNIA: 50 };
/** Battaglie che nella storia andarono diversamente, o che la fecero. */
const BATTAGLIE: { year: number; to: string; people: string; testo: string; nota: string; peso: number }[] = [
  { year: 475, to: 'ITALIA', people: 'OSTRAGOTHI', testo: 'fermare Odoacre', nota: 'che depose l’ultimo imperatore', peso: 92 },
  { year: 455, to: 'ITALIA', people: 'VANDALI', testo: 'respingere Genserico', nota: 'che nel 455 saccheggiò Roma', peso: 74 },
  { year: 430, to: 'AFRICA', people: 'VANDALI', testo: 'fermare Genserico', nota: 'che dall’Africa affamò Roma', peso: 73 },
  { year: 450, to: 'ITALIA', people: 'HUNNI', testo: 'respingere Attila', nota: 'che nel 452 distrusse Aquileia', peso: 64 },
  { year: 450, to: 'GALLIA', people: 'HUNNI', testo: 'battere Attila', nota: 'come Ezio ai Campi Catalaunici', peso: 62 },
  { year: 470, to: 'GALLIA', people: 'VISIGOTHI', testo: 'fermare Eurico', nota: 'che prese tutta la Gallia', peso: 60 },
  { year: 405, to: 'ITALIA', people: 'VISIGOTHI', testo: 'respingere Alarico', nota: 'che nel 410 saccheggiò Roma', peso: 58 },
  { year: 405, to: 'GALLIA', people: 'VANDALI', testo: 'chiudere il Reno', nota: 'che i Vandali passarono nel 406', peso: 56 },
];

const nome = (i: number) => PROVINCES[i].name;
/** Le due voci più pesanti, mai due sulla stessa provincia. */
function scelte(voci: Voce[]): Voce[] {
  const una = new Set<number>();
  return voci.sort((a, b) => b.peso - a.peso).filter((v) => !una.has(v.province) && una.add(v.province)).slice(0, 2);
}

export function bilancio(s: GameState): Bilancio {
  const { lost, feats }: Annals = s.annals ?? { lost: [], feats: [] };
  const imprese: Voce[] = [], rovesci: Voce[] = [], comeAllora: number[] = [];
  s.provinces.forEach((p, i) => {
    const vera = PERDUTA[nome(i)], roma = isRoman(p), contesa = hostilePresence(p) > 0;
    if (i >= INITIAL_ROMAN_PROVINCES) {
      const presa = s.conquests?.filter((c) => c.province === i) ?? [];
      if (roma) imprese.push({ testo: `conquistare ${provinceThe(i)}`, nota: presa.length ? `romana dal ${shownYear(presa.at(-1)!.from)}` : 'oltre i confini dell’impero', peso: contesa ? 80 : 90, province: i });
      else if (presa.length) imprese.push({ testo: `prendere ${provinceThe(i)}`, nota: `anche se solo fino al ${shownYear(presa.at(-1)!.to)}`, peso: 45, province: i });
      return;
    }
    // Se la partita finisce prima, tenere ciò che Roma perse più tardi non è ancora un'impresa.
    if (roma) {
      const persa = lost.filter((x) => x.province === i).at(-1);
      if (vera && vera <= shownYear(s.year)) imprese.push({ testo: nome(i) === 'ITALIA' ? 'salvare l’Italia' : `tenere ${provinceThe(i)}`, nota: contesa ? `contesa, ma nel ${shownYear(s.year)} ancora romana` : `che nella storia cadde nel ${vera}`, peso: TENUTA[nome(i)] - (!contesa ? 0 : nome(i) === 'ITALIA' ? 10 : 20), province: i });
      else if (persa) imprese.push({ testo: `riprendere ${provinceThe(i)}`, nota: `perduta nel ${shownYear(persa.year)}, romana dal ${shownYear(persa.back!)}`, peso: 57, province: i });
      return;
    }
    const quando = lost.filter((x) => x.province === i && x.back === undefined).at(-1)?.year, nel = quando === undefined ? '' : `nel ${shownYear(quando)}, `;
    const diff = vera && quando !== undefined ? quando - Math.floor(vera / 5) * 5 : 0;
    if (diff > 5) imprese.push({ testo: `difendere ${provinceThe(i)}`, nota: `fino al ${shownYear(quando!)}: cadde nel ${vera}`, peso: 50, province: i });
    else if (vera && diff >= -5 && nome(i) !== 'ITALIA') comeAllora.push(i);
    else if (nome(i) === 'ITALIA') rovesci.push({ testo: 'l’Italia', nota: diff ? `nel ${shownYear(quando!)}, ${vera - quando!} anni prima che nella storia` : 'nel 476, come nella storia', peso: PERSA.ITALIA, province: i });
    else rovesci.push({ testo: provinceThe(i), nota: vera ? `${nel}${vera - quando!} anni prima che nella storia` : nome(i) === 'ILLYRIA' ? `${nel}ma nella storia la Dalmazia resse fino al 480` : `${nel}ma nella storia restò romana`, peso: PERSA[nome(i)], province: i });
  });
  for (const f of feats) {
    // Vincere e perdere la provincia poco dopo non è un'impresa.
    if (lost.some((x) => x.province === f.province && x.year >= f.year && x.year <= f.year + 10)) continue;
    const nota = BATTAGLIE.find((b) => b.year === f.year && b.to === nome(f.province) && f.against.some((a) => a.people === b.people));
    if (nota) imprese.push({ testo: nota.testo, nota: nota.nota, peso: nota.peso, province: f.province });
    else if (f.ratio < 0.85) imprese.push({ testo: `vincere in ${provinceThe(f.province).replace(/^(la|il) |^l’/, '')}`, nota: `nel ${shownYear(f.year)}, contro ogni previsione`, peso: 48 + Math.round(10 * (0.85 - f.ratio)), province: f.province });
  }
  return { imprese: scelte(imprese), rovesci: scelte(rovesci), comeAllora };
}

/** Quale filmato apre il finale: finale/inizio-<esito>.mp4. Segue il voto della partita. */
export type Esito = 'meglio' | 'simile' | 'peggio';
export function esitoDi(s: GameState): Esito {
  if (italyLost(s) && s.year < 465) return 'peggio';
  const o = s.result?.outcome;
  return o === 'PARTIAL SUCCESS' || o === 'STRATEGIC VICTORY' ? 'meglio' : o === 'PARTIAL DEFEAT' || o === 'STRATEGIC DEFEAT' ? 'peggio' : 'simile';
}
