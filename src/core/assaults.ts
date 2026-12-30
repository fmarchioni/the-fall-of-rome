// Historical games (docs/calibrazione-storica.md): instead of wandering at random, the
// peoples follow the calendar of data/history.ts. Hordes that survive a battle move on
// to their next target, raiders go home, federates stay where they settled.

import { CONQUESTS } from '../data/conquests';
import { TRIBES, type Empire, type FoeId } from '../data/foes';
import { ASSAULTS, HISTORY, type Assault, type People } from '../data/history';
import { INITIAL_ROMAN_PROVINCES, PROVINCES } from '../data/provinces';
import { comeHome, homeOf, holds, provinceNamed, seatOf, shieldOf } from './conquest';
import type { GameEvent } from './events';
import { foeCount, pactWith, setFoeCount } from './pacts';
import type { Rng } from './random';
import { isRoman, type GameState } from './state';

export function peopleId(people: People): FoeId {
  return people === 'ARMENII' || people === 'PERSII' ? { kind: 'empire', empire: people.toLowerCase() as Empire } : { kind: 'tribe', tribe: TRIBES.indexOf(people) };
}

/** Turns a game just begun into a historical one. Mutates `s`. */
export function beginHistory(s: GameState): void {
  s.history = true;
  for (const [people, count] of Object.entries(HISTORY.start)) {
    const foe = peopleId(people as People);
    setFoeCount(s.provinces[homeOf(foe)], foe, count);
  }
}

/** Settled or paid to keep still: they do not leave. */
function bound(s: GameState, province: number, foe: FoeId): boolean {
  return ['foedus', 'swords', 'annual'].includes(pactWith(s, province, foe)?.kind ?? '');
}

function march(s: GameState, foe: FoeId, from: number, to: number, count: number, events: GameEvent[], who?: string): void {
  if (count < 1 || from === to) return;
  setFoeCount(s.provinces[from], foe, foeCount(s.provinces[from], foe) - count);
  setFoeCount(s.provinces[to], foe, foeCount(s.provinces[to], foe) + count);
  const extra = who ? { who } : {};
  events.push(foe.kind === 'tribe' ? { type: 'tribeMigration', from, to, tribe: foe.tribe, count, ...extra } : { type: 'armyMigration', from, to, empire: foe.empire, count, ...extra });
}

/** Withdrawn from its homeland and waiting beyond the border: not a horde inside the empire. */
const waiting = (s: GameState, at: number, foe: FoeId) => !!s.displaced?.includes(homeOf(foe)) && !isRoman(s.provinces[at]) && at >= INITIAL_ROMAN_PROVINCES;

function strike(s: GameState, a: Assault, rng: Rng, events: GameEvent[]): void {
  const foe = peopleId(a.people), to = provinceNamed(a.to), seat = seatOf(s, foe);
  // Tribes vary by a fifth either way.
  const spread = foe.kind === 'tribe' ? 0.8 + rng.next() * 0.4 : 1;
  const engaged = a.horde ? HISTORY.engaged[a.to] ?? 0.1 : 1;
  let wanted = Math.max(1, Math.round(a.force * engaged * spread));
  if (a.horde && !HISTORY.raiders.includes(a.people)) {
    // The horde already inside the empire moves on, all of it; fresh warriors only fill the gaps.
    // Provinces struck by the same people this very turn keep their share.
    const struck = ASSAULTS.filter((x) => x.people === a.people && x.years.includes(s.year)).map((x) => provinceNamed(x.to));
    s.provinces.forEach((p, from) => {
      if (from === seat || struck.includes(from) || waiting(s, from, foe) || bound(s, from, foe)) return;
      const count = foeCount(p, foe);
      march(s, foe, from, to, count, events, a.who);
      wanted -= count;
    });
  }
  // From the homeland, or from the refuge once driven out (conquest.ts). A conquered land on the way must fall first.
  if (wanted <= 0 || seat === undefined) return;
  const shield = shieldOf(s, a.people, a.to);
  if (shield !== undefined && a.horde) wanted = Math.max(1, Math.round((wanted / engaged) * CONQUESTS[PROVINCES[shield].name].land!.engaged));
  march(s, foe, seat, shield ?? to, Math.min(wanted, foeCount(s.provinces[seat], foe)), events, a.who);
}

/** After the Roman moves, before the battles. Mutates `s`. */
export function historicalAssaults(s: GameState, rng: Rng, events: GameEvent[]): void {
  if (!s.history) return;
  comeHome(s);
  for (const people of HISTORY.raiders) {
    const foe = peopleId(people), seat = seatOf(s, foe);
    if (seat === undefined) continue;
    s.provinces.forEach((p, from) => {
      if (from !== seat && from !== homeOf(foe) && !waiting(s, from, foe) && !bound(s, from, foe)) march(s, foe, from, seat, foeCount(p, foe), events);
    });
  }
  for (const a of ASSAULTS) if (a.years.includes(s.year) && (a.chance === undefined || rng.next() < a.chance)) strike(s, a, rng, events);
  // The lands taken from the barbarians: who was driven out tries to come back.
  for (const [name, { land }] of Object.entries(CONQUESTS)) {
    const at = provinceNamed(name);
    if (!land || !holds(s, at)) continue;
    const foe = peopleId(land.revenge.people), seat = seatOf(s, foe);
    const attacked = events.some((e) => (e.type === 'tribeMigration' || e.type === 'armyMigration') && e.to === at);
    if (seat !== undefined && !attacked && rng.next() < land.revenge.chance) march(s, foe, seat, at, Math.min(land.revenge.force, foeCount(s.provinces[seat], foe)), events);
  }
}
