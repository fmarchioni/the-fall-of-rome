// Historical games (docs/calibrazione-storica.md): instead of wandering at random, the
// peoples follow the calendar of data/history.ts. Hordes that survive a battle move on
// to their next target, raiders go home, federates stay where they settled.

import { CONQUESTS } from '../data/conquests';
import { TRIBES, type Empire, type FoeId } from '../data/foes';
import { ASSAULTS, HISTORY, type Assault, type People } from '../data/history';
import { INITIAL_ROMAN_PROVINCES, PROVINCES } from '../data/provinces';
import { comeHome, homeOf, holds, provinceNamed, seatOf, shieldOf } from './conquest';
import { DOMINOES, WHAT_IF, type World } from '../data/whatif';
import type { BattleResult, GameEvent } from './events';
import { fieldFoes, foeCount, pactWith, setFoeCount } from './pacts';
import type { Rng } from './random';
import { hostilePresence, isRoman, type GameState } from './state';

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

function march(s: GameState, foe: FoeId, from: number, to: number, count: number, events: GameEvent[], a?: Assault): void {
  if (count < 1 || from === to) return;
  setFoeCount(s.provinces[from], foe, foeCount(s.provinces[from], foe) - count);
  setFoeCount(s.provinces[to], foe, foeCount(s.provinces[to], foe) + count);
  if (a && PROVINCES[to].name === a.to && !s.arrivals?.some((x) => x.people === a.people && x.to === a.to)) (s.arrivals ??= []).push({ people: a.people, to: a.to, ...(a.who && { who: a.who }), ...(a.called && { called: a.called }), ...(WHAT_IF.includes(a) && { whatIf: true }) });
  const extra = a?.who ? { who: a.who, ...(a.called && { called: a.called }) } : {};
  events.push(foe.kind === 'tribe' ? { type: 'tribeMigration', from, to, tribe: foe.tribe, count, ...extra } : { type: 'armyMigration', from, to, empire: foe.empire, count, ...extra });
}

/** Withdrawn from its homeland and waiting beyond the border: not a horde inside the empire. */
const waiting = (s: GameState, at: number, foe: FoeId) => !!s.displaced?.includes(homeOf(foe)) && !isRoman(s.provinces[at]) && at >= INITIAL_ROMAN_PROVINCES;

/** What the conditions of whatif.ts see, as it is now. */
export function worldOf(s: GameState): World {
  const all = PROVINCES.map(({ name }, i) => ({ name, roman: isRoman(s.provinces[i]), free: hostilePresence(s.provinces[i]) === 0, held: holds(s, i), legions: s.provinces[i].mob + s.provinces[i].stat }));
  const at = (name: string) => all.find((p) => p.name === name)!;
  return {
    free: (n) => at(n).roman && at(n).free, contested: (n) => at(n).roman && !at(n).free, lost: (n) => !at(n).roman, holds: (n) => at(n).held, legions: (n) => at(n).legions,
    beaten: (people, province, year) => !!s.beaten?.some((b) => b.people === people && b.province === province && b.year === year),
    routed: (people, province, year) => !!s.beaten?.some((b) => b.people === people && b.province === province && b.year === year && b.open),
  };
}

/** Peoples wiped out in a battle won: some conditions of whatif.ts look at it. `before`: the state in which it was fought. Mutates `s`. */
export function recordBeaten(s: GameState, before: GameState, province: number, result: BattleResult, open = false): void {
  if (!s.history || result !== 'won') return;
  for (const foe of fieldFoes(before, province)) if (foe.kind === 'tribe') (s.beaten ??= []).push({ people: TRIBES[foe.tribe], province: PROVINCES[province].name, year: s.year, ...(open && { open }) });
}

/** RULE R-37: the assaults of this turn. History's own, changed by the dominoes, and those that only happen if it went differently. */
export function calendar(s: GameState, w: World): { assaults: Assault[]; dominoes: string[] } {
  const dominoes: string[] = [];
  const now = (a: Assault) => a.years.includes(s.year) && (!a.when || a.when(w));
  const assaults = ASSAULTS.filter(now).flatMap((a): Assault[] => {
    const d = DOMINOES.find((x) => x.hits.people === a.people && x.hits.to === a.to && x.hits.years.includes(s.year) && x.when(w));
    if (!d) return [a];
    dominoes.push(d.id);
    return d.instead ? [{ ...a, ...d.instead }] : [];
  });
  return { assaults: [...assaults, ...WHAT_IF.filter(now)], dominoes };
}

function strike(s: GameState, a: Assault, all: readonly Assault[], rng: Rng, events: GameEvent[]): void {
  const foe = peopleId(a.people), to = provinceNamed(a.to), seat = seatOf(s, foe);
  // Tribes vary by a fifth either way.
  const spread = foe.kind === 'tribe' ? 0.8 + rng.next() * 0.4 : 1;
  const engaged = a.horde ? HISTORY.engaged[a.to] ?? 0.1 : 1;
  let wanted = Math.max(1, Math.round(a.force * engaged * spread));
  if (a.horde && !HISTORY.raiders.includes(a.people)) {
    // The horde already inside the empire moves on, all of it; fresh warriors only fill the gaps.
    // Provinces struck by the same people this very turn keep their share.
    const struck = all.filter((x) => x.people === a.people).map((x) => provinceNamed(x.to));
    s.provinces.forEach((p, from) => {
      if (from === seat || struck.includes(from) || waiting(s, from, foe) || bound(s, from, foe)) return;
      const count = foeCount(p, foe);
      march(s, foe, from, to, count, events, a);
      wanted -= count;
    });
  }
  // From the homeland, or from the refuge once driven out (conquest.ts). A conquered land on the way must fall first.
  if (wanted <= 0 || seat === undefined) return;
  const shield = shieldOf(s, a.people, a.to);
  if (shield !== undefined && a.horde) wanted = Math.max(1, Math.round((wanted / engaged) * CONQUESTS[PROVINCES[shield].name].land!.engaged));
  march(s, foe, seat, shield ?? to, Math.min(wanted, foeCount(s.provinces[seat], foe)), events, a);
}

/** After the Roman moves, before the battles. Mutates `s`. */
export function historicalAssaults(s: GameState, rng: Rng, events: GameEvent[]): void {
  if (!s.history) return;
  s.arrivals = [];
  comeHome(s);
  for (const people of HISTORY.raiders) {
    const foe = peopleId(people), seat = seatOf(s, foe);
    if (seat === undefined) continue;
    s.provinces.forEach((p, from) => {
      if (from !== seat && from !== homeOf(foe) && !waiting(s, from, foe) && !bound(s, from, foe)) march(s, foe, from, seat, foeCount(p, foe), events);
    });
  }
  // Geiseric's Vandals come to Italy by sea, plunder and sail away.
  for (const [people, at] of HISTORY.seaRaiders) {
    const foe = peopleId(people), seat = seatOf(s, foe), from = provinceNamed(at);
    if (s.year > 440 && seat !== undefined && !bound(s, from, foe)) march(s, foe, from, seat, foeCount(s.provinces[from], foe), events);
  }
  // The raiders have gone home and nobody has struck yet: this is the world the peoples answer to.
  const { assaults, dominoes } = calendar(s, worldOf(s));
  for (const id of dominoes) {
    if (s.dominoes?.some((x) => x.id === id)) continue;
    (s.dominoes ??= []).push({ id, year: s.year });
    events.push({ type: 'domino', id });
  }
  for (const a of assaults) if (a.chance === undefined || rng.next() < a.chance) strike(s, a, assaults, rng, events);
  // The lands taken from the barbarians: who was driven out tries to come back.
  for (const [name, { land }] of Object.entries(CONQUESTS)) {
    const at = provinceNamed(name);
    if (!land || !holds(s, at)) continue;
    const foe = peopleId(land.revenge.people), seat = seatOf(s, foe);
    const attacked = events.some((e) => (e.type === 'tribeMigration' || e.type === 'armyMigration') && e.to === at);
    if (seat !== undefined && !attacked && rng.next() < land.revenge.chance) march(s, foe, seat, at, Math.min(land.revenge.force, foeCount(s.provinces[seat], foe)), events);
  }
}
