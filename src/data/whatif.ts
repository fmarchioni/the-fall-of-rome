// What if (RULE R-37): how the peoples answer when the game leaves the real history.
// Source: docs/the-fall-of-rome-2027-gemini.md, sections 1 and 2, as corrected in docs/calibrazione-storica.md.
// Two tools: assaults on provinces that history had already lost (WHAT_IF), and dominoes that change the
// calendar of history.ts (DOMINOES). Who plays like the real Romans meets neither.

import { onField, type Assault, type People } from './history';

/** What the conditions can look at: the empire just before the assaults of the turn, reinforcements arrived. */
export interface World {
  /** Roman with no foreigner inside. */
  free(province: string): boolean;
  /** Roman, but with foreigners inside. */
  contested(province: string): boolean;
  /** No legion left. */
  lost(province: string): boolean;
  /** Barbarian land taken by Rome. */
  holds(land: string): boolean;
  legions(province: string): number;
  /** Wiped out in a battle won there in that turn. */
  beaten(people: People, province: string, year: number): boolean;
  /** The same, but met in the open (R-32): nobody gets away. */
  routed(people: People, province: string, year: number): boolean;
}

export interface Domino {
  id: string;
  /** The assaults of the calendar it changes. */
  hits: { people: People; to: string; years: readonly number[] };
  when: (w: World) => boolean;
  /** What comes in their place; null: nobody. `force` as in the calendar. */
  instead: { to?: string; force: number; horde?: boolean } | null;
  /** Told once, the first time it happens. */
  tell?: string;
}

/** Alaric destroyed in the open, both times: driven back from the walls of a city he always gets away, as he did from Stilicho. */
const gothsGone = (w: World) => w.routed('VISIGOTHI', 'ITALIA', 400) && w.routed('VISIGOTHI', 'ITALIA', 405);
/** Attila beaten wherever he struck in the Balkans. */
const attilaBroken = (w: World) => w.beaten('HUNNI', 'ILLYRIA', 440) && w.beaten('HUNNI', 'DACIA', 440) && w.beaten('HUNNI', 'THRACIA', 445) && w.beaten('HUNNI', 'MACEDONIA', 445);
/** No way to Spain for the Goths of Gaul. */
const pyrenees = (w: World) => w.free('GALLIA') && w.free('HISPANIA');
const roman = (w: World, p: string) => !w.lost(p);

export const WHAT_IF: readonly Assault[] = [
  // Britain held after 410
  { years: [415], people: 'SCOTI', to: 'BRITANNIA', force: 8, chance: 0.7, when: (w) => roman(w, 'BRITANNIA'), who: 'Niall' },
  { years: [420], people: 'SAXONES', to: 'BRITANNIA', force: 12, chance: 0.75, when: (w) => w.free('BRITANNIA') && !w.holds('FRISIA') },
  { years: [430], people: 'PICTI', to: 'BRITANNIA', force: 12, chance: 0.75, when: (w) => w.free('BRITANNIA') && !w.holds('CALEDONIA') },
  { years: [430], people: 'SCOTI', to: 'BRITANNIA', force: 7, chance: 0.65, when: (w) => w.free('BRITANNIA') && !w.holds('HIBERNIA') },
  { years: [440], people: 'SAXONES', to: 'BRITANNIA', force: 22, chance: 0.9, when: (w) => w.free('BRITANNIA') && !w.holds('FRISIA') },
  { years: [450], people: 'PICTI', to: 'BRITANNIA', force: 11, chance: 0.7, when: (w) => w.free('BRITANNIA') && !w.holds('CALEDONIA') },
  { years: [455], people: 'SAXONES', to: 'BRITANNIA', force: 18, chance: 0.85, when: (w) => w.free('BRITANNIA') && !w.holds('FRISIA'), who: 'Hengist' },
  { years: [465], people: 'SCOTI', to: 'BRITANNIA', force: 9, chance: 0.65, when: (w) => w.free('BRITANNIA') && !w.holds('HIBERNIA') },
  { years: [470], people: 'SAXONES', to: 'BRITANNIA', force: 20, chance: 0.85, when: (w) => w.free('BRITANNIA') && !w.holds('FRISIA'), who: 'Aelle' },
  { years: [475], people: 'PICTI', to: 'BRITANNIA', force: 10, chance: 0.6, when: (w) => w.free('BRITANNIA') && !w.holds('CALEDONIA') },
  // Africa held after 430
  { years: [440], people: 'VANDALI', to: 'AFRICA', force: onField('AFRICA', 28), chance: 0.85, horde: true, when: (w) => w.free('AFRICA') && w.lost('HISPANIA'), who: 'Genserico' },
  { years: [455], people: 'VANDALI', to: 'AFRICA', force: onField('AFRICA', 24), chance: 0.75, horde: true, when: (w) => w.free('AFRICA') && !w.free('HISPANIA'), who: 'Genserico' },
  { years: [440], people: 'BERBERI', to: 'AFRICA', force: 7, chance: 0.75, when: (w) => roman(w, 'AFRICA') },
  { years: [450], people: 'BERBERI', to: 'AFRICA', force: 8, chance: 0.7, when: (w) => roman(w, 'AFRICA') },
  { years: [460], people: 'BERBERI', to: 'AFRICA', force: 10, chance: 0.8, when: (w) => roman(w, 'AFRICA') },
  { years: [470], people: 'BERBERI', to: 'AFRICA', force: 11, chance: 0.8, when: (w) => roman(w, 'AFRICA') },
  { years: [475], people: 'BERBERI', to: 'AFRICA', force: 9, chance: 0.75, when: (w) => roman(w, 'AFRICA') },
  // Spain cleared of the invaders of 409
  { years: [420], people: 'VANDALI', to: 'HISPANIA', force: onField('HISPANIA', 16), chance: 0.85, horde: true, when: (w) => w.free('HISPANIA'), who: 'Gunderico' },
  { years: [425], people: 'VANDALI', to: 'HISPANIA', force: onField('HISPANIA', 18), chance: 0.9, horde: true, when: (w) => w.free('HISPANIA'), who: 'Gunderico' },
  { years: [430], people: 'VANDALI', to: 'HISPANIA', force: 12, chance: 0.75, when: (w) => w.free('HISPANIA'), who: 'Ermerico', called: 'gli Svevi' },
  { years: [460], people: 'VISIGOTHI', to: 'HISPANIA', force: onField('HISPANIA', 15), chance: 0.8, horde: true, when: (w) => w.free('HISPANIA') && !w.free('GALLIA') && !gothsGone(w), who: 'Teodorico II' },
  { years: [475], people: 'VISIGOTHI', to: 'HISPANIA', force: onField('HISPANIA', 24), chance: 0.9, horde: true, when: (w) => roman(w, 'HISPANIA') && !pyrenees(w) && !gothsGone(w), who: 'Eurico' },
  // Gaul still whole
  { years: [440], people: 'SAXONES', to: 'GALLIA', force: 12, chance: 0.8, when: (w) => w.free('GALLIA') && !w.holds('FRISIA'), who: 'Clodione', called: 'i Franchi' },
  { years: [440], people: 'BURGUNDII', to: 'GALLIA', force: onField('GALLIA', 8), chance: 0.7, horde: true, when: (w) => w.free('GALLIA') },
  { years: [475], people: 'SAXONES', to: 'GALLIA', force: 14, chance: 0.85, when: (w) => w.free('GALLIA'), who: 'Childerico', called: 'i Franchi' },
  // Illyricum never ceded
  { years: [435], people: 'HUNNI', to: 'ILLYRIA', force: 12, chance: 0.8, when: (w) => w.free('ILLYRIA'), who: 'Rua' },
  { years: [465], people: 'OSTRAGOTHI', to: 'ILLYRIA', force: onField('ILLYRIA', 15), chance: 0.85, horde: true, when: (w) => w.free('ILLYRIA'), who: 'Teodemiro' },
  // Attila broken: his Goths are free five years early
  { years: [450], people: 'OSTRAGOTHI', to: 'ILLYRIA', force: onField('ILLYRIA', 16), horde: true, when: attilaBroken, who: 'Valamiro' },
];

/** Told before those battles: what this province was by then in the real history. */
export const BY_THEN: Readonly<Record<string, string>> = {
  BRITANNIA: 'Nella storia vera Roma aveva lasciato la Britannia nel 410. Tu la tieni ancora, e i popoli del nord e del mare ci riprovano.',
  AFRICA: 'Nella storia vera Genserico prese Cartagine nel 439. Tu tieni ancora l’Africa, e i suoi nemici non si arrendono.',
  HISPANIA: 'Nella storia vera la Spagna era già divisa fra i barbari. La tua è ancora romana, e fa gola.',
  GALLIA: 'Nella storia vera la Gallia era già divisa fra i barbari. La tua è ancora romana, e tutti ne vogliono un pezzo.',
  ILLYRIA: 'Nella storia vera Roma cedette la Pannonia agli Unni nel 433. Tu non l’hai fatto, e c’è chi viene a prendersela.',
};

export const DOMINOES: readonly Domino[] = [
  // Carthage
  { id: 'africa-mare', hits: { people: 'VANDALI', to: 'ITALIA', years: [440, 455, 465] }, when: (w) => w.free('AFRICA'), instead: null,
    tell: 'L’Africa è ancora romana. Senza il porto di Cartagine Genserico non ha una flotta, e i Vandali non possono sbarcare in Italia.' },
  { id: 'africa-spagna', hits: { people: 'VANDALI', to: 'ITALIA', years: [460] }, when: (w) => w.free('AFRICA'), instead: { to: 'HISPANIA', force: onField('HISPANIA', 16), horde: true },
    tell: 'Chiusi fuori dall’Africa, i Vandali si gettano sulla Spagna invece che sull’Italia.' },
  // Alaric
  { id: 'goti', hits: { people: 'VISIGOTHI', to: 'GALLIA', years: [410, 425, 460, 465, 470, 475] }, when: gothsGone, instead: null,
    tell: 'Hai distrutto Alarico due volte, in campo aperto. I Visigoti non passeranno in Gallia, e non nascerà un regno a Tolosa.' },
  { id: 'goti-spagna', hits: { people: 'VISIGOTHI', to: 'HISPANIA', years: [415, 455, 465, 470] }, when: gothsGone, instead: null },
  { id: 'goti-africa', hits: { people: 'VANDALI', to: 'AFRICA', years: [430] }, when: gothsGone, instead: { force: onField('AFRICA', 68) },
    tell: 'Senza Visigoti nessuno ha combattuto i Vandali in Spagna. Genserico sbarca in Africa con un’orda molto più grande.' },
  { id: 'attila-gallia', hits: { people: 'HUNNI', to: 'GALLIA', years: [450] }, when: (w) => w.free('GALLIA') && !attilaBroken(w), instead: { force: onField('GALLIA', 22) },
    tell: 'La Gallia è tutta romana, ma non ci sono Visigoti da chiamare in aiuto. Contro Attila sei solo.' },
  { id: 'pirenei', hits: { people: 'VISIGOTHI', to: 'HISPANIA', years: [455] }, when: (w) => pyrenees(w) && !gothsGone(w), instead: { to: 'GALLIA', force: onField('GALLIA', 16) },
    tell: 'Gallia e Spagna sono romane: i Visigoti non hanno la strada per i Pirenei e premono sulla Gallia.' },
  { id: 'pirenei-dopo', hits: { people: 'VISIGOTHI', to: 'HISPANIA', years: [465, 470] }, when: pyrenees, instead: null },
  // Provinces left without legions
  { id: 'reno', hits: { people: 'VANDALI', to: 'GALLIA', years: [405] }, when: (w) => w.legions('GALLIA') < 3, instead: { force: onField('GALLIA', 24) },
    tell: 'Il Reno è quasi sguarnito: Vandali, Alani e Svevi passano in massa.' },
  { id: 'manica', hits: { people: 'SAXONES', to: 'BRITANNIA', years: [405] }, when: (w) => w.legions('BRITANNIA') < 2, instead: { force: 26 },
    tell: 'La Britannia è quasi senza legioni, e i Sassoni lo sanno: sbarcano su tutte le coste.' },
  { id: 'roma-sguarnita', hits: { people: 'VISIGOTHI', to: 'ITALIA', years: [405] }, when: (w) => w.legions('ITALIA') < 3, instead: { force: onField('ITALIA', 18) },
    tell: 'Hai portato l’esercito lontano dall’Italia. Alarico raduna tutti i suoi e marcia su Roma.' },
  { id: 'alpi', hits: { people: 'ALLEMANI', to: 'ITALIA', years: [455] }, when: (w) => w.legions('ITALIA') < 3, instead: { force: 18 },
    tell: 'I passi delle Alpi sono sguarniti: gli Alemanni scendono in massa nella pianura del Po.' },
  // Attila
  { id: 'attila', hits: { people: 'HUNNI', to: 'GALLIA', years: [450] }, when: attilaBroken, instead: null,
    tell: 'Hai battuto Attila in tutti i Balcani. I popoli vassalli lo abbandonano: non ci sarà una grande armata contro l’Occidente. Ma gli Ostrogoti, ormai liberi, entrano in Illiria.' },
  { id: 'attila-italia', hits: { people: 'HUNNI', to: 'ITALIA', years: [450] }, when: attilaBroken, instead: null },
  { id: 'attila-goti', hits: { people: 'OSTRAGOTHI', to: 'ILLYRIA', years: [455] }, when: attilaBroken, instead: null },
  // The last act
  { id: 'stretti', hits: { people: 'OSTRAGOTHI', to: 'THRACIA', years: [470] }, when: (w) => w.lost('THRACIA'), instead: { to: 'ASIA', force: onField('ASIA', 20) },
    tell: 'Caduta la Tracia, gli Stretti sono aperti: gli Ostrogoti passano in Asia.' },
  { id: 'odoacre', hits: { people: 'OSTRAGOTHI', to: 'ITALIA', years: [475] }, when: (w) => w.free('AFRICA') && w.legions('ITALIA') > 7, instead: { force: 10 },
    tell: 'Il grano e le tasse dell’Africa pagano ancora le legioni d’Italia. Pochi soldati seguono Odoacre nella rivolta.' },
];
