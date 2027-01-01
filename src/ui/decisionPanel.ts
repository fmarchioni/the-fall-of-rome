// Decision panel: income and movement are planned on the map for all the provinces at once,
// the panel lists the orders and confirms them. All numbers come from the engine's own
// functions, so the panel can never disagree with the rules.

import { COST, type IncomeDecisions } from '../core/economy';
import type { GameEvent } from '../core/events';
import { FIRST_YEAR, hostilePresence, isRoman, type GameState, type ProvinceState } from '../core/state';
import { federateAuxilia } from '../core/pacts';
import { autoTurn } from './autoTurn';
import { describeEvents } from './eventLog';
import { INCOME_ADVICE, incomeAdvice, reinforceAdvice, type Advice } from './advice';
import { EMPTY_PLAN, changed, playIncome, type IncomePlan } from './incomePlan';
import { foeFromKey, incomePactsHtml } from './treaties';
import { KIND_LABEL, type Board, type Card, type CardRow } from './mapSoldiers';
import type { Route } from './mapView';
import type { Say } from './senator';
import { KINDS, abandoned, available, setMove, type PlannedMove } from './movePlan';
import { PROVINCES } from '../data/provinces';
import { ITALY_WARNING, OUTCOME_LABEL, fmt, provinceName } from './text';

export interface DecisionCallbacks {
  /** The income decisions of all the provinces, already played: ends the phase. */
  income(played: { state: GameState; events: GameEvent[] }): void;
  /** The movements of all the provinces: ends the phase. */
  move(plan: PlannedMove[]): void;
  /** The pieces to show on the map; in the income phase also the forces and savings after the decisions. */
  board(b: Board, projected?: ReadonlyMap<number, Partial<ProvinceState>>): void;
  /** Re-opens the final summary. */
  showResult(): void;
  /** Planned movements to draw on the map. */
  routes(r: Route[]): void;
  /** The senator above the panel: instructions, advice and questions. */
  say: Say;
}

export interface DecisionPanel {
  /** "Auto": ends the phase keeping the orders given so far. */
  finish?(): void;
}

export function renderDecision(root: HTMLElement, s: GameState, cb: DecisionCallbacks): DecisionPanel {
  root.onclick = null;
  if (s.phase === 'income') return incomePanel(root, s, cb);
  if (s.phase === 'movement') return movementPanel(root, s, cb);
  if (s.phase === 'combat') return combatPanel(root, s, cb);
  const r = s.result;
  cb.say('Il vostro regno è compiuto, Cesare. Ora tocca alla storia giudicarvi.');
  root.innerHTML = `<h2>Partita conclusa</h2>
    ${r ? `<p class="outcome">${OUTCOME_LABEL[r.outcome]}</p><p>${s.history && r.fall ? `L’impero cade nel <strong>${r.fall.year} d.C.</strong>` : `Punteggio: <strong>${fmt(r.score)}</strong>`}</p>` : ''}
    <button type="button" class="primary" data-action="result">Riepilogo finale</button>
    <p class="note">Per giocare ancora usa “Nuova partita” in alto.</p>`;
  root.querySelector('[data-action="result"]')!.addEventListener('click', () => cb.showResult());
  return {};
}

/** Provinces the senator may propose to reinforce in one turn. */
const REINFORCED = 3;

interface Advised<P> {
  say: Say;
  /** The proposals still to make, one question each; null when there is nothing to propose. */
  proposals: (() => Advice<P> | null)[];
  plan(): P;
  apply(p: P): void;
  answered?(a: Advice<P>): void;
  /** What he says when he has no more proposals. */
  closing: string;
}

/**
 * The senator's proposals, one at a time with Sì and No. They are worked out again after every
 * change made by the player: call the result then. The last one accepted can be taken back
 * with one button, as long as nothing else has changed.
 */
function advise<P>({ say, proposals, plan, apply, answered, closing }: Advised<P>): (atOnce?: boolean) => void {
  let undo: { before: P; after: P } | null = null;
  let told = false;
  const ask = (atOnce = false): void => {
    const back = undo && plan() === undo.after ? undo : null;
    const answers = back ? [{ label: 'Annulla l’ultimo consiglio', run() { undo = null; apply(back.before); ask(); } }] : [];
    let a: Advice<P> | null = null;
    while (proposals.length && !(a = proposals[0]())) proposals.shift();
    const greeting = told ? '' : 'Ave Cesare. ';
    if (!a) return say(`${greeting}${closing}`, answers, atOnce);
    const { text } = a;
    const reply = (yes: boolean) => () => {
      told = true;
      const now = proposals.shift()!();
      if (now) answered?.(now);
      if (yes && now) {
        const before = plan();
        apply(now.plan);
        undo = { before, after: plan() };
      }
      ask();
    };
    say(text.startsWith('Ave') ? text : `${greeting}${text}`, [{ label: 'Sì', run: reply(true) }, { label: 'No', run: reply(false) }, ...answers], atOnce);
  };
  return ask;
}

/** Why a piece cannot go from one province to another. */
const tooFar = (from: number, to: number) => `${provinceName(to)} non confina con ${provinceName(from)}`;

// ---- Income ---------------------------------------------------------------

// Troops and money are changed on the map (mapSoldiers.ts): here the warnings, the pacts
// and the list of the money sent.

function incomePanel(root: HTMLElement, s: GameState, cb: DecisionCallbacks): DecisionPanel {
  let plan: IncomePlan = EMPTY_PLAN;
  let played = playIncome(s, plan);
  root.innerHTML = `
    <div data-out="notices"></div>
    <ul class="move-list" data-out="transfers"></ul>
    <p class="error" role="alert" data-out="error"></p>
    <button type="button" class="primary" data-action="end">Conferma entrate e spese</button>
    <div data-out="pacts"></div>`;
  const out = (n: string) => root.querySelector<HTMLElement>(`[data-out="${n}"]`)!;
  const stop = (id: number) => played.stops.get(id);
  const romans = (from: number) => PROVINCES[from].neighbours.filter((n) => isRoman(stop(from)!.state.provinces[n]));
  const sent = () => [...played.stops].flatMap(([from, { d }]) => d.transfers.map((t) => ({ from, to: t.to, kind: 'coin' as const, n: t.amount })));

  function change(next: IncomePlan): void {
    plan = next;
    played = playIncome(s, plan);
    out('error').textContent = '';
    renderTexts();
    const pieces: Board['pieces'] = [];
    const projected = new Map<number, Partial<ProvinceState>>();
    for (const [from, { state, d, ev }] of played.stops) {
      const own = { stat: ev.afterLegion.stat, mob: ev.afterLegion.mob, cav: d.cavalry, aux: d.auxilia + federateAuxilia(state, from) };
      projected.set(from, { ...own, savings: ev.savings });
      for (const kind of ['stat', ...KINDS] as const) pieces.push({ from, kind, n: own[kind], fixed: true });
      pieces.push({ from, kind: 'coin', n: ev.savings, fixed: ev.savings < 1 || !romans(from).length });
    }
    cb.board({
      pieces,
      moves: sent(),
      card,
      targets: romans,
      set({ from, to, n }) {
        const { d } = stop(from)!;
        const transfers = d.transfers.filter((t) => t.to !== to);
        if (n > 0) transfers.push({ to, amount: n });
        order(from, { ...d, transfers });
      },
      refused(w) {
        out('error').textContent = !w ? '' : PROVINCES[w.from].neighbours.includes(w.to) ? `${provinceName(w.to)} non è romana: non può ricevere denaro.` : `${tooFar(w.from, w.to)}: il denaro passa solo fra province vicine.`;
      },
    }, projected);
    cb.routes(sent().map(({ from, to }) => ({ from, to, battle: false })));
  }
  const ask = advise<IncomePlan>({
    say: cb.say,
    proposals: INCOME_ADVICE.filter((k) => k !== 'half' || s.year === FIRST_YEAR).map((k) => () => incomeAdvice(s, plan, k, mine)),
    plan: () => plan,
    apply: change,
    closing: 'Cliccate una provincia romana e usate + e − per scegliere le truppe. Trascinate le monete per mandare denaro in una provincia romana confinante.',
  });
  /** Provinces changed by hand: the senator leaves their troops alone. */
  const mine = new Set<number>();
  function order(id: number, d: IncomeDecisions): void {
    mine.add(id);
    change({ ...plan, orders: { ...plan.orders, [id]: d } });
    ask(true);
  }

  /** All the troops a province can have, always the same four; what cannot be changed now is disabled. */
  function card(id: number): Card | null {
    const at = stop(id);
    if (!at) return null;
    const { d, ev } = at;
    const to = (part: Partial<IncomeDecisions>) => {
      const next = changed(at, part);
      return next ? () => order(id, next) : undefined;
    };
    const makeMobile = to({ convert: d.convert - 1 });
    const makeStatic = to({ convert: d.convert + 1 });
    const { mob, stat } = ev.afterLegion;
    const recruit = d.recruitLegion ? undefined : to({ recruitLegion: true });
    const garrison = d.recruitStatic ? undefined : to({ recruitStatic: true });
    // − on the mobile legions undoes this turn's purchase, then turns them into static ones; + goes back the same way.
    const mobPlus = d.convert ? makeMobile : recruit;
    const mobNote = d.convert ? (makeMobile ? `${d.convert} rese statiche: + le riporta mobili` : `${d.convert} rese statiche: manca il denaro per riportarle mobili`)
      : d.recruitLegion ? `1 nuova (${COST.legion}): una per turno`
      : `${recruit ? `Una nuova costa ${COST.legion}` : `Manca il denaro per una nuova: ${COST.legion}`}${makeStatic ? '. Con − una diventa statica' : ''}`;
    const rows: CardRow[] = [{
      kind: 'mob',
      n: mob,
      minus: d.recruitLegion ? to({ recruitLegion: false }) : makeStatic,
      plus: mobPlus,
      note: `Si spostano, ${COST.legionUpkeep} a turno. ${mobNote}`,
    }, {
      kind: 'stat',
      n: stat,
      minus: d.recruitStatic ? to({ recruitStatic: false }) : undefined,
      plus: garrison,
      note: `Restano ferme, ${COST.staticUpkeep} a turno. ${d.recruitStatic ? `1 nuova (${COST.staticLegion}): una per turno` : garrison ? `Una nuova costa ${COST.staticLegion}` : `Manca il denaro per una nuova: ${COST.staticLegion}`}`,
    }];
    const temporary = (kind: 'cav' | 'aux', key: 'cavalry' | 'auxilia', per: number) => {
      const plus = to({ [key]: d[key] + 1 });
      const note = plus ? `${COST[key]} di denaro, solo per questo turno; 1 ogni ${per} mobili`
        : (d[key] + 1) * per > mob ? `Servono più mobili: 1 ogni ${per}` : `Denaro insufficiente: costa ${COST[key]}`;
      rows.push({ kind, n: d[key], minus: to({ [key]: d[key] - 1 }), plus, note });
    };
    temporary('aux', 'auxilia', 2);
    temporary('cav', 'cavalry', 3);
    return { money: ev.savings, rows };
  }

  function renderTexts(): void {
    const broke = [...played.stops].flatMap(([id, { ev }]) => {
      const u = ev.afterUpkeep;
      const lost = [u.disbandedStat && `${u.disbandedStat} statiche`, u.disbandedMob && `${u.disbandedMob} mobili`].filter(Boolean);
      return lost.length ? [`⚠ ${provinceName(id)}: denaro insufficiente, si sciolgono ${lost.join(' e ')}.${u.disbandedMob && ev.convertMax ? ' Renderne statiche alcune costa meno.' : ''}`] : [];
    });
    // What the peoples have just done, before the player decides.
    const news = describeEvents(played.events.filter((e) => e.type === 'swords' || (e.type === 'pactBroken' && e.why !== 'denounced')), s.year, new Set());
    out('notices').innerHTML = [...broke, ...news.map((l) => l.text)].map((x) => `<p class="warn">${x}</p>`).join('');
    out('transfers').innerHTML = sent()
      .map((m) => `<li><span>${m.n} denari<br><small>${provinceName(m.from)} → ${provinceName(m.to)}</small></span><button type="button" data-from="${m.from}" data-to="${m.to}" aria-label="Annulla questo invio">✕</button></li>`)
      .join('');
    out('pacts').innerHTML = [...played.stops].map(([id, { state }]) => {
      const html = incomePactsHtml(state, id);
      return html && `<div data-province="${id}">${html.replace('Popoli nella provincia', `Popoli in ${provinceName(id)}`)}</div>`;
    }).join('');
  }

  root.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b?.dataset.to !== undefined) {
      const from = Number(b.dataset.from);
      const { d } = stop(from)!;
      order(from, { ...d, transfers: d.transfers.filter((t) => t.to !== Number(b.dataset.to)) });
    } else if (b?.dataset.denounce !== undefined) {
      const province = Number(b.closest<HTMLElement>('[data-province]')!.dataset.province);
      const foe = foeFromKey(stop(province)!.state, province, b.dataset.denounce);
      if (foe && confirm('Rompere il patto? Combatteranno già in questo turno.')) {
        change({ ...plan, broken: [...plan.broken, { province, foe }] });
        ask(true);
      }
    } else if (b?.dataset.action === 'end') cb.income(played);
  };
  change(plan);
  ask();
  return { finish: () => cb.income(autoTurn(s, plan)) };
}

// ---- Movement -------------------------------------------------------------

// The soldiers are moved on the map (mapSoldiers.ts): here only the list of the orders.

function movementPanel(root: HTMLElement, s: GameState, cb: DecisionCallbacks): DecisionPanel {
  let plan: PlannedMove[] = [];
  root.innerHTML = `
    <ul class="move-list" data-out="orders"></ul>
    <p class="warn" data-out="leave"></p>
    <p class="error" role="alert" data-out="error"></p>
    <button type="button" class="primary" data-action="end"></button>`;
  const out = (n: string) => root.querySelector<HTMLElement>(`[data-out="${n}"]`)!;
  const end = root.querySelector<HTMLButtonElement>('[data-action="end"]')!;

  function change(next: PlannedMove[]): void {
    plan = next;
    out('error').textContent = '';
    out('orders').innerHTML = plan
      .map((m, i) => `<li><span>${m.n} × ${KIND_LABEL[m.kind]}<br><small>${provinceName(m.from)} → ${provinceName(m.to)}</small></span><button type="button" data-remove="${i}" aria-label="Annulla questo movimento">✕</button></li>`)
      .join('');
    const left = abandoned(s, plan).map(provinceName);
    out('leave').textContent = left.length ? `⚠ Senza legioni, non più romane: ${left.join(', ')}. Perderanno entrate e risparmio.${italyAtRisk(plan) ? ` ${ITALY_WARNING}` : ''}` : '';
    end.textContent = plan.length ? 'Conferma e fine movimenti' : 'Nessun movimento';
    const pairs = new Map(plan.map((m) => [`${m.from}-${m.to}`, { from: m.from, to: m.to, battle: hostilePresence(s.provinces[m.to]) > 0 }]));
    cb.routes([...pairs.values()]);
    cb.board({
      pieces: s.provinces.flatMap((p, from) => from < s.province ? [] : [
        { from, kind: 'stat' as const, n: p.stat, fixed: true },
        ...KINDS.map((kind) => ({ from, kind, n: available(s, plan, from, kind) })),
      ]),
      moves: plan,
      targets: (from) => PROVINCES[from].neighbours,
      set: (m) => order(setMove(s, plan, m as PlannedMove)),
      warn: (m) => (abandoned(s, setMove(s, plan, m as PlannedMove)).includes(m.from) ? `⚠ ${provinceName(m.from)} resta senza legioni: non sarà più romana.${italyAtRisk(setMove(s, plan, m as PlannedMove)) ? ` ${ITALY_WARNING}` : ''}` : ''),
      refused(w) {
        out('error').textContent = w ? `${tooFar(w.from, w.to)}: ci si sposta di una provincia per turno.` : '';
      },
    });
  }
  /** R-36: Italy is left empty and nobody is on the way. */
  const italyAtRisk = (p: readonly PlannedMove[]) => !!s.history && abandoned(s, p).some((i) => PROVINCES[i].name === 'ITALIA') && !p.some((m) => m.kind === 'mob' && PROVINCES[m.to].name === 'ITALIA');
  const asked = new Set<number>();
  const ask = advise<PlannedMove[]>({
    say: cb.say,
    proposals: Array.from({ length: REINFORCED }, () => () => reinforceAdvice(s, plan, asked)),
    plan: () => plan,
    apply: change,
    answered: (a) => asked.add(a.about!),
    closing: 'Trascinate i soldati sulla mappa in una provincia confinante. Le legioni statiche non si muovono, e una provincia senza legioni non è più romana.',
  });
  /** A change made by the player: the proposal follows it. */
  const order = (next: PlannedMove[]) => {
    change(next);
    ask(true);
  };
  const finish = () => cb.move(plan);
  root.querySelector('.move-list')!.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b) order(plan.filter((_, i) => i !== Number(b.dataset.remove)));
  });
  end.addEventListener('click', finish);
  change([]);
  ask();
  return { finish };
}

// ---- Combat ---------------------------------------------------------------
// The battle itself runs on the full-screen battle screen (ui/battle).

function combatPanel(root: HTMLElement, s: GameState, cb: DecisionCallbacks): DecisionPanel {
  cb.say('Le armi hanno la parola, Cesare. Che Marte sia con voi.');
  root.innerHTML = `<h2>Combattimento — ${provinceName(s.province)}</h2><p class="note">Battaglia in corso.</p>`;
  return {};
}
