// Talks with the barbarians (commander mode, docs/trattative-barbari.md): what each
// people offers, prices, payments, revolts. All chance here uses its own generator
// (`envoyRng`), so talks never shift the main random sequence.

import { TRIBES, type FoeId } from '../data/foes';
import { PROVINCES, isNeighbour } from '../data/provinces';
import { talksAt, type TalkTerms } from '../data/talks';
import { foesPresent, sameFoe } from './combat';
import { romanIncome } from './economy';
import type { GameEvent } from './events';
import { duesOf, fieldFoes, foeCount, isTribe, pactWith, revoltRisk, setFoeCount, type Pact } from './pacts';
import { mulberry32 } from './random';
import { YEAR_STEP, isRoman, romanUnits, type GameState } from './state';

export type TreatyKind = 'tribute' | 'annual' | 'foedus' | 'marriage' | 'pass' | 'hire' | 'swords' | 'plunder' | 'partition' | 'office' | 'market' | 'huns';
export interface Treaty {
  kind: TreatyKind;
  foe: FoeId;
  /** pass: where they go; hire: where they strike; partition: where the garrison falls back. */
  to?: number;
  /** hire: whom they strike. */
  against?: FoeId;
}

/** What history allows to say to a people in a province (data/talks.ts); null in the other games. */
export function historicalTalks(s: GameState, province: number, foe: FoeId): ReturnType<typeof talksAt> | null {
  return s.history ? talksAt(PROVINCES[province].name, foe.kind === 'tribe' ? TRIBES[foe.tribe] : foe.empire.toUpperCase(), s.year) : null;
}
export const termsFor = (s: GameState, province: number, foe: FoeId, kind: TreatyKind): TalkTerms | undefined => historicalTalks(s, province, foe)?.terms.find((t) => t.kind === kind);

/** Tribes or armies worth one Roman unit on the field. */
const EVEN = { tribe: 2.25, armenii: 1.1, persii: 0.75 };
export const evenFor = (f: FoeId): number => (f.kind === 'tribe' ? EVEN.tribe : EVEN[f.empire]);

/** What each people puts on the table, besides war. */
export function offersOf(foe: FoeId): TreatyKind[] {
  if (foe.kind === 'empire') return foe.empire === 'persii' ? ['tribute', 'annual', 'partition'] : ['tribute'];
  if (isTribe(foe, 'HUNNI')) return ['annual', 'hire'];
  if (isTribe(foe, 'VISIGOTHI')) return ['foedus', 'tribute', 'marriage', 'plunder'];
  if (isTribe(foe, 'OSTRAGOTHI')) return ['tribute', 'pass', 'plunder'];
  if (isTribe(foe, 'SAXONES')) return ['swords', 'foedus', 'tribute', 'pass'];
  if (isTribe(foe, 'VANDALI')) return ['foedus', 'tribute', 'pass', 'plunder'];
  return ['foedus', 'tribute', 'pass'];
}

/** Base price: 1 every 8 tribes, 3 per army, at least 3. */
export function tributeFor(foe: FoeId, count: number): number {
  return Math.max(3, foe.kind === 'tribe' ? Math.ceil(count / 8) : 3 * count);
}
/** Paid at once from the province's savings. A foedus is paid from the next income. */
export function treatyPrice(s: GameState, province: number, kind: TreatyKind, foe: FoeId): number {
  const base = tributeFor(foe, foeCount(s.provinces[province], foe));
  if (kind === 'foedus' || kind === 'partition') return 0;
  if (kind === 'plunder') return s.provinces[province].savings; // whatever there is
  if (kind === 'market') return 1;
  if (kind === 'marriage') return base * 2;
  const terms = termsFor(s, province, foe, kind);
  if (terms) return Math.ceil(base * (terms.price ?? 1));
  if (kind === 'pass') return base * 3; // for good, not for two turns: cheaper than this it beat every other choice
  return base;
}

/** Tribes (or armies) the hired Huns destroy. */
export function hireDamage(huns: number, against: FoeId): number {
  return Math.floor(huns / (against.kind === 'tribe' ? 3 : 10));
}
/** Tribes (or armies) the Huns called from beyond the border destroy: half of them. */
export const hunsDamage = (count: number): number => Math.ceil(count / 2);
/** Enemies the hired people can be sent against: here or next door, not at peace with Rome. */
export function hireTargets(s: GameState, province: number, foe: FoeId): { to: number; against: FoeId }[] {
  return [province, ...PROVINCES[province].neighbours].flatMap((to) =>
    foesPresent(s.provinces[to])
      .filter((f) => !sameFoe(f, foe) && !(pactWith(s, to, f) && pactWith(s, to, f)!.kind !== 'refusal'))
      .map((against) => ({ to, against })));
}

/** Picts or Scots the hired Saxons go for: the strongest here, or else next door. */
export function swordsTarget(s: GameState, province: number): { to: number; against: FoeId } | undefined {
  const strongest = (places: readonly number[]) => places.flatMap((to) => fieldFoes(s, to).filter((f) => isTribe(f, 'PICTI') || isTribe(f, 'SCOTI')).map((against) => ({ to, against })))
    .sort((a, b) => foeCount(s.provinces[b.to], b.against) - foeCount(s.provinces[a.to], a.against))[0];
  return strongest([province]) ?? strongest(PROVINCES[province].neighbours);
}
/** The Saxons strike (a third of their number) and send for kinsmen (+10%). Mutates `s`. */
function swordsStrike(s: GameState, province: number, foe: FoeId): { to: number; against: FoeId; destroyed: number } | undefined {
  const p = s.provinces[province], count = foeCount(p, foe), target = swordsTarget(s, province);
  setFoeCount(p, foe, count + Math.ceil(count / 10));
  if (!target) return undefined;
  const there = s.provinces[target.to], before = foeCount(there, target.against), left = Math.max(0, before - hireDamage(count, target.against));
  setFoeCount(there, target.against, left);
  return { ...target, destroyed: before - left };
}

/** False when the income to come and the savings cannot pay one more third, besides the pacts already paid from here. */
export function canPayFoedus(s: GameState, province: number, share = 3): boolean {
  const p = s.provinces[province], income = romanIncome(p, province, s.history), part = (n = 3) => Math.max(1, Math.floor(income / n));
  const owed = (s.pacts ?? []).filter((x) => x.province === province && x.until > s.year)
    .reduce((n, x) => n + (x.kind === 'foedus' ? part(x.share) : x.kind === 'annual' || x.kind === 'swords' ? x.price : 0), 0);
  return income + p.savings >= owed + part(share);
}

/** Kinds on offer now with a people in a province (the money may still be missing). */
export function openOffers(s: GameState, province: number, foe: FoeId): TreatyKind[] {
  if (pactWith(s, province, foe)) return [];
  const talks = historicalTalks(s, province, foe);
  return (talks ? talks.terms.map((t): TreatyKind => t.kind) : offersOf(foe)).filter((k) => (k !== 'marriage' || !s.married) && (k !== 'hire' || hireTargets(s, province, foe).length > 0)
    && (k !== 'foedus' || canPayFoedus(s, province, termsFor(s, province, foe, k)?.share))
    && (k !== 'huns' || s.hunsHired !== s.year)
    && (k !== 'swords' || !!swordsTarget(s, province)) && (k !== 'partition' || retreatsFrom(s, province).length > 0));
}

/** Null when the treaty can be signed, or the reason why not. */
export function treatyError(s: GameState, province: number, t: Treaty): string | null {
  if (!fieldFoes(s, province).some((f) => sameFoe(f, t.foe)) || !openOffers(s, province, t.foe).includes(t.kind)) return 'They will not talk about that.';
  if (treatyPrice(s, province, t.kind, t.foe) > s.provinces[province].savings) return 'THERE IS NOT ENOUGH MONEY FOR THAT.';
  const way = termsFor(s, province, t.foe, 'pass')?.to;
  if (t.kind === 'pass' && way && PROVINCES[t.to ?? -1]?.name !== way) return 'DESTINATION TOO FAR';
  if (t.kind === 'pass' && (t.to === undefined || !isNeighbour(province, t.to))) return 'DESTINATION TOO FAR';
  if (t.kind === 'partition' && !retreatsFrom(s, province).includes(t.to ?? -1)) return 'No Roman province to fall back to.';
  if (t.kind === 'hire' && !hireTargets(s, province, t.foe).some((x) => x.to === t.to && !!t.against && sameFoe(x.against, t.against))) return 'FOE NOT IN PROVINCE';
  return null;
}

/** Signs a treaty already checked with treatyError. Mutates `s`. */
export function signTreaty(s: GameState, province: number, t: Treaty, events: GameEvent[]): void {
  const p = s.provinces[province];
  const count = foeCount(p, t.foe);
  const price = treatyPrice(s, province, t.kind, t.foe);
  p.savings -= price;
  const event: GameEvent & { type: 'treaty' } = { type: 'treaty', province, foe: t.foe, kind: t.kind, price };
  events.push(event);
  const pact = (x: Partial<Pact> & Pick<Pact, 'kind' | 'until'>) => (s.pacts ??= []).push({ province, foe: t.foe, price: 0, size: count, ...x });
  const FOREVER = 9999;
  if (t.kind === 'tribute') pact({ kind: 'tribute', until: s.year + YEAR_STEP });
  else if (t.kind === 'annual') pact({ kind: 'annual', until: FOREVER, price: nextPrice(t.foe, price), everywhere: t.foe.kind === 'empire' });
  else if (t.kind === 'foedus') {
    const { share, risk, guard } = termsFor(s, province, t.foe, 'foedus') ?? {};
    pact({ kind: 'foedus', until: FOREVER, ...(share ? { share } : {}), ...(risk ? { risk } : {}), ...(guard ? { guard } : {}) });
  } else if (t.kind === 'office' || t.kind === 'market') pact({ kind: t.kind, until: s.year + 2 * YEAR_STEP });
  else if (t.kind === 'huns') {
    event.destroyed = hunsDamage(count);
    setFoeCount(p, t.foe, count - event.destroyed);
    s.hunsHired = s.year;
  }
  else if (t.kind === 'marriage') {
    pact({ kind: 'marriage', until: s.year + 2 * YEAR_STEP, everywhere: true });
    s.married = true;
  } else if (t.kind === 'plunder') pact({ kind: 'plunder', until: s.year + YEAR_STEP });
  else if (t.kind === 'swords') {
    Object.assign(event, swordsStrike(s, province, t.foe));
    pact({ kind: 'swords', until: FOREVER, price, since: s.year });
  } else if (t.kind === 'partition') {
    event.to = t.to;
    pact({ kind: 'partition', until: s.year + 4 * YEAR_STEP, everywhere: true });
    abandon(s, province, t.to!, events);
  } else if (t.kind === 'pass') {
    event.to = t.to;
    setFoeCount(p, t.foe, 0);
    const there = s.provinces[t.to!];
    setFoeCount(there, t.foe, foeCount(there, t.foe) + count);
  } else {
    const there = s.provinces[t.to!];
    const before = foeCount(there, t.against!);
    const left = Math.max(0, before - hireDamage(count, t.against!));
    setFoeCount(there, t.against!, left);
    Object.assign(event, { to: t.to, against: t.against, destroyed: before - left });
    setFoeCount(p, t.foe, count + Math.ceil(count / 10)); // paid in gold and loot, they grow
    pact({ kind: 'tribute', until: s.year });
  }
}

/** The Hunnic tribute grows by half at every renewal; the Persian one is fixed. */
function nextPrice(foe: FoeId, paid: number): number {
  return isTribe(foe, 'HUNNI') ? Math.ceil(paid * 1.5) : paid;
}

function envoyRoll(s: GameState): number {
  const [value, next] = mulberry32(s.envoyRng ?? s.rngState ^ 0x5f3759df);
  s.envoyRng = next;
  return value;
}

/** Coins a general can be bribed with, and the highest roll of a die that wins him over. */
export interface BribeOffer { coins: number; upTo: number }
export const BRIBES = [{ coins: 1, upTo: 2 }, { coins: 2, upTo: 4 }] as const;

/** Bribes within reach. Only for who cannot afford the regular tribute: it would never be worth its price otherwise. */
export function bribesFor(s: GameState, province: number, foe: FoeId): BribeOffer[] {
  if (!fieldFoes(s, province).some((f) => sameFoe(f, foe)) || pactWith(s, province, foe)) return [];
  const { savings } = s.provinces[province];
  const talks = historicalTalks(s, province, foe);
  if (talks) return talks.odds ? BRIBES.map((b, i) => ({ ...b, upTo: talks.odds![i] })).filter((b) => b.coins <= savings) : [];
  return tributeFor(foe, foeCount(s.provinces[province], foe)) <= savings ? [] : BRIBES.filter((b) => b.coins <= savings);
}

/** Pays the general and rolls the die: peace here for this turn, or no more talks. The money is gone either way. Mutates `s`. */
export function bribe(s: GameState, province: number, foe: FoeId, { coins, upTo }: BribeOffer, events: GameEvent[]): void {
  const p = s.provinces[province];
  p.savings -= coins;
  const roll = 1 + Math.floor(envoyRoll(s) * 6), accepted = roll <= upTo;
  (s.pacts ??= []).push({ province, foe, kind: accepted ? 'bribe' : 'refusal', until: s.year, price: 0, size: foeCount(p, foe), ...(accepted ? {} : { bribed: true }) });
  events.push({ type: 'bribe', province, foe, coins, roll, accepted });
}

function breakPact(s: GameState, x: Pact): void {
  s.pacts = s.pacts!.filter((y) => y !== x);
  s.pacts.push({ province: x.province, foe: x.foe, kind: 'refusal', until: s.year, price: 0, size: 0 });
}

/**
 * Start of a province's income step: expired pacts lapse, recurring ones are charged
 * (`due`, taken from the money of this step), federates may revolt. Mutates `s`.
 */
export function settlePacts(s: GameState, province: number, events: GameEvent[]): void {
  if (!s.pacts?.length) return;
  const p = s.provinces[province];
  const roman = isRoman(p);
  s.pacts = s.pacts.filter((x) => x.until >= s.year && (x.province !== province || x.kind === 'marriage' || x.kind === 'partition' || (roman && (x.everywhere || foeCount(p, x.foe) > 0))));
  if (!roman) return;
  // Huns first: their retaliation lowers the income the others are paid from.
  const recurring = s.pacts.filter((y) => y.province === province && (y.kind === 'annual' || y.kind === 'foedus' || y.kind === 'swords' || y.kind === 'plunder'));
  recurring.sort((a, b) => Number(isTribe(b.foe, 'HUNNI')) - Number(isTribe(a.foe, 'HUNNI')));
  for (const x of recurring) {
    const income = romanIncome(p, province, s.history);
    const money = income + p.savings - duesOf(s, province);
    const flat = x.kind === 'annual' || x.kind === 'swords'; // a sum agreed, not a share of the income
    const share = Math.max(1, Math.floor(income / (x.kind === 'plunder' ? 2 : x.share ?? 3)));
    // Plunderers take what they find: they are never "unpaid".
    const due = flat ? x.price : x.kind === 'plunder' ? Math.min(share, Math.max(0, money)) : share;
    x.unpaid = due > money;
    if (!x.unpaid) {
      x.due = due;
      if (x.kind === 'annual') x.price = nextPrice(x.foe, due);
    } else if (flat) {
      breakPact(s, x);
      if (isTribe(x.foe, 'HUNNI')) setFoeCount(p, x.foe, Math.floor(foeCount(p, x.foe) * 1.25)); // retaliation
      events.push({ type: 'pactBroken', province, foe: x.foe, why: 'unpaid' });
      continue;
    }
    if ((x.kind === 'foedus' || x.kind === 'swords') && envoyRoll(s) * 100 < revoltRisk(s, x)) {
      breakPact(s, x);
      const vandals = isTribe(x.foe, 'VANDALI') && !s.history; // historical games: assaults.ts moves them
      const near = PROVINCES[province].neighbours.filter((n) => isRoman(s.provinces[n]));
      let to: number | undefined;
      if (vandals && near.length) {
        to = near[Math.floor(envoyRoll(s) * near.length)];
        const half = Math.floor(foeCount(p, x.foe) / 2);
        setFoeCount(p, x.foe, foeCount(p, x.foe) - half);
        setFoeCount(s.provinces[to], x.foe, foeCount(s.provinces[to], x.foe) + half);
      }
      events.push({ type: 'pactBroken', province, foe: x.foe, why: vandals ? 'betrayal' : 'revolt', to });
    } else if (x.kind === 'swords') {
      const hit = swordsStrike(s, province, x.foe);
      if (hit) events.push({ type: 'swords', province, foe: x.foe, ...hit });
    }
  }
}

/** The player tears up a pact: they take the field this turn. Mutates `s`. */
export function denounce(s: GameState, province: number, foe: FoeId, events: GameEvent[]): boolean {
  const x = pactWith(s, province, foe);
  if (!x || x.kind === 'refusal') return false;
  breakPact(s, x);
  s.pacts![s.pacts!.length - 1].province = province;
  events.push({ type: 'pactBroken', province, foe, why: 'denounced' });
  return true;
}

/** Records the payments of the income step just decided. Mutates `s`. */
export function closeDues(s: GameState, province: number, events: GameEvent[]): void {
  for (const x of s.pacts ?? []) {
    if (x.province !== province || !x.due) continue;
    events.push({ type: 'pactPaid', province, foe: x.foe, amount: x.due });
    delete x.due;
  }
}

// ---- Abandoning a province --------------------------------------------------------

/** Roman provinces next door, where the garrison can fall back. None: no way out. */
export const retreatsFrom = (s: GameState, province: number): number[] => PROVINCES[province].neighbours.filter((n) => isRoman(s.provinces[n]));

/**
 * Leaves the province to whoever is in it. Mobile legions, cavalry, auxilia and savings go to a
 * neighbour through the usual transit buffers, emptied when all battles are over (engine.ts), so
 * nobody fights twice in a turn. Static legions cannot be moved: they disband. Mutates `s`.
 */
export function abandon(s: GameState, province: number, to: number, events: GameEvent[]): void {
  const p = s.provinces[province];
  events.push({ type: 'abandon', province, to, forces: { mob: p.mob, cav: p.cav, aux: p.aux }, disbanded: p.stat, money: p.savings });
  for (const k of ['mob', 'cav', 'aux'] as const) {
    s.moving[to][k] += p[k];
    p[k] = 0;
  }
  s.transfers[to] += p.savings;
  p.savings = 0;
  p.stat = 0;
}

// ---- Counsel --------------------------------------------------------------------

/** Roman units for each enemy equivalent on the field (1 = even). */
export function fieldRatio(s: GameState, province: number, without?: FoeId, units = romanUnits(s.provinces[province])): number {
  const p = s.provinces[province];
  const foes = fieldFoes(s, province).filter((f) => !without || !sameFoe(f, without)).reduce((n, f) => n + foeCount(p, f) / evenFor(f), 0);
  return foes ? units / foes : Infinity;
}

/** Below this ratio the legates usually lose (tools/aoe/campione.ts). */
export const FIGHT_ABOVE = 1.15;

/** Below this ratio a battle is lost for sure (tools/aoe/campione.ts). */
export const HOPELESS = 0.7;
/** Where the adviser would fall back when talks cannot help: only to save mobile legions. */
export function adviseRetreat(s: GameState, province: number): number | null {
  if (s.provinces[province].mob === 0 || fieldRatio(s, province) >= HOPELESS || advise(s, province)) return null;
  const near = retreatsFrom(s, province).sort((a, b) => PROVINCES[b].income - PROVINCES[a].income);
  return near[0] ?? null;
}

/** What the adviser (and the computer) would do: the next treaty to sign, or null to fight. */
export function advise(s: GameState, province: number, fightAbove = FIGHT_ABOVE): Treaty | null {
  if (fieldRatio(s, province) >= fightAbove) return null;
  const p = s.provinces[province];
  const foes = fieldFoes(s, province).sort((a, b) => foeCount(p, b) / evenFor(b) - foeCount(p, a) / evenFor(a));
  const settled = (s.pacts ?? []).some((x) => x.province === province && x.kind === 'foedus');
  for (const foe of foes) {
    const options = openOffers(s, province, foe).filter((k) => treatyPrice(s, province, k, foe) <= p.savings);
    const order: TreatyKind[] = settled ? ['marriage', 'market', 'office', 'tribute', 'annual', 'pass', 'foedus'] : ['marriage', 'market', 'office', 'foedus', 'tribute', 'annual', 'pass'];
    const kind = order.find((k) => options.includes(k));
    if (!kind) continue;
    if (kind !== 'pass') return { kind, foe };
    const way = termsFor(s, province, foe, 'pass')?.to;
    if (way) return { kind, foe, to: PROVINCES.findIndex((p) => p.name === way) };
    // Out of the empire if possible.
    const near = PROVINCES[province].neighbours;
    return { kind, foe, to: near.find((n) => !isRoman(s.provinces[n])) ?? near[0] };
  }
  return null;
}

