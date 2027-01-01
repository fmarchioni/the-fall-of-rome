// Historical calibration (new commander games; docs/calibrazione-storica.md) and the
// weights of the estimated fall of Rome, from durata-impero.md. The original rules
// know nothing of this: classic and modern games keep the random migrations.
import { TRIBES } from './foes';
import type { World } from './whatif';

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
  /** Name to tell when the game's people stands for another one. */
  called?: string;
  /** RULE R-37: only while this is true (whatif.ts). */
  when?: (w: World) => boolean;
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
  /** Raiders only in that province; elsewhere they settle. */
  seaRaiders: [['VANDALI', 'ITALIA']] as readonly (readonly [People, string])[],
  /** After Attila's death and the battle of the Nedao (454): what is left of the Huns every turn, instead of growing. */
  hunsKept: { 455: 0.55, 460: 0.75, 465: 0.7, 470: 0.65, 475: 1 } as Readonly<Record<number, number>>,
  raiders: ['SCOTI', 'PICTI', 'BERBERI', 'ALLEMANI', 'HUNNI', 'ARABI', 'ARMENII', 'PERSII'] as readonly People[],
};

/** Force of a horde that puts so many tribes on the field in one battle there. */
export const onField = (to: string, tribes: number) => tribes / HISTORY.engaged[to];

export const ASSAULTS: Assault[] = [
  // Goths
  { years: [395], people: 'VISIGOTHI', to: 'THRACIA', force: 42, horde: true, who: 'Alarico' },
  { years: [395], people: 'VISIGOTHI', to: 'MACEDONIA', force: 115, horde: true, who: 'Alarico' },
  { years: [400], people: 'VISIGOTHI', to: 'ITALIA', force: 190, horde: true, who: 'Alarico' },
  { years: [405], people: 'VISIGOTHI', to: 'ITALIA', force: 350, horde: true, who: 'Alarico' },
  { years: [410], people: 'VISIGOTHI', to: 'GALLIA', force: 175, horde: true, who: 'Ataulfo' },
  { years: [415], people: 'VISIGOTHI', to: 'HISPANIA', force: 175, horde: true, who: 'Vallia' },
  { years: [425], people: 'VISIGOTHI', to: 'GALLIA', force: 200, horde: true, who: 'Teodorico' },
  { years: [395], people: 'OSTRAGOTHI', to: 'ASIA', force: 60, horde: true, who: 'Tribigildo' },
  { years: [400], people: 'OSTRAGOTHI', to: 'THRACIA', force: 70, horde: true, who: 'Gainas' },
  { years: [405], people: 'OSTRAGOTHI', to: 'ITALIA', force: 250, horde: true, who: 'Radagaiso' },
  // Across the Rhine
  { years: [400], people: 'VANDALI', to: 'ILLYRIA', force: 60, horde: true },
  { years: [405], people: 'VANDALI', to: 'GALLIA', force: 280, horde: true, who: 'Godigiselo' },
  { years: [410], people: 'VANDALI', to: 'HISPANIA', force: 280, horde: true, who: 'Gunderico' },
  { years: [430], people: 'VANDALI', to: 'AFRICA', force: 180, horde: true, who: 'Genserico' },
  { years: [440], people: 'VANDALI', to: 'ITALIA', force: 6, who: 'Genserico' },
  // The Suebi: the Vandals had sailed in 429
  { years: [435], people: 'VANDALI', to: 'HISPANIA', force: 12, chance: 0.75, who: 'Ermerico', called: 'gli Svevi' },
  { years: [440, 445], people: 'VANDALI', to: 'HISPANIA', force: 12, chance: 0.75, who: 'Rechila', called: 'gli Svevi' },
  { years: [450], people: 'VANDALI', to: 'HISPANIA', force: 12, chance: 0.75, who: 'Rechiario', called: 'gli Svevi' },
  { years: [410], people: 'BURGUNDII', to: 'GALLIA', force: 100, horde: true, who: 'Gundicaro' },
  { years: [435], people: 'BURGUNDII', to: 'GALLIA', force: 100, horde: true, who: 'Gundicaro' },
  { years: [405], people: 'ALLEMANI', to: 'GALLIA', force: 90, horde: true },
  { years: [410, 415, 420, 425, 430, 435, 445], people: 'ALLEMANI', to: 'GALLIA', force: 16, chance: 0.5 }, // for the Franks
  { years: [430], people: 'ALLEMANI', to: 'ILLYRIA', force: 60, horde: true },
  // Huns
  { years: [395], people: 'HUNNI', to: 'PONTUS', force: 60, horde: true },
  { years: [395], people: 'HUNNI', to: 'ORIENTIS', force: 60, horde: true },
  { years: [405], people: 'HUNNI', to: 'DACIA', force: 100, horde: true, who: 'Uldino' },
  { years: [420], people: 'HUNNI', to: 'THRACIA', force: 84, horde: true, who: 'Rua' },
  { years: [440], people: 'HUNNI', to: 'ILLYRIA', force: 175, horde: true, who: 'Attila' },
  { years: [440], people: 'HUNNI', to: 'DACIA', force: 175, horde: true, who: 'Attila' },
  { years: [445], people: 'HUNNI', to: 'THRACIA', force: 140, horde: true, who: 'Attila' },
  { years: [445], people: 'HUNNI', to: 'MACEDONIA', force: 150, horde: true, who: 'Attila' },
  { years: [450], people: 'HUNNI', to: 'GALLIA', force: onField('GALLIA', 17), horde: true, who: 'Attila' },
  { years: [450], people: 'HUNNI', to: 'ITALIA', force: onField('ITALIA', 13), horde: true, who: 'Attila' },
  // Britain
  { years: [395], people: 'SCOTI', to: 'BRITANNIA', force: 2 },
  { years: [395], people: 'PICTI', to: 'BRITANNIA', force: 2 },
  { years: [405], people: 'SCOTI', to: 'BRITANNIA', force: 9 },
  { years: [405, 410], people: 'PICTI', to: 'BRITANNIA', force: 14 },
  { years: [395, 400], people: 'SAXONES', to: 'BRITANNIA', force: 3, chance: 0.5 },
  { years: [405, 410], people: 'SAXONES', to: 'BRITANNIA', force: 20 },
  // Lost as in the real history: they settle. If it is still Roman, whatif.ts says who comes.
  { years: [440, 445], people: 'SCOTI', to: 'BRITANNIA', force: 9, when: (w) => w.lost('BRITANNIA') },
  { years: [440, 445, 450], people: 'PICTI', to: 'BRITANNIA', force: 14, when: (w) => w.lost('BRITANNIA') },
  { years: [425, 430, 435, 440, 445, 450], people: 'SAXONES', to: 'BRITANNIA', force: 25, when: (w) => w.lost('BRITANNIA') },
  { years: [405, 410, 430], people: 'SAXONES', to: 'GALLIA', force: 8, chance: 0.4 },
  { years: [440], people: 'SAXONES', to: 'GALLIA', force: 8, chance: 0.4, when: (w) => !w.free('GALLIA') },
  // Desert and eastern borders
  { years: [395], people: 'BERBERI', to: 'AFRICA', force: 6, who: 'Gildone' },
  { years: [400, 405, 410, 420, 425], people: 'BERBERI', to: 'AFRICA', force: 5, chance: 0.6 },
  { years: [405, 410], people: 'BERBERI', to: 'AEGYPTUS', force: 5, chance: 0.5 },
  { years: [400, 405, 410, 440, 445, 450], people: 'ARABI', to: 'ORIENTIS', force: 5, chance: 0.3 },
  { years: [420], people: 'ARABI', to: 'ORIENTIS', force: 4, who: 'al-Mundhir' },
  { years: [420], people: 'PERSII', to: 'ORIENTIS', force: 2, who: 'Bahram' },
  { years: [440], people: 'PERSII', to: 'ORIENTIS', force: 1, who: 'Yazdegerd' },
  { years: [420, 440], people: 'ARMENII', to: 'PONTUS', force: 1 },
  // 455-476, from orde-barbariche.md as corrected in docs/the-fall-of-rome-2027-gemini.md (section 7)
  { years: [455], people: 'VANDALI', to: 'ITALIA', force: 17, who: 'Genserico' },
  { years: [460], people: 'VANDALI', to: 'ITALIA', force: 16, chance: 0.94, who: 'Genserico' },
  { years: [465], people: 'VANDALI', to: 'ITALIA', force: 12, chance: 0.76, who: 'Genserico' },
  { years: [455], people: 'ALLEMANI', to: 'ITALIA', force: 8, chance: 0.6 },
  { years: [455], people: 'VISIGOTHI', to: 'HISPANIA', force: onField('HISPANIA', 16), chance: 0.92, horde: true, who: 'Teodorico II' },
  { years: [460], people: 'VISIGOTHI', to: 'GALLIA', force: onField('GALLIA', 15), chance: 0.94, horde: true, who: 'Teodorico II' },
  { years: [465], people: 'VISIGOTHI', to: 'GALLIA', force: onField('GALLIA', 18), chance: 0.96, horde: true, who: 'Eurico' },
  { years: [465], people: 'VISIGOTHI', to: 'HISPANIA', force: onField('HISPANIA', 17), chance: 0.88, horde: true, who: 'Eurico' },
  { years: [470], people: 'VISIGOTHI', to: 'HISPANIA', force: onField('HISPANIA', 16), chance: 0.94, horde: true, who: 'Eurico' },
  { years: [470], people: 'VISIGOTHI', to: 'GALLIA', force: onField('GALLIA', 16), chance: 0.96, horde: true, who: 'Eurico' },
  { years: [475], people: 'VISIGOTHI', to: 'GALLIA', force: onField('GALLIA', 16), chance: 0.92, horde: true, who: 'Eurico' },
  { years: [455], people: 'OSTRAGOTHI', to: 'ILLYRIA', force: onField('ILLYRIA', 10), horde: true, who: 'Valamiro' },
  { years: [460], people: 'OSTRAGOTHI', to: 'ILLYRIA', force: onField('ILLYRIA', 11), chance: 0.78, horde: true, who: 'Valamiro' },
  { years: [470], people: 'OSTRAGOTHI', to: 'MACEDONIA', force: onField('MACEDONIA', 14), chance: 0.92, horde: true, who: 'Teodemiro' },
  { years: [470], people: 'OSTRAGOTHI', to: 'THRACIA', force: onField('THRACIA', 8.4), chance: 0.9, horde: true, who: 'Teodorico Strabone' },
  { years: [470], people: 'OSTRAGOTHI', to: 'ITALIA', force: onField('ITALIA', 10), chance: 0.82, horde: true, who: 'Vidimiro' },
  { years: [475], people: 'OSTRAGOTHI', to: 'THRACIA', force: onField('THRACIA', 9.8), chance: 0.88, horde: true, who: 'Teodorico l’Amalo' },
  { years: [475], people: 'OSTRAGOTHI', to: 'ITALIA', force: 28, who: 'Odoacre', called: 'i federati d’Italia' }, // the mutiny of the federates of Italy, not a migration
  { years: [455, 460], people: 'BURGUNDII', to: 'GALLIA', force: onField('GALLIA', 7.5), chance: 0.9, horde: true, who: 'Gundioco' },
  { years: [470], people: 'BURGUNDII', to: 'GALLIA', force: onField('GALLIA', 6), chance: 0.62, horde: true, who: 'Gundobado' },
  { years: [455, 460], people: 'ALLEMANI', to: 'GALLIA', force: 15, chance: 0.5 },
  { years: [470, 475], people: 'ALLEMANI', to: 'ILLYRIA', force: 9, chance: 0.66 },
  { years: [460, 465], people: 'SAXONES', to: 'GALLIA', force: 7, chance: 0.57, who: 'Adovacrio' },
  { years: [460], people: 'HUNNI', to: 'DACIA', force: 8, chance: 0.68 },
  { years: [465], people: 'HUNNI', to: 'THRACIA', force: 7, chance: 0.84, who: 'Dengizich' },
  { years: [465], people: 'HUNNI', to: 'DACIA', force: 6, chance: 0.56 },
  { years: [455], people: 'BERBERI', to: 'AEGYPTUS', force: 6, chance: 0.72 },
  { years: [470], people: 'BERBERI', to: 'AEGYPTUS', force: 5, chance: 0.38 },
  { years: [465, 475], people: 'ARABI', to: 'ORIENTIS', force: 5, chance: 0.35 },
  { years: [470], people: 'PERSII', to: 'ORIENTIS', force: 1, chance: 0.28 },
  { years: [470], people: 'ARMENII', to: 'PONTUS', force: 1, chance: 0.2 },
];

/** The western empire fell in 476. */
export const REAL_FALL = 476;
/** Lost, wholly or in part, by 450: years gained by holding them. */
export const YEARS_GAINED: ByProvince = { AFRICA: 60, GALLIA: 35, HISPANIA: 25, ILLYRIA: 20, BRITANNIA: 5 };
/** Still Roman in part in 450, so the baseline of 476 already counts a disputed one: only a fully Roman one is a gain. */
export const HALF_LOST: readonly string[] = ['GALLIA', 'HISPANIA', 'ILLYRIA'];
/** Still Roman in 450: years lost without them. */
export const YEARS_LOST: ByProvince = { THRACIA: 50, AEGYPTUS: 40, ASIA: 35, ORIENTIS: 30, ITALIA: 26, PONTUS: 20, MACEDONIA: 15, DACIA: 10 };

/**
 * Games played to 476 with Italy still Roman: years the West lasts beyond it, for each province free of foreigners and
 * for a disputed one (docs/the-fall-of-rome-2027-gemini.md, 4a). Italy alone: 488, when Theodoric came.
 */
export const WEST_AFTER: Readonly<Record<string, readonly [free: number, disputed: number]>> = {
  ITALIA: [12, 4], AFRICA: [55, 20], GALLIA: [35, 12], HISPANIA: [25, 10], ILLYRIA: [20, 8], BRITANNIA: [5, 2],
};
/** Barbarian lands of the West held in 476. */
export const LANDS_AFTER: ByProvince = { HELVETIA: 10, FRISIA: 5, CALEDONIA: 2, HIBERNIA: 2 };
/** Eastern provinces lost by 476: years less for the West; half when only disputed. */
export const EAST_AFTER: ByProvince = { THRACIA: 45, AEGYPTUS: 35, ASIA: 30, ORIENTIS: 25, PONTUS: 15, MACEDONIA: 15, DACIA: 10 };
