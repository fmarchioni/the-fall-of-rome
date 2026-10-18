// Province data transcribed from FALROME DATA lines 9000–9110.
// Indices are 0-based and follow the original order (P$(0..25)).

export const PROVINCE_COUNT = 26;
/** Provinces 0..12 start Roman (L91). */
export const INITIAL_ROMAN_PROVINCES = 13;

export interface ProvinceDef {
  readonly id: number;
  readonly name: string;
  /** Base income I(c), L9100–9110. */
  readonly income: number;
  /** Marker position on the original 40-column text grid X(c,0..1), L9020–9030. */
  readonly marker: { readonly col: number; readonly row: number };
  /**
   * The 7 adjacency slots N(c,0..6), converted to 0-based, duplicates kept:
   * duplicates weight random migrations (slot k chosen with p = (13 - 2k) / 49).
   */
  readonly slots: readonly number[];
  /** Distinct neighbours, in first-slot order. */
  readonly neighbours: readonly number[];
}

const NAMES = [
  'ITALIA', 'GALLIA', 'BRITANNIA', 'HISPANIA', 'ILLYRIA', 'AFRICA', 'PONTUS', 'ASIA', 'THRACIA',
  'MACEDONIA', 'DACIA', 'ORIENTIS', 'AEGYPTUS', 'HIBERNIA', 'CALEDONIA', 'PHAZANIA', 'FRISIA',
  'HELVETIA', 'GERMANIA', 'MORAVIA', 'MOESIA', 'BOSPORUS', 'SARMATIA', 'ARABIA', 'ARMENIA', 'PERSIA',
];

const INCOME = [25, 25, 10, 20, 15, 15, 20, 25, 25, 20, 15, 15, 20, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 20, 30];

const MARKERS: [number, number][] = [
  [16, 8], [11, 7], [9, 4], [9, 12], [18, 6], [16, 14], [28, 5], [27, 8], [24, 6], [22, 8], [21, 6],
  [32, 8], [28, 15], [6, 3], [7, 1], [15, 16], [13, 3], [15, 4], [19, 1], [18, 3], [21, 4], [24, 1],
  [29, 1], [35, 10], [32, 2], [34, 4],
];

/** Raw N(c,0..6), 1-based, exactly as in L9060–9085. */
const RAW_SLOTS: number[][] = [
  [6, 10, 10, 2, 2, 2, 5], [4, 4, 1, 5, 3, 18, 17], [2, 2, 2, 2, 17, 15, 14], [2, 2, 6, 6, 6, 6, 6],
  [1, 2, 10, 11, 18, 20, 21], [1, 4, 4, 13, 13, 16, 16], [8, 8, 12, 9, 9, 12, 25], [7, 12, 12, 10, 10, 9, 9],
  [10, 10, 7, 8, 11, 21, 22], [1, 1, 5, 8, 8, 9, 11], [10, 10, 5, 5, 9, 9, 21], [8, 7, 13, 13, 26, 25, 24],
  [6, 6, 6, 12, 12, 12, 12], [3, 3, 3, 3, 15, 15, 15], [3, 3, 3, 3, 14, 14, 14], [6, 6, 6, 6, 6, 6, 6],
  [2, 2, 3, 3, 3, 18, 19], [2, 2, 5, 5, 17, 20, 19], [18, 18, 17, 20, 21, 22, 23], [5, 5, 5, 18, 18, 21, 19],
  [5, 5, 9, 11, 20, 22, 19], [9, 21, 21, 21, 21, 19, 23], [19, 19, 22, 22, 22, 26, 25], [12, 12, 12, 12, 26, 26, 26],
  [7, 7, 12, 12, 12, 26, 23], [12, 12, 12, 25, 25, 24, 23],
];

export const PROVINCES: readonly ProvinceDef[] = NAMES.map((name, id) => {
  const slots = RAW_SLOTS[id].map((n) => n - 1);
  return {
    id,
    name,
    income: INCOME[id],
    marker: { col: MARKERS[id][0], row: MARKERS[id][1] },
    slots,
    neighbours: [...new Set(slots)],
  };
});

export function isNeighbour(from: number, to: number): boolean {
  return PROVINCES[from].neighbours.includes(to);
}

/** Original input matching (L2380–L2410): first three characters of the name. */
export function findNeighbourByPrefix(from: number, input: string): number | undefined {
  const q = input.trim().toUpperCase().slice(0, 3);
  return PROVINCES[from].neighbours.find((n) => PROVINCES[n].name.slice(0, 3) === q);
}
