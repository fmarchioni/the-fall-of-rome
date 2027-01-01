// "What if" conquests of commander games (rule R-33): the barbarian lands Rome could really have taken,
// from docs/nuove-conquiste.md. The figures of the document are the difficulty and how long each could
// last; garrisons, incomes and counter-attacks are tuned on them with tools/aoe/partite.ts.
import type { People } from './history';

export interface Conquest {
  /** 1 (low) to 5 (out of reach), from the document. */
  difficulty: number;
  /** How long it could have lasted, from the document. */
  lasts: string;
  /** What is left to it after the last turn, for the end of the game. West: no longer than the empire itself. */
  fate: string;
  west?: boolean;
  /** The rest is there only for the lands of difficulty 1-3. */
  land?: {
    /** Tribes (armies in Armenia) left to hold the fort when the legions come; the others withdraw. Missing: everybody fights. */
    garrison?: number;
    /** Where they withdraw, in order of preference. */
    refuge: readonly string[];
    /** Base income under Rome, when it is not that of the original game. */
    income?: number;
    /** While Rome holds it, fresh warriors of these peoples bound for those provinces must get through here first. */
    peoples: readonly People[];
    covers: readonly string[];
    /** Share of a great horde met here in one battle (as HISTORY.engaged). */
    engaged: number;
    /** They try to take it back, every turn it is not attacked otherwise. */
    revenge: { people: People; force: number; chance: number };
  };
}

export const CONQUESTS: Record<string, Conquest> = {
  BOSPORUS: { difficulty: 1, lasts: '800-1.055 anni', fate: 'fino al 1453, con Costantinopoli',
    land: { garrison: 7, refuge: ['SARMATIA'], peoples: ['OSTRAGOTHI', 'HUNNI'], covers: ['THRACIA', 'PONTUS', 'ASIA'], engaged: 0.06, revenge: { people: 'OSTRAGOTHI', force: 4, chance: 0.15 } } },
  HELVETIA: { difficulty: 2, lasts: '45-75 anni', fate: 'finché regge l’Italia, come il vicino Norico', west: true,
    land: { garrison: 11, refuge: ['GERMANIA', 'MORAVIA'], peoples: ['ALLEMANI', 'BURGUNDII', 'VANDALI'], covers: ['GALLIA', 'ILLYRIA'], engaged: 0.032, revenge: { people: 'ALLEMANI', force: 7, chance: 0.15 } } },
  ARMENIA: { difficulty: 3, lasts: '240-670 anni', fate: 'fino agli Arabi (650), sui monti fino al 1071',
    land: { garrison: 5, refuge: ['PERSIA'], peoples: ['PERSII', 'ARMENII'], covers: ['ORIENTIS', 'PONTUS'], engaged: 1, revenge: { people: 'PERSII', force: 1, chance: 0.15 } } },
  MOESIA: { difficulty: 3, lasts: '35-200 anni', fate: 'fino al 602, quando cede il confine del Danubio',
    land: { garrison: 15, refuge: ['MORAVIA', 'GERMANIA', 'BOSPORUS'], peoples: ['VISIGOTHI', 'HUNNI'], covers: ['THRACIA', 'MACEDONIA', 'DACIA'], engaged: 0.14, revenge: { people: 'VISIGOTHI', force: 10, chance: 0.3 } } },
  CALEDONIA: { difficulty: 3, lasts: '10-25 anni', fate: 'evacuata alla prima crisi in Gallia', west: true,
    land: { garrison: 5, refuge: ['HIBERNIA'], income: 4, peoples: ['PICTI'], covers: ['BRITANNIA'], engaged: 1, revenge: { people: 'PICTI', force: 5, chance: 0.2 } } },
  FRISIA: { difficulty: 3, lasts: '15-35 anni', fate: 'presidi sulla costa, finché tiene la Gallia', west: true,
    land: { garrison: 11, refuge: ['GERMANIA'], income: 5, peoples: ['SAXONES'], covers: ['BRITANNIA', 'GALLIA'], engaged: 1, revenge: { people: 'SAXONES', force: 13, chance: 0.4 } } },
  HIBERNIA: { difficulty: 3, lasts: '10-20 anni', fate: 'finché le navi arrivano dalla Britannia', west: true,
    land: { garrison: 5, refuge: ['CALEDONIA'], income: 4, peoples: ['SCOTI'], covers: ['BRITANNIA'], engaged: 1, revenge: { people: 'SCOTI', force: 5, chance: 0.3 } } },
  MORAVIA: { difficulty: 4, lasts: '15-35 anni', fate: 'travolta dagli Unni', west: true },
  ARABIA: { difficulty: 4, lasts: '40-235 anni, solo le oasi del nord', fate: 'le oasi del nord fino al 634' },
  PHAZANIA: { difficulty: 4, lasts: '5-20 anni', fate: 'perduta con l’Africa', west: true },
  PERSIA: { difficulty: 5, lasts: '5-15 anni', fate: 'solo la Mesopotamia, fino al 636' },
  GERMANIA: { difficulty: 5, lasts: '0-10 anni', fate: 'una spedizione, non una provincia', west: true },
  SARMATIA: { difficulty: 5, lasts: '0-5 anni', fate: 'la steppa non si presidia' },
};
