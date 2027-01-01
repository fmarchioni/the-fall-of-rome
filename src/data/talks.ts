// Historical games: which ways out of a battle each province offers, with whom and until when.
// Source: risposta-diplomazia.md. A people not listed for a province only fights, or lets itself
// be bribed with little hope; `war` closes that door too. Leaving the province is always possible.
import type { People } from './history';

export type HistoricalTreaty = 'tribute' | 'annual' | 'foedus' | 'pass' | 'hire' | 'plunder' | 'office' | 'market' | 'huns';
/** Highest roll of a die that wins a general over, with one and with two coins. */
export type Odds = readonly [number, number];
export const EASY: Odds = [3, 5], FAIR: Odds = [2, 4], HARD: Odds = [1, 2];

export interface TalkTerms {
  kind: HistoricalTreaty;
  /** Times the base price (1 every 8 tribes, 3 an army, at least 3). 1 when missing; a market costs one coin. */
  price?: number;
  /** pass: the only way they take. */
  to?: string;
  /** foedus: they take an income / share every turn. 3 when missing. */
  share?: number;
  /** foedus: revolts in 100, on top of the usual ones. */
  risk?: number;
  /** foedus: with so many legions in the province the extra risk is gone. */
  guard?: number;
  from?: number;
  until?: number;
}
export interface Talks {
  at: string;
  people: People | readonly People[];
  terms?: readonly TalkTerms[];
  odds?: Odds;
  war?: boolean;
  from?: number;
  until?: number;
}

/** Aetius and Stilicho hire the Huns against the others, until Attila rules them. */
const HUNS: TalkTerms = { kind: 'huns', until: 435 };

export const TALKS: readonly Talks[] = [
  // Italy: no land to anyone. Gold buys Alaric a turn or two, and dearly.
  { at: 'ITALIA', people: 'VISIGOTHI', terms: [HUNS, { kind: 'tribute', price: 2 }] },
  { at: 'ITALIA', people: 'OSTRAGOTHI', terms: [HUNS], war: true, until: 465 },
  { at: 'ITALIA', people: 'OSTRAGOTHI', terms: [{ kind: 'pass', to: 'GALLIA', price: 2 }], until: 470 }, // Glycerius and Vidimir, 473
  { at: 'ITALIA', people: 'OSTRAGOTHI', terms: [{ kind: 'foedus' }], war: true }, // a third of the land, what Orestes refused to Odoacer
  { at: 'ITALIA', people: 'HUNNI', terms: [{ kind: 'tribute', price: 2 }] }, // pope Leo, 452
  { at: 'ITALIA', people: 'VANDALI', terms: [HUNS] }, // from 455 (pope Leo) only a bribe, with little hope
  // Gaul: land, and Huns to keep the settlers in their place.
  { at: 'GALLIA', people: ['VISIGOTHI', 'BURGUNDII'], terms: [{ kind: 'foedus' }, HUNS] },
  { at: 'GALLIA', people: 'ALLEMANI', terms: [{ kind: 'foedus', risk: 5 }, HUNS] }, // for the Franks
  { at: 'GALLIA', people: 'SAXONES', terms: [HUNS, { kind: 'office', from: 440 }] }, // Childeric and his Franks
  { at: 'GALLIA', people: 'VANDALI', terms: [{ kind: 'pass', to: 'HISPANIA' }, HUNS] },
  // Britain: Vortigern's bargain.
  { at: 'BRITANNIA', people: 'SAXONES', terms: [{ kind: 'foedus', risk: 25, guard: 3 }] },
  { at: 'BRITANNIA', people: ['PICTI', 'SCOTI'], war: true },
  // Spain: divided by lot in 411, won back with the Visigoths, paid in grain.
  { at: 'HISPANIA', people: 'VANDALI', terms: [{ kind: 'foedus', share: 2 }, { kind: 'pass', to: 'AFRICA', from: 425 }] },
  { at: 'HISPANIA', people: 'VISIGOTHI', terms: [{ kind: 'hire' }, { kind: 'pass', to: 'GALLIA' }] },
  // Illyricum: a command for Alaric, Pannonia for the Huns.
  { at: 'ILLYRIA', people: 'OSTRAGOTHI', terms: [{ kind: 'annual' }], from: 450 }, // Marcian and Valamir
  { at: 'ILLYRIA', people: ['VISIGOTHI', 'OSTRAGOTHI', 'VANDALI'], terms: [{ kind: 'office' }] },
  { at: 'ILLYRIA', people: 'HUNNI', terms: [{ kind: 'foedus', share: 2 }] },
  { at: 'ILLYRIA', people: 'ALLEMANI', war: true },
  // Africa: insignia for the Moorish chiefs; Geiseric only takes the best half, and not for long.
  { at: 'AFRICA', people: 'BERBERI', odds: EASY },
  { at: 'AFRICA', people: 'VANDALI', terms: [{ kind: 'foedus', share: 2, risk: 25, until: 435 }, { kind: 'market', from: 440 }] }, // still Roman: grain for the beaten Vandals
  // East
  { at: 'PONTUS', people: 'HUNNI', terms: [{ kind: 'plunder' }] },
  { at: 'PONTUS', people: ['ARMENII', 'PERSII'], terms: [{ kind: 'market' }] },
  { at: 'ASIA', people: 'OSTRAGOTHI', war: true },
  { at: 'ASIA', people: 'HUNNI', odds: EASY },
  { at: 'THRACIA', people: 'VISIGOTHI', terms: [{ kind: 'pass', to: 'MACEDONIA' }] },
  { at: 'THRACIA', people: 'OSTRAGOTHI', terms: [{ kind: 'office' }], until: 400 },
  { at: 'THRACIA', people: 'OSTRAGOTHI', terms: [{ kind: 'office' }], from: 470 }, // the two Theoderics
  { at: 'THRACIA', people: 'HUNNI', terms: [{ kind: 'annual', until: 445 }], odds: EASY, until: 425 },
  { at: 'THRACIA', people: 'HUNNI', terms: [{ kind: 'annual', until: 445 }], odds: HARD, from: 430, until: 455 },
  { at: 'THRACIA', people: 'HUNNI', terms: [{ kind: 'market' }], from: 460 }, // the sons of Attila ask for a fair on the Danube
  { at: 'MACEDONIA', people: 'VISIGOTHI', terms: [{ kind: 'office' }, { kind: 'plunder' }] },
  { at: 'MACEDONIA', people: 'HUNNI', terms: [{ kind: 'annual', until: 445 }, { kind: 'plunder' }] },
  { at: 'DACIA', people: 'HUNNI', terms: [{ kind: 'plunder' }, { kind: 'annual', until: 445 }, { kind: 'market', from: 430, until: 435 }] },
  { at: 'DACIA', people: 'VISIGOTHI', terms: [{ kind: 'office' }, { kind: 'plunder' }] },
  { at: 'ORIENTIS', people: 'PERSII', terms: [{ kind: 'annual' }, { kind: 'market', until: 415 }] },
  { at: 'ORIENTIS', people: 'ARMENII', terms: [{ kind: 'market' }] },
  { at: 'ORIENTIS', people: 'ARABI', terms: [{ kind: 'market' }], odds: EASY },
  { at: 'AEGYPTUS', people: ['BERBERI', 'ARABI'], terms: [{ kind: 'market' }], odds: FAIR, until: 450 },
  { at: 'AEGYPTUS', people: ['BERBERI', 'ARABI'], terms: [{ kind: 'market' }], odds: EASY }, // the peace of Philae, 453
];

const within = (x: { from?: number; until?: number }, year: number) => year >= (x.from ?? 0) && year <= (x.until ?? 9999);
/** What can be said to a people in a province, that year. */
export function talksAt(province: string, people: string, year: number): { terms: readonly TalkTerms[]; odds: Odds | null } {
  const t = TALKS.find((x) => x.at === province && (typeof x.people === 'string' ? x.people === people : x.people.includes(people as People)) && within(x, year));
  return { terms: (t?.terms ?? []).filter((x) => within(x, year)), odds: t?.war ? null : t?.odds ?? HARD };
}
