// Il turno dei movimenti di chi prova a conquistare, per partite.ts: da ogni provincia senza nemici si guarda alle terre
// dei barbari accanto; se le legioni mobili disponibili (anche da più province) valgono almeno `soglia` volte chi le tiene, si va.
import { evenFor } from '../../src/core/diplomacy';
import { evaluateIncome } from '../../src/core/economy';
import { submitIncome, submitMovement } from '../../src/core/engine';
import type { GameEvent } from '../../src/core/events';
import { garrison } from '../../src/core/conquest';
import { hostilePresence, isRoman, type GameState } from '../../src/core/state';
import { autoIncomeDecisions, autoTurn } from '../../src/ui/autoTurn';
import { PROVINCES } from '../../src/data/provinces';

/**
 * Le entrate di chi vuole una terra precisa: le province accanto tengono mobili le loro legioni, ne reclutano una a turno
 * e spendono l'avanzo in cavalleria e ausiliari; le vicine di queste mandano il denaro che non usano. Le altre fanno come Auto.
 */
export function preparativi(start: GameState, obiettivo: number): { state: GameState; events: GameEvent[] } {
  if (obiettivo < 0 || start.phase !== 'income') return autoTurn(start, undefined, true);
  const events: GameEvent[] = [], base = PROVINCES[obiettivo].neighbours.filter((n) => isRoman(start.provinces[n]));
  let state = start;
  while (state.phase === 'income') {
    const L = state.province, qui = base.includes(L);
    let d = autoIncomeDecisions(state, L);
    const prova = (x: Partial<typeof d>) => { const n = { ...d, ...x }, e = evaluateIncome(state, L, n); if (e.ok && e.value.savings >= 0 && !e.value.afterUpkeep.disbandedMob) d = n; return e.ok; };
    if (qui) {
      d = { ...d, convert: 0, recruitLegion: false, recruitStatic: false, cavalry: 0, auxilia: 0 };
      const e0 = evaluateIncome(state, L, d);
      // Se non riesce a pagarle tutte mobili, ne rende statiche il meno possibile.
      if (!e0.ok || e0.value.afterUpkeep.disbandedMob + e0.value.afterUpkeep.disbandedStat > 0) {
        d = autoIncomeDecisions(state, L);
        // Convertire costa: a volte ne restano di più mobili se qualcuna si scioglie.
        const mob = (n: typeof d) => { const e = evaluateIncome(state, L, n); return e.ok ? e.value.afterLegion.mob : -1; };
        const tieni = { ...d, convert: 0, recruitLegion: false, recruitStatic: false, cavalry: 0, auxilia: 0, transfers: [] };
        if (process.env.RADUNA && mob(tieni) > mob(d)) d = tieni;
      }
      prova({ recruitLegion: true });
      prova({ recruitStatic: !state.provinces[L].stat });
      for (let k = 1; k < 20; k++) if (!prova({ cavalry: k })) break;
      for (let k = 1; k < 20; k++) if (!prova({ auxilia: k })) break;
    } else {
      const a = PROVINCES[L].neighbours.find((n) => base.includes(n)), e = evaluateIncome(state, L, d);
      // RADUNA: niente reclute né conversioni, tutto il denaro va a chi parte.
      if (process.env.RADUNA && a !== undefined && !isRoman(state.provinces[obiettivo])) {
        const n = { ...d, convert: 0, recruitLegion: false, recruitStatic: false, cavalry: 0, auxilia: 0, transfers: [] }, x = evaluateIncome(state, L, n);
        if (x.ok && !x.value.afterUpkeep.disbandedMob && x.value.savings > 0) { d = n; prova({ transfers: [{ to: a, amount: x.value.savings }] }); }
      } else if (a !== undefined && e.ok && e.value.savings > 4) prova({ transfers: [{ to: a, amount: e.value.savings - 4 }] });
    }
    const r = submitIncome(state, d);
    if (!r.ok) throw new Error(r.error);
    state = r.state;
    events.push(...r.events);
  }
  return { state, events };
}

export function conquiste(start: GameState, soglia: number, obiettivo = -1): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [], ordini = new Map<number, { to: number; mob: number }>();
  // Quanto serve per ogni terra, e chi può mandarlo: una legione resta di guardia dove non ce ne sono di statiche.
  const terre = PROVINCES.flatMap((_, to) => {
    if (isRoman(start.provinces[to]) || (obiettivo >= 0 && to !== obiettivo)) return [];
    const forza = garrison(start, to).reduce((n, x) => n + x.count / evenFor(x.foe), 0);
    return [{ to, serve: Math.max(1, Math.ceil(forza * soglia)) }];
  }).sort((a, b) => a.serve - b.serve);
  for (const { to, serve } of terre) {
    const da = PROVINCES.flatMap((p, from) => {
      const q = start.provinces[from];
      if (!p.neighbours.includes(to) || !isRoman(q) || hostilePresence(q) || ordini.has(from) || from < start.province) return [];
      const mob = q.mob - (q.stat ? 0 : 1);
      return mob > 0 ? [{ from, mob, altri: q.cav + q.aux }] : [];
    }).sort((a, b) => b.mob - a.mob);
    if (da.reduce((n, x) => n + x.mob + x.altri, 0) < serve) continue;
    let manca = serve;
    for (const x of da) if (manca > 0) { const mob = Math.min(x.mob, manca); ordini.set(x.from, { to, mob }); manca -= mob + x.altri; }
  }
  // RADUNA=1: finché non si attacca, le legioni mobili di tutto l'impero marciano verso le province accanto all'obiettivo.
  if (process.env.RADUNA && obiettivo >= 0 && !isRoman(start.provinces[obiettivo])) {
    const passi = new Map<number, number>(PROVINCES[obiettivo].neighbours.filter((n) => isRoman(start.provinces[n])).map((n) => [n, 0]));
    for (const [n, d] of passi) for (const k of PROVINCES[n].neighbours) if (!passi.has(k) && isRoman(start.provinces[k])) passi.set(k, d + 1);
    for (const [n, d] of passi) {
      const q = start.provinces[n], mob = q.mob - (q.stat ? 0 : 1), to = PROVINCES[n].neighbours.find((k) => passi.get(k) === d - 1);
      if (d > 0 && mob > 0 && to !== undefined && n >= start.province && !hostilePresence(q) && !ordini.has(n)) ordini.set(n, { to, mob });
    }
  }
  let state = start;
  while (state.phase === 'movement') {
    const o = ordini.get(state.province), r = submitMovement(state, o ? [{ to: o.to, mob: Math.min(o.mob, state.provinces[state.province].mob), cav: state.provinces[state.province].cav, aux: state.provinces[state.province].aux }] : []);
    if (!r.ok) throw new Error(r.error);
    state = r.state;
    events.push(...r.events);
  }
  return { state, events };
}
