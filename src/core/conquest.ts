// Historical commander games, rule R-33: the lands of data/conquests.ts can be taken. A people attacked at
// home leaves a garrison in its fort and withdraws; from its refuge it goes on raiding, and tries to come back.
// While Rome holds the land, the hordes behind it must get through it first (assaults.ts).

import { INITIAL_ARMIES, INITIAL_TRIBES, type FoeId } from '../data/foes';
import { CONQUESTS, type Conquest } from '../data/conquests';
import { INITIAL_ROMAN_PROVINCES, PROVINCES } from '../data/provinces';
import { foesPresent } from './combat';
import type { GameEvent } from './events';
import { fieldFoes, foeCount, setFoeCount } from './pacts';
import { isRoman, type GameState } from './state';

export const provinceNamed = (name: string): number => PROVINCES.findIndex((p) => p.name === name);
export const conquestAt = (province: number): Conquest | undefined => CONQUESTS[PROVINCES[province].name];

export function homeOf(foe: FoeId): number {
  return foe.kind === 'tribe' ? INITIAL_TRIBES.find((x) => x.tribe === foe.tribe)!.province : INITIAL_ARMIES.find((x) => x.empire === foe.empire)!.province;
}

/** Roman, and not just besieged: the fort has been taken. */
export const holds = (s: GameState, province: number): boolean => isRoman(s.provinces[province]) && !s.sieges?.includes(province);

/** Where the people's warriors start from: home, or the refuge once they have been driven out. Undefined when there is none left. */
export function seatOf(s: GameState, foe: FoeId): number | undefined {
  const home = homeOf(foe);
  if (!s.displaced?.includes(home)) return holds(s, home) ? undefined : home;
  const refuges = conquestAt(home)!.land!.refuge.map(provinceNamed).filter((r) => !isRoman(s.provinces[r]));
  return refuges.find((r) => foeCount(s.provinces[r], foe) > 0) ?? refuges[0];
}

/** How many of each people at war would hold the fort if the legions came now. */
export function garrison(s: GameState, province: number): { foe: FoeId; count: number }[] {
  const p = s.provinces[province], foes = fieldFoes(s, province).map((foe) => ({ foe, count: foeCount(p, foe) }));
  const cap = s.history && s.commander ? conquestAt(province)?.land?.garrison : undefined;
  const all = foes.reduce((n, x) => n + x.count, 0); // tribes, or the armies of Armenia
  if (cap === undefined || all <= cap || isRoman(p)) return foes;
  return foes.map((x) => ({ ...x, count: Math.max(1, Math.round((x.count * cap) / all)) }));
}

/** The legions are at the gates (`stay`: garrison() just before they came): the others leave. Mutates `s`. */
export function withdraw(s: GameState, province: number, stay: ReturnType<typeof garrison>, events: GameEvent[]): void {
  const p = s.provinces[province], land = conquestAt(province)?.land;
  if (!land || !s.history || !s.commander) return;
  for (const { foe, count } of stay) {
    const leaving = foeCount(p, foe) - count;
    if (leaving < 1) continue;
    const to = land.refuge.map(provinceNamed).find((r) => !isRoman(s.provinces[r]));
    setFoeCount(p, foe, count);
    // Nowhere to go: they submit to Rome.
    if (to !== undefined) setFoeCount(s.provinces[to], foe, foeCount(s.provinces[to], foe) + leaving);
    events.push({ type: 'withdraw', province, foe, ...(to === undefined ? {} : { to }) });
  }
  if (!s.displaced?.includes(province)) s.displaced = [...(s.displaced ?? []), province];
}

/** Lands lost again: their peoples come home. Mutates `s`. */
export function comeHome(s: GameState): void {
  for (const home of s.displaced ?? []) {
    if (isRoman(s.provinces[home])) continue;
    for (const from of conquestAt(home)!.land!.refuge.map(provinceNamed)) {
      if (isRoman(s.provinces[from])) continue;
      for (const foe of foesPresent(s.provinces[from])) {
        if (homeOf(foe) !== home) continue;
        const n = foeCount(s.provinces[from], foe);
        setFoeCount(s.provinces[from], foe, 0);
        setFoeCount(s.provinces[home], foe, foeCount(s.provinces[home], foe) + n);
      }
    }
  }
  s.displaced = s.displaced?.filter((home) => isRoman(s.provinces[home]));
}

/** The conquered land that a people must get through to reach a province. */
export function shieldOf(s: GameState, foePeople: string, to: string): number | undefined {
  const name = Object.keys(CONQUESTS).find((n) => {
    const land = CONQUESTS[n].land;
    return land && land.covers.includes(to) && (land.peoples as readonly string[]).includes(foePeople) && holds(s, provinceNamed(n));
  });
  return name === undefined ? undefined : provinceNamed(name);
}

/** End of the turn: keeps the years each barbarian land was in Roman hands. Mutates `s`. */
export function recordConquests(s: GameState): void {
  if (!s.history) return;
  for (let i = INITIAL_ROMAN_PROVINCES; i < PROVINCES.length; i++) {
    if (!holds(s, i)) continue;
    const list = (s.conquests ??= []), last = list.filter((c) => c.province === i).at(-1);
    if (last && last.to === s.year - 5) last.to = s.year;
    else list.push({ province: i, from: s.year, to: s.year });
  }
}
