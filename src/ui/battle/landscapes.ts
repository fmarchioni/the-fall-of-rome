// Battlefield backgrounds for the animated battles, chosen by the province's
// region and roughly by latitude: desert in Africa and Egypt, arid in the East,
// Mediterranean scrub in the south, green fields in the north-west, cool greens
// in Caledonia and Hibernia, steppe in eastern Europe, mountains in the highlands.
// Purely decorative; the grass tones are kept apart from the tribes' green shields.

import { PROVINCES } from '../../data/provinces';

export type Tree = 'palm' | 'cypress' | 'deciduous' | 'pine' | 'birch';

export interface Landscape {
  name: string;
  sky: [string, string];
  sun: string;
  /** Far and near hills, with their height in px. */
  far: { colour: string; height: number; snow?: boolean };
  near: { colour: string; height: number };
  ground: [string, string];
  trees: { kind: Tree; count: number; colour: string };
  /** Text drawn on the ground (scale note). */
  ink: string;
}

const LANDSCAPES = {
  desert: {
    name: 'deserto',
    sky: ['#f0b85a', '#fbe3a0'],
    sun: '#fff4c8',
    far: { colour: '#e2a25a', height: 26 },
    near: { colour: '#cf8a44', height: 16 },
    ground: ['#e0a956', '#c98a40'],
    trees: { kind: 'palm', count: 4, colour: '#5a4a24' },
    ink: '#3a2410',
  },
  arid: {
    name: 'altopiano arido',
    sky: ['#e6c48e', '#f6e8c4'],
    sun: '#fff6dc',
    far: { colour: '#c09068', height: 30 },
    near: { colour: '#a87a50', height: 14 },
    ground: ['#c9ac6a', '#ad8f50'],
    trees: { kind: 'palm', count: 2, colour: '#5a4a24' },
    ink: '#3a2a10',
  },
  mediterranean: {
    name: 'macchia mediterranea',
    sky: ['#86c0e6', '#e6f1ee'],
    sun: '#fffbe6',
    far: { colour: '#8a9a72', height: 24 },
    near: { colour: '#6a8450', height: 14 },
    ground: ['#a9b860', '#8c9c46'],
    trees: { kind: 'cypress', count: 7, colour: '#2f4a28' },
    ink: '#24300f',
  },
  temperate: {
    name: 'prati',
    sky: ['#9cc8e8', '#eef5f2'],
    sun: '#fffdf0',
    far: { colour: '#6f9a6a', height: 22 },
    near: { colour: '#5a8a4a', height: 14 },
    ground: ['#8cc152', '#6ea53c'],
    trees: { kind: 'deciduous', count: 8, colour: '#2f5a2a' },
    ink: '#1a3010',
  },
  north: {
    name: 'brughiera',
    sky: ['#9aaabb', '#dfe6ea'],
    sun: '#f4f6f6',
    far: { colour: '#56705e', height: 30 },
    near: { colour: '#46624a', height: 16 },
    ground: ['#6faa58', '#558c44'],
    trees: { kind: 'pine', count: 9, colour: '#1f3a28' },
    ink: '#10200c',
  },
  steppe: {
    name: 'steppa',
    sky: ['#b8d2e4', '#f2eed4'],
    sun: '#fffbe6',
    far: { colour: '#a4ac74', height: 10 },
    near: { colour: '#94a060', height: 6 },
    ground: ['#b9c46c', '#9cab52'],
    trees: { kind: 'birch', count: 4, colour: '#4a5a30' },
    ink: '#2a3210',
  },
  highland: {
    name: 'montagne',
    sky: ['#a6c2da', '#eef0ea'],
    sun: '#fffdf0',
    far: { colour: '#8a909c', height: 58, snow: true },
    near: { colour: '#6a8452', height: 18 },
    ground: ['#94b25c', '#77953f'],
    trees: { kind: 'pine', count: 6, colour: '#2a4228' },
    ink: '#1a2a0c',
  },
} satisfies Record<string, Landscape>;

export type Region = keyof typeof LANDSCAPES;

const REGION_OF: Record<string, Region> = {
  AFRICA: 'desert',
  AEGYPTUS: 'desert',
  PHAZANIA: 'desert',
  ARABIA: 'desert',
  ORIENTIS: 'arid',
  PERSIA: 'arid',
  ITALIA: 'mediterranean',
  HISPANIA: 'mediterranean',
  ASIA: 'mediterranean',
  MACEDONIA: 'mediterranean',
  THRACIA: 'mediterranean',
  ILLYRIA: 'mediterranean',
  PONTUS: 'mediterranean',
  GALLIA: 'temperate',
  BRITANNIA: 'temperate',
  FRISIA: 'temperate',
  GERMANIA: 'temperate',
  MORAVIA: 'temperate',
  CALEDONIA: 'north',
  HIBERNIA: 'north',
  DACIA: 'steppe',
  MOESIA: 'steppe',
  SARMATIA: 'steppe',
  BOSPORUS: 'steppe',
  HELVETIA: 'highland',
  ARMENIA: 'highland',
};

export function regionOf(province: number): Region {
  return REGION_OF[PROVINCES[province].name] ?? 'temperate';
}

export function landscapeFor(province: number): Landscape {
  return LANDSCAPES[regionOf(province)];
}
