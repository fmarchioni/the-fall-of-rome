// What the senator can propose to speed up the game: each proposal is a new plan, made of
// ordinary decisions that the player can still change on the map one by one. No DOM here;
// the questions are asked by decisionPanel.ts.

import { COST, romanIncome } from '../core/economy';
import { fieldFoes } from '../core/pacts';
import { foesPresent } from '../core/combat';
import { isRoman, type GameState } from '../core/state';
import { PROVINCES } from '../data/provinces';
import { talksReserve } from './autoTurn';
import { changed, halfMobile, playIncome, type IncomePlan, type Stop } from './incomePlan';
import { available, planned, setMove, type PlannedMove } from './movePlan';
import { listed, provinceFrom, provinceName, provinceThe } from './text';

export interface Advice<P> {
  text: string;
  /** The plan if the player says yes. */
  plan: P;
  /** Province the proposal is about, when it is about one. */
  about?: number;
}

/** In the order they are made: each one works on the money the others leave. */
export const INCOME_ADVICE = ['half', 'disband', 'recruit', 'auxilia', 'send'] as const;
export type IncomeAdvice = (typeof INCOME_ADVICE)[number];

/** Coins to spare from which it is worth sending them away, and provinces that send in one proposal. */
const IDLE = 5;
const SENDERS = 3;

/** How exposed a province is, from what the player sees on the map: enemies inside weigh more than those next door. */
export function danger(s: GameState, id: number): number {
  const next = PROVINCES[id].neighbours.filter((n) => !isRoman(s.provinces[n]) && foesPresent(s.provinces[n]).length > 0);
  return 3 * fieldFoes(s, id).length + next.length;
}

const lost = ({ ev }: Pick<Stop, 'ev'>) => ev.afterUpkeep.disbandedMob + ev.afterUpkeep.disbandedStat;
/** Savings the province needs next turn, on top of its income, to keep its legions. */
function shortNextTurn({ state, ev }: Stop, legions = ev.afterLegion.mob): number {
  const income = ev.money - state.provinces[state.province].savings;
  return ev.afterLegion.stat * COST.staticUpkeep + legions * COST.legionUpkeep - income;
}

/**
 * A proposal for the income phase, or null when there is nothing to propose. Recruits and
 * auxilia leave alone the provinces in `mine`, those the player has changed by hand, and
 * keep the money for the talks (commander mode).
 */
export function incomeAdvice(s: GameState, plan: IncomePlan, kind: IncomeAdvice, mine: ReadonlySet<number>): Advice<IncomePlan> | null {
  if (kind === 'half') {
    const half = halfMobile(s, plan);
    return half.legions ? { text: 'Ave Cesare. Volete convertire in automatico metà delle legioni statiche in mobili?', plan: half.plan } : null;
  }
  const { stops } = playIncome(s, plan);
  const orders = { ...plan.orders };
  const where: number[] = [];
  const give = (id: number, d: Stop['d']) => {
    orders[id] = d;
    where.push(id);
  };
  const done = (text: string): Advice<IncomePlan> | null => (where.length ? { text, plan: { ...plan, orders } } : null);
  const names = () => listed(where.map(provinceName));

  if (kind === 'disband') {
    let made = 0;
    for (const [id, at] of stops) {
      let fewest = lost(at);
      let best: Stop['d'] | null = null;
      for (let convert = at.d.convert + 1; fewest > 0 && convert <= at.ev.convertMax; convert++) {
        const d = changed(at, { convert });
        if (!d) continue;
        const n = lost(playIncome(at.state, { orders: { [id]: d }, broken: [] }).stops.get(id)!);
        if (n < fewest) [fewest, best] = [n, d];
      }
      if (!best) continue;
      made += best.convert - at.d.convert;
      give(id, best);
    }
    return done(`In ${names()} manca il denaro: ${made === 1 ? 'rendo statica 1 legione' : `rendo statiche ${made} legioni`}, prima che si sciolgano?`);
  }

  if (kind === 'recruit') {
    const fixed: number[] = [];
    for (const [id, at] of stops) {
      if (mine.has(id) || at.d.recruitLegion || at.d.recruitStatic) continue;
      // Where a mobile legion costs too much, a static one may still be within reach.
      const left = at.ev.savings - COST.staticLegion;
      if (left >= Math.max(talksReserve(at.state, id), shortNextTurn(at) + COST.staticUpkeep) && at.ev.savings - COST.legion < Math.max(talksReserve(at.state, id), shortNextTurn(at, at.ev.afterLegion.mob + 1))) {
        const d = changed(at, { recruitStatic: true });
        if (d?.recruitStatic) { give(id, d); fixed.push(id); }
        continue;
      }
      const after = at.ev.savings - COST.legion;
      if (after < Math.max(talksReserve(at.state, id), shortNextTurn(at, at.ev.afterLegion.mob + 1))) continue;
      const d = changed(at, { recruitLegion: true });
      if (d?.recruitLegion) give(id, d);
    }
    return done(`Recluto una legione in ogni provincia che può mantenerla? ${where.length === 1 ? 'È' : 'Sono'} ${names()}.${fixed.length && fixed.length < where.length ? ` Sarà statica, che costa meno, in ${listed(fixed.map(provinceName))}.` : fixed.length ? ' Statica, che costa meno.' : ''}`);
  }

  if (kind === 'auxilia') {
    let made = 0;
    for (const [id, at] of stops) {
      if (mine.has(id) || !fieldFoes(at.state, id).length) continue;
      const keep = Math.max(talksReserve(at.state, id), shortNextTurn(at));
      const room = Math.floor(at.ev.afterLegion.mob / 2) - at.d.auxilia;
      const n = Math.min(room, Math.floor((at.ev.savings - keep) / COST.auxilia));
      const d = n > 0 ? changed(at, { auxilia: at.d.auxilia + n }) : null;
      if (!d) continue;
      made += n;
      give(id, d);
    }
    return done(`Ci sono nemici in ${names()}: spendo l’avanzo in ausiliari? Sarebbero ${made}, per questo turno.`);
  }

  const sent: { from: number; to: number; n: number }[] = [];
  for (const [from, at] of stops) {
    const risk = danger(at.state, from);
    const n = at.ev.savings - Math.max(talksReserve(at.state, from), shortNextTurn(at));
    if (n < IDLE || at.d.transfers.length || fieldFoes(at.state, from).length) continue;
    const to = PROVINCES[from].neighbours
      .flatMap((id) => (stops.has(id) ? [{ id, at: stops.get(id)! }] : []))
      .map((x) => ({ ...x, risk: danger(x.at.state, x.id), short: shortNextTurn(x.at) - x.at.ev.savings }))
      .filter((x) => x.short > 0 || (x.risk > risk && x.at.ev.savings < at.ev.savings))
      .sort((a, b) => b.risk - a.risk || b.short - a.short)[0];
    if (to) sent.push({ from, to: to.id, n });
  }
  sent.sort((a, b) => b.n - a.n).splice(SENDERS);
  // Two provinces never swap their coins.
  for (const x of sent.filter((a) => !sent.some((b) => b.from === a.to && b.to === a.from && b.n > a.n))) {
    const d = changed(stops.get(x.from)!, { transfers: [{ to: x.to, amount: x.n }] });
    if (d) give(x.from, d);
  }
  const made = sent.filter((x) => where.includes(x.from));
  return done(made.length === 1
    ? `${provinceThe(made[0].from, true)} ha ${made[0].n} monete ferme: le mando in ${provinceName(made[0].to)}?`
    : `Ci sono monete ferme. Ne mando ${listed(made.map((x) => `${x.n} ${provinceFrom(x.from)} in ${provinceName(x.to)}`))}?`);
}

/**
 * Movement phase: mobile legions from a quieter neighbour to the most exposed province, as
 * many as make the two equally strong for their danger and as the province can pay next turn.
 */
export function reinforceAdvice(s: GameState, plan: readonly PlannedMove[], skip: ReadonlySet<number>): Advice<PlannedMove[]> | null {
  const arriving = (id: number) => plan.reduce((n, m) => n + (m.to === id && m.kind === 'mob' ? m.n : 0), 0);
  const mobile = (id: number) => available(s, plan, id, 'mob') + arriving(id);
  const legions = (id: number) => s.provinces[id].stat + mobile(id);
  const roman = s.provinces.flatMap((p, id) => (isRoman(p) ? [id] : []));
  let best: { from: number; to: number; n: number; need: number } | null = null;
  for (const to of roman) {
    const risk = danger(s, to);
    if (!risk || skip.has(to)) continue;
    const p = s.provinces[to];
    const canPay = Math.floor((romanIncome(p, to, s.history) + p.savings - p.stat * COST.staticUpkeep) / COST.legionUpkeep) - mobile(to);
    const need = risk / (1 + legions(to));
    for (const from of PROVINCES[to].neighbours) {
      if (!roman.includes(from) || danger(s, from) >= risk) continue;
      const calm = 1 + danger(s, from);
      const even = Math.floor((legions(from) * (1 + risk) - legions(to) * calm) / (calm + 1 + risk));
      const n = Math.min(even, available(s, plan, from, 'mob'), legions(from) - 2, canPay);
      if (n > 0 && (!best || need > best.need || (need === best.need && n > best.n))) best = { from, to, n, need };
    }
  }
  if (!best) return null;
  const { from, to, n } = best;
  return {
    text: `${provinceThe(to, true)} è minacciata: sposto lì ${n === 1 ? '1 legione' : `${n} legioni`} ${provinceFrom(from)}?`.replace(/^(Il .*) minacciata/, '$1 minacciato'),
    plan: setMove(s, plan, { from, to, kind: 'mob', n: n + planned(plan, from, to, 'mob') }),
    about: to,
  };
}
