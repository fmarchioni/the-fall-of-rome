// Historical calibration (new commander games; docs/calibrazione-storica.md) and the
// weights of the estimated fall of Rome, from durata-impero.md. The original rules
// know nothing of this: classic and modern games keep the random migrations.
import { TRIBES } from './foes';

type ByProvince = Readonly<Record<string, number>>;
export type People = (typeof TRIBES)[number] | 'ARMENII' | 'PERSII';

/** An assault on a Roman province: it falls once in each of its years, with that chance. */
export interface Assault {
  years: readonly number[];
  people: People;
  to: string;
  /** Historical force: tribes of 100 warriors, or whole armies. */
  force: number;
  /** 0-1; 1 when missing. */
  chance?: number;
  /** A great horde: only `HISTORY.engaged` of it takes the field, and what is left of it follows it from province to province. */
  horde?: boolean;
  /** Known leader or event, for the chronicle. */
  who?: string;
}

/** Sources: risposta-gemini-orde.md. Turn 405 stands for 405-409, and so on. Tuned with tools/aoe/partite.ts. */
export const HISTORY = {
  /**
   * Share of a great horde met in one battle: a Roman unit on
   * the field is worth about 2 tribes, not the 50 of a real army. By province, so that each is as hard to hold as it was.
   */
  engaged: { ITALIA: 0.024, GALLIA: 0.057, HISPANIA: 0.075, ILLYRIA: 0.18, AFRICA: 0.3, THRACIA: 0.17, MACEDONIA: 0.08, DACIA: 0.05, ASIA: 0.1, PONTUS: 0.1, ORIENTIS: 0.04 } as ByProvince,
  /** Tribes (armies) in the homeland in 395. The Vandals stand for the whole coalition of 406, with Alans and Suebi. */
  start: {
    SCOTI: 25, PICTI: 35, BERBERI: 60, SAXONES: 70, ALLEMANI: 140, VANDALI: 280, BURGUNDII: 100,
    VISIGOTHI: 200, OSTRAGOTHI: 220, HUNNI: 250, ARABI: 45, ARMENII: 1, PERSII: 13,
  } as Readonly<Record<People, number>>,
  /** They come to plunder and go home the turn after, unless a pact keeps them. The others settle. */
  raiders: ['SCOTI', 'PICTI', 'BERBERI', 'ALLEMANI', 'HUNNI', 'ARABI', 'ARMENII', 'PERSII'] as readonly People[],
};

export const ASSAULTS: Assault[] = [
  // Goths
  { years: [395], people: 'VISIGOTHI', to: 'THRACIA', force: 60, horde: true, who: 'Alarico' },
  { years: [395], people: 'VISIGOTHI', to: 'MACEDONIA', force: 115, horde: true, who: 'Alarico' },
  { years: [400], people: 'VISIGOTHI', to: 'ITALIA', force: 190, horde: true, who: 'Alarico' },
  { years: [405], people: 'VISIGOTHI', to: 'ITALIA', force: 350, horde: true, who: 'Alarico' },
  { years: [410], people: 'VISIGOTHI', to: 'GALLIA', force: 175, horde: true, who: 'Ataulfo' },
  { years: [415], people: 'VISIGOTHI', to: 'HISPANIA', force: 175, horde: true, who: 'Vallia' },
  { years: [425], people: 'VISIGOTHI', to: 'GALLIA', force: 200, horde: true, who: 'Teodorico' },
  { years: [395], people: 'OSTRAGOTHI', to: 'ASIA', force: 60, horde: true, who: 'Tribigildo' },
  { years: [400], people: 'OSTRAGOTHI', to: 'THRACIA', force: 100, horde: true, who: 'Gainas' },
  { years: [405], people: 'OSTRAGOTHI', to: 'ITALIA', force: 250, horde: true, who: 'Radagaiso' },
  // Across the Rhine
  { years: [400], people: 'VANDALI', to: 'ILLYRIA', force: 60, horde: true },
  { years: [405], people: 'VANDALI', to: 'GALLIA', force: 280, horde: true, who: 'Godigiselo' },
  { years: [410], people: 'VANDALI', to: 'HISPANIA', force: 280, horde: true, who: 'Gunderico' },
  { years: [430], people: 'VANDALI', to: 'AFRICA', force: 180, horde: true, who: 'Genserico' },
  { years: [440], people: 'VANDALI', to: 'ITALIA', force: 6, who: 'Genserico' },
  { years: [435, 440, 445, 450], people: 'VANDALI', to: 'HISPANIA', force: 20, chance: 0.75 }, // for the Suebi
  { years: [410], people: 'BURGUNDII', to: 'GALLIA', force: 100, horde: true, who: 'Gundicaro' },
  { years: [435], people: 'BURGUNDII', to: 'GALLIA', force: 100, horde: true, who: 'Gundicaro' },
  { years: [405], people: 'ALLEMANI', to: 'GALLIA', force: 90, horde: true },
  { years: [410, 415, 420, 425, 430, 435, 445], people: 'ALLEMANI', to: 'GALLIA', force: 16, chance: 0.5 }, // for the Franks
  { years: [430], people: 'ALLEMANI', to: 'ILLYRIA', force: 60, horde: true },
  // Huns
  { years: [395], people: 'HUNNI', to: 'PONTUS', force: 60, horde: true },
  { years: [395], people: 'HUNNI', to: 'ORIENTIS', force: 60, horde: true },
  { years: [405], people: 'HUNNI', to: 'DACIA', force: 100, horde: true, who: 'Uldino' },
  { years: [420], people: 'HUNNI', to: 'THRACIA', force: 120, horde: true, who: 'Rua' },
  { years: [440], people: 'HUNNI', to: 'ILLYRIA', force: 175, horde: true, who: 'Attila' },
  { years: [440], people: 'HUNNI', to: 'DACIA', force: 175, horde: true, who: 'Attila' },
  { years: [445], people: 'HUNNI', to: 'THRACIA', force: 200, horde: true, who: 'Attila' },
  { years: [445], people: 'HUNNI', to: 'MACEDONIA', force: 150, horde: true, who: 'Attila' },
  { years: [450], people: 'HUNNI', to: 'GALLIA', force: 225, horde: true, who: 'Attila' },
  { years: [450], people: 'HUNNI', to: 'ITALIA', force: 200, horde: true, who: 'Attila' },
  // Britain
  { years: [395], people: 'SCOTI', to: 'BRITANNIA', force: 2 },
  { years: [395], people: 'PICTI', to: 'BRITANNIA', force: 2 },
  { years: [405, 440, 445], people: 'SCOTI', to: 'BRITANNIA', force: 9 },
  { years: [405, 410, 440, 445, 450], people: 'PICTI', to: 'BRITANNIA', force: 14 },
  { years: [395, 400], people: 'SAXONES', to: 'BRITANNIA', force: 3, chance: 0.5 },
  { years: [405, 410], people: 'SAXONES', to: 'BRITANNIA', force: 20 },
  { years: [425, 430, 435, 440, 445, 450], people: 'SAXONES', to: 'BRITANNIA', force: 25 },
  { years: [405, 410, 430, 440], people: 'SAXONES', to: 'GALLIA', force: 8, chance: 0.4 },
  // Desert and eastern borders
  { years: [395], people: 'BERBERI', to: 'AFRICA', force: 6, who: 'Gildone' },
  { years: [400, 405, 410, 420, 425], people: 'BERBERI', to: 'AFRICA', force: 5, chance: 0.6 },
  { years: [405, 410], people: 'BERBERI', to: 'AEGYPTUS', force: 5, chance: 0.5 },
  { years: [400, 405, 410, 440, 445, 450], people: 'ARABI', to: 'ORIENTIS', force: 5, chance: 0.3 },
  { years: [420], people: 'ARABI', to: 'ORIENTIS', force: 4, who: 'al-Mundhir' },
  { years: [420], people: 'PERSII', to: 'ORIENTIS', force: 2, who: 'Bahram' },
  { years: [440], people: 'PERSII', to: 'ORIENTIS', force: 1, who: 'Yazdegerd' },
  { years: [420, 440], people: 'ARMENII', to: 'PONTUS', force: 1 },
];

/** The western empire fell in 476. */
export const REAL_FALL = 476;
/** Lost, wholly or in part, by 450: years gained by holding them. */
export const YEARS_GAINED: ByProvince = { AFRICA: 60, GALLIA: 35, HISPANIA: 25, ILLYRIA: 20, BRITANNIA: 5 };
/** Still Roman in part in 450, so the baseline of 476 already counts a disputed one: only a fully Roman one is a gain. */
export const HALF_LOST: readonly string[] = ['GALLIA', 'HISPANIA', 'ILLYRIA'];
/** Still Roman in 450: years lost without them. */
export const YEARS_LOST: ByProvince = { THRACIA: 50, AEGYPTUS: 40, ASIA: 35, ORIENTIS: 30, ITALIA: 26, PONTUS: 20, MACEDONIA: 15, DACIA: 10 };
