// Commander mode: the choices before a battle (fight, talk, leave the province), the same on
// the field (commandBattle.ts) and in the right column for the battles of the legates
// (legateBattle.ts). The engine is told on the click; what follows is up to who shows the panel.

import { livelloVittoria, pesoSortita, probabilitaVittoria, schieramento } from '../../battaglia/campagna';
import { Campo } from '../../battaglia/campo';
import { fazione, tipo, type TipoId } from '../../battaglia/dati';
import { el } from '../../battaglia/scontro';
import type { Preparazione } from '../../battaglia/sim';
import { adviseRetreat, bribesFor, fieldRatio, retreatsFrom, treatyPrice, type Treaty } from '../../core/diplomacy';
import type { BattleResult, ForcesSnapshot, GameEvent } from '../../core/events';
import { maxSally, sallyForces } from '../../core/intercept';
import { fieldForces } from '../../core/pacts';
import { besieging, shownYear, type GameState, type Movers } from '../../core/state';
import { TRIBES, type FoeId } from '../../data/foes';
import { generalOf } from '../../data/generals';
import { PROVINCES } from '../../data/provinces';
import { tidings } from '../episodes';
import { PEDINE } from '../pedine';
import { ITALY_WARNING, UNIT_LABEL, empireName, fmt, provinceName, translate, tribeName } from '../text';
import { bribeText, foeFromKey, money, talksHtml, treatyFrom } from '../treaties';
import { emblemHtml, forcesTables } from './battleScreen';

/** What a battle of commander mode asks of the engine. */
export type Pursuit = Extract<GameEvent, { type: 'pursuit' }>;
export interface CommandCallbacks {
  /** Strength of the Romans, 1 as usual: more under a general chosen by the player. */
  strength: number;
  /** The province whose general leads, when it is not the one of the battle: an assault on a barbarian land. */
  leader?: number;
  /** The game as it is now: it changes at every treaty. */
  state(): GameState;
  /** `gate`: the gate of the city was broken. Returns the coins its repairs will take from the next income, 0 when there are none. */
  outcome(after: ForcesSnapshot, result: BattleResult, gate: boolean): number;
  /** The outcome of a battle in the open, with the troops sent out. */
  /** Returns whether the winners go on against the fort, after a defeat. */
  intercepted(sent: Movers, after: ForcesSnapshot, result: BattleResult): Pursuit | undefined;
  /** Signs a treaty; returns the engine's error, if any. */
  treaty(t: Treaty): string | null;
  /** Offers coins to a general; returns how it went, or the engine's error. */
  bribe(foe: FoeId, coins: number): Extract<GameEvent, { type: 'bribe' }> | string;
  /** Leaves the province for a Roman one next door; returns the engine's error, if any. */
  abandon(to: number): string | null;
  done(): void;
}

/** The battle being decided. The seed is the game's: the same battle after a reload. */
export interface BattleSite {
  province: number;
  year: number;
  seed: number;
}

export interface Muster {
  before: ForcesSnapshot;
  prep: Preparazione;
  /** Of winning, with the legates, in 100. */
  chance: number;
  exits: number[];
}
/** Who fights now: read again after every treaty. `sent`: only these go out, to meet the enemies in the open. */
export function muster(s: GameState, at: BattleSite, strength: number, sent?: Movers): Muster {
  if (sent) {
    const before = sallyForces(s, at.province, sent), units = sent.mob + sent.cav + sent.aux;
    const { prep } = schieramento({ ...before, mob: units ? before.mob : 1 }, at.seed, strength, false, true);
    if (!units) prep.romani.mob = 0;
    return { before, prep, exits: [], chance: units ? probabilitaVittoria(fieldRatio(s, at.province, undefined, units) * strength * pesoSortita(prep.schiere), 'campo', prep.schiere) : 0 };
  }
  const before = fieldForces(s, at.province);
  const { prep } = schieramento(before, at.seed, strength, besieging(s, at.province));
  return { before, prep, chance: probabilitaVittoria(fieldRatio(s, at.province) * strength, prep.scenario, prep.schiere), exits: retreatsFrom(s, at.province) };
}
/** False once a treaty has ended the battle and the engine has gone on. */
export const stillHere = (s: GameState, at: BattleSite): boolean => s.phase === 'combat' && s.year === at.year && s.province === at.province;

export interface ChoiceActions {
  /** The enemies can be met in the open: how many go, kept between one treaty and the next, and what to do if nobody does. */
  sally?: { sent: Movers; stay(): void };
  fight(): void;
  /** Missing when the legates lead anyway. */
  legates?(): void;
  /** The people has signed, for this price. */
  agreed(t: Treaty, price: number): void;
  bribed(foe: FoeId, coins: number, accepted: boolean): void;
  /** `saved`: what reaches the other province, or '' when there was nothing. */
  abandoned(to: number, saved: string): void;
}

/** The people's name in the battle data (src/battaglia/dati.ts). */
export const factionOf = (f: FoeId): string => (f.kind === 'tribe' ? TRIBES[f.tribe].toLowerCase() : f.empire);
/** Colour of the chance: green from "Alta" up, red from "Bassa" down (livelloVittoria). The word is always there too. */
const tone = (chance: number): string => (chance >= 65 ? 'chance-good' : chance < 35 ? 'chance-bad' : '');
/** The commonest foot soldier of a people, for its portrait. */
const soldierOf = (id: string): TipoId => {
  const all = Object.entries(fazione(id).truppe) as [TipoId, number][], foot = all.filter(([t]) => tipo(t).classe === 'fanti');
  return (foot.length ? foot : all).sort((a, b) => b[1] - a[1])[0][0];
};
/** Coat of arms of a Roman province: public/stemmi/<name>.png, or the map silhouette while there is none. */
function crest(province: number): HTMLElement {
  const box = el('div', { className: 'stemma' }), img = el('img', { alt: `Stemma della provincia: ${provinceName(province)}` });
  img.onerror = () => { box.innerHTML = emblemHtml(province, true); };
  img.src = `stemmi/${PROVINCES[province].name.toLowerCase()}.png`;
  box.append(img);
  return box;
}


/** Campaign units before and after, for every force that was there. */
export function lossesTable(before: ForcesSnapshot, after: ForcesSnapshot, title = 'Nella provincia'): HTMLElement {
  const rows: [string, number, number][] = [];
  for (const k of ['mob', 'stat', 'cav', 'aux'] as const) if (before[k]) rows.push([UNIT_LABEL[k], before[k], after[k]]);
  TRIBES.forEach((_, t) => { if (before.tribes[t]) rows.push([`${tribeName(t)} (tribù)`, before.tribes[t], after.tribes[t]]); });
  for (const e of ['armenii', 'persii'] as const) if (before[e]) rows.push([`${empireName(e)} (eserciti)`, before[e], after[e]]);
  const t = el('table', { className: 'cmd-losses' });
  t.innerHTML = `<tr><th>${title}</th><th>Prima</th><th>Dopo</th></tr>${rows.map(([n, a, z]) => `<tr><td>${n}</td><td>${fmt(a)}</td><td>${fmt(z)}</td></tr>`).join('')}`;
  return t;
}


const count = (n: number, one: string, many: string) => `${fmt(n)} ${n === 1 ? one : many}`;
/** Campaign forces in a few words: legions for Rome, tribes or armies for the others. The battle turns both into units (campagna.ts). */
export const romansText = (f: Movers & { stat: number }): string => [f.mob + f.stat && count(f.mob + f.stat, 'legione', 'legioni'), f.cav && `${f.cav} di cavalleria`, f.aux && `${f.aux} di ausiliari`].filter(Boolean).join(', ') || 'nessuna legione';
export const foesText = (f: ForcesSnapshot): string => {
  const tribes = f.tribes.reduce((a, n) => a + n, 0), armies = f.armenii + f.persii;
  return [tribes && count(tribes, 'tribù', 'tribù'), armies && count(armies, 'esercito', 'eserciti')].filter(Boolean).join(', ');
};

/** Fills `side` with the choices as things stand now. Call it again after a treaty, if the battle goes on. */
export function showChoices(side: HTMLElement, at: BattleSite, cb: CommandCallbacks, act: ChoiceActions): void {
  const s = cb.state();
  const { sally } = act, { before, prep, chance, exits } = muster(s, at, cb.strength, sally?.sent);
  const general = generalOf(cb.leader ?? at.province, at.year);
  const romans = Object.values(prep.romani).reduce((a, n) => a + n, 0);
  const news = tidings(s, at.province);
  side.innerHTML = `
    <div class="testa"><div><h2>${provinceName(at.province)}<small>${shownYear(at.year)} d.C. · ${{ fortino: 'assedio alle mura', conquista: 'assalto al fortino', campo: 'campo aperto' }[prep.scenario]}${general ? ` · ${general}` : ''}</small></h2>
      <table class="confronto"><tr><td></td><th>Nemici</th><th>Romani</th></tr>
        <tr><th>${sally ? 'Si affrontano' : 'Nella provincia'}</th><td>${foesText(before)}</td><td data-n="legions">${romansText(before)}</td></tr>
        <tr><th>In battaglia</th><td><strong data-n="foes">${prep.nemici}</strong> unità</td><td><strong data-n="romans">${romans}</strong> unità</td></tr></table>
      <p>${prep.scenario === 'fortino' ? 'Probabilità di resistere' : 'Probabilità di vittoria coi legati'}: <strong data-n="chance" class="${tone(chance)}">${livelloVittoria(chance)}</strong>${cb.strength > 1 ? `<br>${general}: <strong>+${Math.round((cb.strength - 1) * 100)}% di forza</strong>` : ''}</p></div></div>
    ${before.persii > 0 ? '<p class="warn">⚠ I Persiani hanno catafratti ed elefanti.</p>' : ''}
    ${news.coming.length + news.stories.length || news.whatIf ? `<div class="storia">${news.coming.map((t) => `<p><strong>${t}</strong></p>`).join('')}${news.stories.map((t, i) => `<p class="nella-storia">${i ? '' : '<b>Nella storia</b> '}${t}</p>`).join('')}${news.whatIf ? `<p class="nella-storia"><b>E se…</b> ${news.whatIf}</p>` : ''}</div>` : ''}
    ${sally ? sallyHtml(s, at.province, sally.sent, news.question) : ''}
    <button type="button" class="primary" data-do="fight">${sally ? 'Intercettateli' : 'Combattere'}</button>
    ${sally ? '<button type="button" data-do="stay">No, aspettateli nel forte</button>' : ''}
    ${talksHtml(s, at.province)}
    <p class="error" role="alert"></p>
    ${act.legates || exits.length ? `<div class="altre">
      ${act.legates ? '<button type="button" data-do="legates">Affidati ai legati</button>' : ''}
      ${exits.length ? '<button type="button" data-do="abandon">Abbandonate la provincia</button>' : ''}
    </div>` : ''}
    <details><summary>Forze della provincia</summary>${forcesTables(sally ? fieldForces(s, at.province) : before)}</details>`;
  side.querySelector('.testa')!.prepend(crest(at.province));
  side.querySelectorAll<HTMLCanvasElement>('canvas[data-face]').forEach((c) => {
    const who = factionOf(foeFromKey(s, at.province, c.dataset.face!)!);
    Campo.ritratto(c, soldierOf(who), who);
  });
  const fail = (error: string) => { side.querySelector('.error')!.textContent = translate(error); };
  const on = (what: string, f: () => void) => side.querySelector(`[data-do="${what}"]`)?.addEventListener('click', f);
  on('fight', act.fight);
  if (sally) {
    on('stay', sally.stay);
    side.querySelectorAll<HTMLButtonElement>('[data-send]').forEach((b) => b.addEventListener('click', () => {
      sally.sent[b.dataset.send as keyof Movers] += Number(b.dataset.by);
      refreshSally(side, s, at, cb, sally.sent);
    }));
    refreshSally(side, s, at, cb, sally.sent);
  }
  on('legates', () => act.legates?.());
  on('abandon', () => askAbandon(side, at, cb, act, exits));
  // The treaty is signed on the click, before any animation.
  side.querySelectorAll<HTMLButtonElement>('[data-treaty]').forEach((b) => b.addEventListener('click', () => {
    const t = treatyFrom(s, at.province, b), price = treatyPrice(s, at.province, t.kind, t.foe);
    const failed = cb.treaty(t);
    if (failed) fail(failed);
    else act.agreed(t, price);
  }));
  side.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => b.addEventListener('click', () => {
    const row = b.closest('.bribe')!, offer = row.querySelector<HTMLButtonElement>('[data-bribe]')!, coins = Number(offer.dataset.bribe) + Number(b.dataset.step);
    offer.dataset.bribe = String(coins);
    offer.innerHTML = bribeText(s.provinces[at.province].savings, bribesFor(s, at.province, foeFromKey(s, at.province, offer.dataset.foe!)!).find((x) => x.coins === coins)!);
    row.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((x) => { x.disabled = x.dataset.step === '1' ? coins === 2 : coins === 1; });
    row.querySelector<HTMLButtonElement>('[data-step]:not(:disabled)')!.focus();
  }));
  // The general takes the coins: he leaves with his people, or goes back to them to fight.
  side.querySelectorAll<HTMLButtonElement>('[data-bribe]').forEach((b) => b.addEventListener('click', () => {
    const foe = foeFromKey(s, at.province, b.dataset.foe!)!, coins = Number(b.dataset.bribe), r = cb.bribe(foe, coins);
    if (typeof r === 'string') fail(r);
    else act.bribed(foe, coins, r.accepted);
  }));
  side.querySelector<HTMLButtonElement>('.primary')!.focus({ preventScroll: true });
}

const SENT = [['mob', 'mobili'], ['cav', 'cavalleria'], ['aux', 'ausiliari']] as const;
/** The question, and how many troops go out: a row for each kind there is. */
function sallyHtml(s: GameState, province: number, sent: Movers, question: string): string {
  const p = s.provinces[province];
  return `<div class="sortita"><p class="notizia"><strong>${question}</strong><br>Senza le mura siete più deboli, ma se perdete la provincia resta romana.</p>
    ${SENT.filter(([k]) => p[k] > 0).map(([k, icon]) => `<div class="invio"><img class="piece-icon" src="${PEDINE[icon].src}" alt=""><span>${UNIT_LABEL[k].replace(/^./, (c) => c.toUpperCase())}</span>
      <div class="move-count"><button type="button" data-send="${k}" data-by="-1" aria-label="${UNIT_LABEL[k]}: una di meno">−</button><output>${sent[k]}</output><button type="button" data-send="${k}" data-by="1" aria-label="${UNIT_LABEL[k]}: una di più">+</button></div></div>`).join('')}
    <p class="note" data-n="home"></p></div>`;
}
/** The numbers that change with the troops sent out. */
function refreshSally(side: HTMLElement, s: GameState, at: BattleSite, cb: CommandCallbacks, sent: Movers): void {
  const { prep, chance } = muster(s, at, cb.strength, sent), most = maxSally(s, at.province), p = s.provinces[at.province], any = sent.mob + sent.cav + sent.aux > 0;
  const put = (n: string, text: string) => { side.querySelector(`[data-n="${n}"]`)!.textContent = text; };
  put('foes', String(prep.nemici));
  put('romans', String(Object.values(prep.romani).reduce((a, n) => a + n, 0)));
  put('legions', romansText({ ...sent, stat: 0 }));
  put('chance', any ? livelloVittoria(chance) : '–');
  side.querySelector('[data-n="chance"]')!.className = any ? tone(chance) : '';
  side.querySelectorAll<HTMLButtonElement>('[data-send]').forEach((b) => {
    const k = b.dataset.send as keyof Movers;
    b.disabled = b.dataset.by === '1' ? sent[k] >= most[k] : sent[k] <= 0;
    b.parentElement!.querySelector('output')!.textContent = `${sent[k]} su ${p[k]}`;
  });
  const home = [p.stat && `statiche ${p.stat}`, p.mob - sent.mob && `mobili ${p.mob - sent.mob}`, p.cav - sent.cav && `cavalleria ${p.cav - sent.cav}`, p.aux - sent.aux && `ausiliari ${p.aux - sent.aux}`].filter(Boolean).join(', ');
  put('home', `Restano nel forte: ${home}.${most.mob < p.mob ? ' Una legione deve restare di guardia.' : ''}`);
  side.querySelector<HTMLButtonElement>('[data-do="fight"]')!.disabled = !any;
}
/** The gate was broken and the city is still Roman: what it will cost. */
export const repairsNote = (cost: number): HTMLElement[] => (cost ? [el('p', { className: 'warn', textContent: `Portone sfondato: le riparazioni tolgono ${money(cost)} dalla prossima entrata.` })] : []);
/** What a battle in the open has changed, in words. */
export const sallyText = (result: BattleResult, pursuit?: Pursuit): string => (result === 'won' ? 'I nemici superstiti lasciano la provincia, che resta libera: anche al prossimo turno potrai intercettare chi arriva.'
  : `${pursuit ? `Dopo la vittoria i nemici hanno ancora il ${Math.round(pursuit.left * 100)}% delle forze: ${pursuit.attack ? 'attaccano subito il forte! ' : 'per questo turno si fermano. '}` : ''}La provincia resta romana, ma i nemici sono entrati e la contendono: finché non li annienti puoi solo difenderti.`);

/** Abandoning cannot be undone: say what is saved and what is lost, then ask. */
function askAbandon(side: HTMLElement, at: BattleSite, cb: CommandCallbacks, act: ChoiceActions, exits: number[]): void {
  const s = cb.state(), p = s.provinces[at.province], name = provinceName(at.province);
  const saved = [p.mob && `legioni mobili: ${p.mob}`, p.cav && `cavalleria: ${p.cav}`, p.aux && `ausiliari: ${p.aux}`, p.savings && money(p.savings)].filter(Boolean).join(', ');
  const where = el('select', { ariaLabel: 'Dove ritirarsi' }, ...exits.map((n) => el('option', { value: String(n), textContent: provinceName(n) })));
  where.value = String(adviseRetreat(s, at.province) ?? exits[0]);
  const go = el('button', { textContent: 'Abbandonate' }), stay = el('button', { className: 'primary', textContent: 'Restate' }), error = el('p', { className: 'error', role: 'alert' });
  stay.onclick = () => showChoices(side, at, cb, act);
  go.onclick = () => {
    const to = Number(where.value), failed = cb.abandon(to);
    if (failed) error.textContent = translate(failed);
    else act.abandoned(to, saved);
  };
  side.replaceChildren(el('h2', { textContent: `Abbandonare ${name}?` }),
    el('p', { textContent: saved ? `Si salvano, a fine combattimenti: ${saved}.` : 'Non c’è niente da portare via.' }),
    p.stat ? el('p', { className: 'warn', textContent: `⚠ Si sciolgono le legioni statiche: ${p.stat}.` }) : '',
    el('p', { textContent: 'La provincia non sarà più romana.' }),
    s.history && PROVINCES[at.province].name === 'ITALIA' ? el('p', { className: 'warn', textContent: `⚠ ${ITALY_WARNING}` }) : '', el('label', {}, 'Dove: ', where), error, stay, go);
  stay.focus();
}
export const abandonedText = (to: number, saved: string): string => (saved ? `In marcia verso ${provinceName(to)}: ${saved}.` : 'Le guarnigioni si sciolgono.');
