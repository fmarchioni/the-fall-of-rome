// Movement phase (FALROME L2700–L2820), tribal migration (L3000–L3060),
// arrival of forces and army migration at the start of combat (L3100–L3210).

import { TRIBE_COUNT } from '../data/foes';
import { PROVINCES, isNeighbour } from '../data/provinces';
import type { GameEvent } from './events';
import type { Rng } from './random';
import { garrison, withdraw } from './conquest';
import { isRoman, type GameState, type Movers } from './state';

export interface MoveOrder extends Movers {
  to: number;
}

export type MoveValidation = { ok: true } | { ok: false; error: string };

/** Validates a province's move orders against its forces, in order. Pure. */
export function validateMoves(s: GameState, from: number, orders: readonly MoveOrder[]): MoveValidation {
  const p = s.provinces[from];
  let mob = p.mob;
  let cav = p.cav;
  let aux = p.aux;
  for (const o of orders) {
    for (const n of [o.mob, o.cav, o.aux]) {
      if (!Number.isInteger(n) || n < 0) return { ok: false, error: 'Quantities must be whole numbers ≥ 0.' };
    }
    if (o.mob > mob) return { ok: false, error: 'YOU DO NOT HAVE THAT MANY MOBILE LEGIONS' };
    if (o.cav > cav) return { ok: false, error: 'YOU DO NOT HAVE THAT MANY CAVALRY' };
    if (o.aux > aux) return { ok: false, error: 'YOU DO NOT HAVE THAT MANY AUXILIES' };
    if (o.mob + o.cav + o.aux === 0) return { ok: false, error: 'Nothing to move.' };
    if (!isNeighbour(from, o.to)) return { ok: false, error: 'DESTINATION TOO FAR' };
    mob -= o.mob;
    cav -= o.cav;
    aux -= o.aux;
  }
  return { ok: true };
}

/** Puts the forces in transit (S buffer, L2805–L2810). Mutates `s`. */
export function applyMoves(s: GameState, from: number, orders: readonly MoveOrder[], events: GameEvent[]): void {
  const p = s.provinces[from];
  for (const o of orders) {
    p.mob -= o.mob;
    p.cav -= o.cav;
    p.aux -= o.aux;
    s.moving[o.to].mob += o.mob;
    s.moving[o.to].cav += o.cav;
    s.moving[o.to].aux += o.aux;
    if (s.commander && o.mob) ((s.marchFrom ??= {})[o.to] ??= []).push(from);
    events.push({ type: 'move', from, to: o.to, forces: { mob: o.mob, cav: o.cav, aux: o.aux } });
  }
}

/**
 * Random adjacency slot (L3030, L3170): the minimum of two uniform draws on 0..6,
 * so slot k has probability (13 - 2k) / 49.
 */
export function randomNeighbour(provinceId: number, rng: Rng): number {
  const c = Math.floor(rng.next() * 7);
  const d = Math.floor(rng.next() * 7);
  return PROVINCES[provinceId].slots[Math.min(c, d)];
}

/**
 * Tribal migration from one province (L3000–L3050): from non-Roman provinces only,
 * each people with at least 30 tribes sends INT((T - 30) / 2) to a random neighbour.
 */
export function migrateTribes(s: GameState, from: number, rng: Rng, events: GameEvent[]): void {
  const p = s.provinces[from];
  if (s.history || isRoman(p)) return; // historical games: assaults.ts
  for (let tribe = 0; tribe < TRIBE_COUNT; tribe++) {
    if (p.tribes[tribe] < 30) continue;
    const to = randomNeighbour(from, rng);
    const count = Math.floor((p.tribes[tribe] - 30) / 2);
    s.provinces[to].tribes[tribe] += count;
    p.tribes[tribe] -= count;
    if (count > 0) events.push({ type: 'tribeMigration', from, to, tribe, count });
  }
}

/** Forces in transit reach their destination (L3100–L3140). */
export function arriveForces(s: GameState, events: GameEvent[]): void {
  s.provinces.forEach((p, i) => {
    const wasRoman = isRoman(p), fort = garrison(s, i);
    p.mob += s.moving[i].mob;
    p.cav += s.moving[i].cav;
    p.aux += s.moving[i].aux;
    s.moving[i] = { mob: 0, cav: 0, aux: 0 };
    const from = s.marchFrom?.[i] ?? [];
    if (wasRoman && s.sieges?.includes(i)) (s.siegeFrom ??= {})[i] = [...(s.siegeFrom[i] ?? []), ...from];
    if (wasRoman || !isRoman(p)) return;
    events.push({ type: 'provinceGained', province: i });
    if (s.commander) {
      s.sieges = [...(s.sieges ?? []), i];
      (s.siegeFrom ??= {})[i] = from;
      withdraw(s, i, fort, events);
    }
  });
  delete s.marchFrom;
}

/**
 * Army migration (L3150–L3200): from every non-Roman province, each empire with
 * at least 2 armies sends one army to a random neighbour. Applied all at once.
 */
export function migrateArmies(s: GameState, rng: Rng, events: GameEvent[]): void {
  if (s.history) return; // assaults.ts
  const arriving = s.provinces.map(() => ({ armenii: 0, persii: 0 }));
  s.provinces.forEach((p, from) => {
    for (const empire of ['armenii', 'persii'] as const) {
      if (p[empire] < 2 || isRoman(p)) continue;
      const to = randomNeighbour(from, rng);
      arriving[to][empire] += 1;
      p[empire] -= 1;
      events.push({ type: 'armyMigration', from, to, empire });
    }
  });
  s.provinces.forEach((p, i) => {
    p.armenii += arriving[i].armenii;
    p.persii += arriving[i].persii;
  });
}
