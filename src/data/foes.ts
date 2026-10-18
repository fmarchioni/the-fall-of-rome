// Enemy data, FALROME L9040–9050 (names), L86 + L9200 (tribes), L92 (armies).

/** F$(0..10): barbarian peoples, counted in "tribes". */
export const TRIBES = [
  'SCOTI', 'PICTI', 'BERBERI', 'SAXONES', 'ALLEMANI', 'VANDALI',
  'BURGUNDII', 'VISIGOTHI', 'OSTRAGOTHI', 'HUNNI', 'ARABI',
] as const;
export const TRIBE_COUNT = TRIBES.length;

export type Empire = 'armenii' | 'persii';
/** F$(11), F$(12): eastern empires, counted in "armies". */
export const EMPIRE_NAMES: Record<Empire, string> = { armenii: 'ARMENII', persii: 'PERSII' };

/** L86: tribe C starts in province 13 + C with the L9200 amount. */
export const INITIAL_TRIBES: readonly { province: number; tribe: number; count: number }[] =
  [50, 50, 50, 100, 150, 300, 150, 200, 200, 300, 50].map((count, tribe) => ({
    province: 13 + tribe,
    tribe,
    count,
  }));

/** L92: A(24,1)=5 Armenian armies in Armenia, A(25,3)=15 Persian armies in Persia. */
export const INITIAL_ARMIES: readonly { province: number; empire: Empire; count: number }[] = [
  { province: 24, empire: 'armenii', count: 5 },
  { province: 25, empire: 'persii', count: 15 },
];

/** A combat target: a tribe index (0..10) or an empire. */
export type FoeId = { kind: 'tribe'; tribe: number } | { kind: 'empire'; empire: Empire };

export function foeName(foe: FoeId): string {
  return foe.kind === 'tribe' ? TRIBES[foe.tribe] : EMPIRE_NAMES[foe.empire];
}
