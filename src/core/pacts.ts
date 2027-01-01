// Pacts with the peoples inside the provinces (commander mode only): what is in
// force, what it costs and what it gives. Queries only; diplomacy.ts makes and
// breaks pacts. Without pacts every function here is neutral, so the classic and
// modern modes keep the original rules and the original random sequence.

import { TRIBES, type FoeId } from '../data/foes';
import { forcesSnapshot, foesPresent, sameFoe } from './combat';
import type { ForcesSnapshot } from './events';
import { romanUnits, type GameState, type ProvinceState } from './state';

/**
 * tribute   truce bought once, for this turn and the next
 * annual    truce paid every turn (Huns: dearer each time; Persians: peace everywhere)
 * foedus    the people settles: a third of the income every turn, auxilia in return
 * marriage  Visigoths, once per game: truce everywhere for three turns
 * swords    Saxons in Roman pay: they strike Picts and Scots every turn, and grow bolder
 * plunder   the province is sacked: truce for this turn and the next, half the next income lost
 * partition Persians only: a province ceded for a long truce everywhere
 * office    their king is made a Roman general: truce for this turn and two more
 * market    fairs and shrines opened at the border: truce for this turn and the next two, for a coin
 * bribe     their general took one or two coins: they stay out for this turn only
 * refusal   broken pact, or a bribe that failed: no talks with them here this turn
 */
export type PactKind = 'tribute' | 'annual' | 'foedus' | 'marriage' | 'swords' | 'plunder' | 'partition' | 'office' | 'market' | 'bribe' | 'refusal';

export interface Pact {
  /** Where it was signed; recurring payments come from here. */
  province: number;
  foe: FoeId;
  kind: PactKind;
  /** Last year it holds. */
  until: number;
  /** Next payment of an annual pact. */
  price: number;
  /** Tribes at the signing: federates that grow get restless. */
  size: number;
  /** Year of the signing, when the risk grows with time. */
  since?: number;
  everywhere?: boolean;
  /** foedus: they take income / share (3 when missing). */
  share?: number;
  /** foedus: revolts in 100, on top of the usual ones. */
  risk?: number;
  /** foedus: legions in the province that keep that extra risk away. */
  guard?: number;
  /** Charged in the income step being decided. */
  due?: number;
  unpaid?: boolean;
  /** refusal: it comes from a failed bribe, not from a broken pact. */
  bribed?: boolean;
}

export const isTribe = (f: FoeId, name: (typeof TRIBES)[number]): boolean => f.kind === 'tribe' && TRIBES[f.tribe] === name;
export const foeCount = (p: ProvinceState | ForcesSnapshot, f: FoeId): number => (f.kind === 'tribe' ? p.tribes[f.tribe] : p[f.empire]);
export function setFoeCount(p: ProvinceState | ForcesSnapshot, f: FoeId, n: number): void {
  if (f.kind === 'tribe') p.tribes[f.tribe] = n;
  else p[f.empire] = n;
}

/** Pact (or refusal) in force with a people in a province. */
export function pactWith(s: GameState, province: number, foe: FoeId): Pact | undefined {
  const all = (s.pacts ?? []).filter((x) => (x.everywhere || x.province === province) && sameFoe(x.foe, foe) && x.until >= s.year);
  return all.find((x) => x.kind !== 'refusal') ?? all[0];
}
export function atPeace(s: GameState, province: number, foe: FoeId): boolean {
  const p = pactWith(s, province, foe);
  return !!p && p.kind !== 'refusal';
}

/** Peoples that take the field against the Romans. */
export function fieldFoes(s: GameState, province: number): FoeId[] {
  return foesPresent(s.provinces[province]).filter((f) => !atPeace(s, province, f));
}
/** Forces that will fight: peoples at peace stay out. */
export function fieldForces(s: GameState, province: number): ForcesSnapshot {
  const f = forcesSnapshot(s.provinces[province]);
  for (const foe of foesPresent(s.provinces[province])) if (atPeace(s, province, foe)) setFoeCount(f, foe, 0);
  return f;
}
export function isBattle(s: GameState, province: number): boolean {
  return romanUnits(s.provinces[province]) > 0 && fieldFoes(s, province).length > 0;
}

/** Payments charged to the income step being decided. */
export function duesOf(s: GameState, province: number): number {
  return (s.pacts ?? []).reduce((n, x) => n + (x.province === province ? x.due ?? 0 : 0), 0);
}

const federates = (s: GameState, province: number) => (s.pacts ?? []).filter((x) => x.kind === 'foedus' && x.province === province && x.until >= s.year);

/** Auxilia given by federates: 1 every 20 tribes, at most 3 per people. */
export function federateAuxilia(s: GameState, province: number): number {
  return federates(s, province).reduce((n, x) => n + Math.min(3, Math.floor(foeCount(s.provinces[province], x.foe) / 20)), 0);
}
/** True when every people in the province is a federate (the province is worth 3/4). */
export function onlyFederates(s: GameState, province: number): boolean {
  const foes = foesPresent(s.provinces[province]);
  return foes.length > 0 && foes.every((f) => pactWith(s, province, f)?.kind === 'foedus');
}

/** Chance in 100 that federates revolt at the next income step. */
export function revoltRisk(s: GameState, x: Pact): number {
  // Hired Saxons: 5 at the signing, 10 more every turn they stay (Vortigern's mistake).
  if (x.kind === 'swords') return Math.min(90, 5 + 2 * (s.year - (x.since ?? s.year)));
  const grown = Math.max(0, foeCount(s.provinces[x.province], x.foe) - x.size);
  return Math.min(90, (isTribe(x.foe, 'VANDALI') ? 15 : 5) + (x.guard && s.provinces[x.province].mob + s.provinces[x.province].stat >= x.guard ? 0 : x.risk ?? 0) + (x.unpaid ? 15 : 0) + 2 * Math.floor(grown / 10));
}
