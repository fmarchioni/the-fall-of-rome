// Application controller: owns the current GameState, forwards decisions to the
// engine and shows the results (map, panels, log, battle screens, dialogs).

import { conquestAt, holds, provinceNamed } from '../core/conquest';
import { COST, baseIncome } from '../core/economy';
import { fermaScontro } from '../battaglia/scontro';
import { musica } from '../musica';
import { beginHistory, peopleId } from '../core/assaults';
import { forcesSnapshot, foesPresent } from '../core/combat';
import { newGame, submitBattle, submitCombatTarget, submitAbandon, submitBribe, submitIntercept, submitTreaty, type StepResult } from '../core/engine';
import type { BattleReport, GameEvent } from '../core/events';
import { besieging, attackStrength, createInitialState, FIRST_YEAR, hostilePresence, isRoman, italyLost, lastYear, romanUnits, shownYear, turnNumber, type GameState, type ProvinceState } from '../core/state';
import { canIntercept } from '../core/intercept';
import { FALL_OF_EAST, scenario } from '../core/scenario';
import { pactWith } from '../core/pacts';
import { TRIBES, type FoeId } from '../data/foes';
import { PROVINCES } from '../data/provinces';
import { DOMINOES } from '../data/whatif';
import { clearSave, listSaves, loadGame, saveGame, slotForNewGame, type SaveData, type SaveSlot } from '../persistence/saveLoad';
import { showBattleScreen, type BattleScene, type GameMode } from './battle/battleScreen';
import { pulsanteSoldati } from '../battaglia/scontro';
import type { CommandCallbacks } from './battle/choicesPanel';
import { commanderAvailable, showCommandBattle, showInterceptBattle } from './battle/commandBattle';
import { showLegateBattle } from './battle/legateBattle';
import { invasions, onTheWay, type Invasion } from './invasions';
import { autoTurn } from './autoTurn';
import { renderDecision, type DecisionPanel } from './decisionPanel';
import { describeEvents, romansInvolved, type LogLine } from './eventLog';
import { reportFrom, type Intel } from './intel';
import { createMapSoldiers } from './mapSoldiers';
import { esitoDi } from '../theend/bilancio';
import { chooseGenerals, generalHtml } from './generals';
import { GENERALS, LED_STRENGTH, ledByPlayer } from '../data/generals';
import { PEDINE } from './pedine';
import { createMapView, type Route } from './mapView';
import { submitPlan } from './movePlan';
import { scenarioHtml } from './scenario';
import { createSenator } from './senator';
import { pactText } from './treaties';
import { isQuickMode, quickStep } from './quickMode';
import { OUTCOME_LABEL, PHASE_LABEL, empireName, fmt, provinceName, translate, tribeName, foeWithArticle, listed } from './text';

/** The piece of a people or of the Romans, beside a text. */
const icon = (k: keyof typeof PEDINE) => `<img class="piece-icon" src="${PEDINE[k].src}" alt="">`;

/** classic.html keeps the earlier start page: choice of the mode, battle test, "Auto" and the soldiers button. */
const CLASSIC = document.documentElement.dataset.home === 'classic';
const BIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>';

const app = document.getElementById('app')!;
app.innerHTML = `
  <header class="top">
    <div class="turn" aria-live="polite"><span data-out="year"></span><span data-out="phase"></span></div>
    <nav>
      <button type="button" data-action="auto" hidden title="Gioca da solo entrate e movimento di tutte le province, fino alle trattative e alle battaglie">Auto</button>
      <button type="button" data-action="status">Province romane</button>
      <button type="button" data-action="rules">Regole</button>
      <button type="button" data-out="music"></button>
      <button type="button" data-out="soldiers" hidden></button>
      <button type="button" data-action="new">Nuova partita</button>
    </nav>
    <h1>The Fall of Rome 2027</h1>
  </header>
  <main class="layout">
    <div class="map-wrap">
      <div data-out="map"></div>
      <ul class="legend" aria-label="Legenda">
        <li><span class="sw roman"></span>Romana</li>
        <li><span class="sw disputed"></span>Romana contesa</li>
        <li><span class="sw barbarian"></span>Non romana</li>
        <li>${icon('mobili')}Romani: numero su fondo nero</li>
        <li>${icon('visigothi')}Nemici: numero su fondo bianco (? = ignoto)</li>
        <li>Rotellina: ingrandisce la mappa; trascinala per spostarti</li>
        <li class="cmd-only"><span class="pact-mark"></span>In pace con te</li>
        <li><span class="sw link"></span>Rotta marittima</li>
        <li><span class="sw route"></span>Movimento previsto</li>
        <li><span class="swords" aria-hidden="true">⚔</span>Battaglia prevista</li>
      </ul>
    </div>
    <aside class="side setup-side">
      <form class="panel setup-panel" data-out="setup">
        <h2>${CLASSIC ? 'Impostazioni' : 'Nuova partita'}</h2>
        <div class="setup-options" ${CLASSIC ? '' : 'hidden'}>
          <div class="setup-option">
            <label for="setup-mode">Modalità di gioco</label>
            <select id="setup-mode" name="mode" aria-describedby="setup-mode-note"></select>
            <p class="note" id="setup-mode-note"></p>
          </div>
          <div class="setup-option" data-out="setup-battles" hidden>
            <button type="button" data-action="test-battles">Test battaglie</button>
            <p class="note">Prova una battaglia sola, scegliendo le forze.</p>
          </div>
        </div>
        <div class="setup-start">
          <button type="submit" class="primary" disabled>${CLASSIC ? 'Nuova partita' : 'Avvia gioco singolo'}</button>
          <p class="note" data-out="full" hidden></p>
          ${CLASSIC ? '' : '<button type="button" data-action="multiplayer">Avvia Multiplayer</button><p class="soon" data-out="soon" role="status"></p>'}
        </div>
      </form>
      <section class="panel" aria-labelledby="slots-title">
        <h2 id="slots-title">Partite salvate</h2>
        <ol class="slots" data-out="slots"></ol>
      </section>
    </aside>
    <aside class="side game-side">
      <section class="panel">
        <div class="senator" data-out="senator"></div>
        <div data-out="decision" aria-live="polite"></div>
      </section>
      <section class="panel info" data-out="info"></section>
      <section class="panel pannello front" data-out="front" aria-label="Battaglia" hidden></section>
    </aside>
  </main>
  <section class="log-wrap">
    <h2>Registro degli eventi</h2>
    <ol class="log" data-out="log"></ol>
  </section>
  <div class="battle-root" data-out="battle" hidden></div>
  <dialog class="modal" data-out="modal"><div class="modal-body"></div>
    <form method="dialog"><button class="primary" value="ok">Continua</button></form></dialog>`;

const $ = <T extends HTMLElement = HTMLElement>(n: string) => app.querySelector<T>(`[data-out="${n}"]`)!;

musica.pulsante($<HTMLButtonElement>('music'));
pulsanteSoldati(undefined, $<HTMLButtonElement>('soldiers'));
musica.vai('campagna');
const say = createSenator($('senator'));

const QUICK = isQuickMode();
/** The list of the Roman provinces at the start of every turn: off for now, it stays under "Province romane". */
const STATUS_EACH_TURN: boolean = false;
/** Where the game being played is saved. */
let slot: SaveSlot = QUICK ? 'quick' : 0;
let state: GameState;
let log: LogLine[] = [];
let selected: number | undefined;
let hovered: number | null = null;
let targets: number[] = [];
/** Province of the chosen piece, and the one under it while dragged. */
let origin: number | undefined;
let over: number | undefined;
let routes: Route[] = [];
/** Income phase: forces and savings after the decisions planned so far. */
let projected: ReadonlyMap<number, Partial<ProvinceState>> = new Map();
let intel: Intel = {};
let mode: GameMode = 'classic';
/** Commander mode: provinces whose battles the player leads; the legates lead the others. */
let generals: number[] | undefined;
let panel: DecisionPanel = {};
/** Enemy movements of this turn not yet seen on the map: each is shown when its battle comes. */
let coming: Invasion[] = [];
/** Province of the battle being shown on the map, and the last one the enemies have charged. */
let front: number | undefined;
let charged = '';
/** The battle the player has chosen to fight from the fort, as year-province: not asked again. */
let stayed = '';
/** Stops the battle of the legates on the right, if any. */
let stopLegates = () => {};
/** The game as the map shows it: enemies still on the way are where they came from. */
const seen = (): GameState => onTheWay(state, coming);

const clickProvince = (id: number) => {
  if (!soldiers.click(id)) selected = id;
  renderInfo();
  renderMap();
};
const map = createMapView(
  clickProvince,
  (id) => {
    hovered = id;
    renderInfo();
  },
);
$('map').append(map.root);
// Pieces stick out over the borders: pointing at one shows the province it stands in.
for (const [type, on] of [['mouseover', true], ['mouseout', false]] as const) {
  map.pieces.addEventListener(type, (e) => {
    const piece = (e.target as Element).closest<SVGGElement>('.soldier');
    if (!piece) return;
    hovered = on ? Number(piece.dataset.from) : null;
    renderInfo();
  });
}
const soldiers = createMapSoldiers(map, $('map'), (from, ids, dest) => {
  origin = from ?? undefined;
  over = dest ?? undefined;
  targets = ids;
  renderMap();
}, clickProvince);

// ---- Start page: settings on the right, the map of the empire on the left ----------
// The mode chosen here is fixed for the new game and saved with it. New settings
// go in .setup-options.

const MODES: Record<GameMode, { name: string; note: string }> = {
  commander: { name: 'Comandante', note: 'Guidi tu le legioni in battaglia: l’esito dipende dai tuoi ordini, non dalle regole originali.' },
  modern: { name: 'Gioco moderno', note: 'Battaglie animate: gli eserciti si scontrano sul campo. Stesse regole del classico.' },
  classic: { name: 'Gioco classico', note: 'Battaglie testuali, come sul Commodore 64.' },
};
const setup = $<HTMLFormElement>('setup');
const modeSelect = setup.querySelector<HTMLSelectElement>('#setup-mode')!;
const startButton = setup.querySelector<HTMLButtonElement>('[type="submit"]')!;
/** True when the commander mode, and so the soldiers option, is available. */
let hasSprites = false;
/** True while the start page is open: no scene of the previous game may appear meanwhile. */
let choosing = false;

const showModeNote = () => {
  setup.querySelector('#setup-mode-note')!.textContent = MODES[modeSelect.value as GameMode].note;
};
modeSelect.addEventListener('change', showModeNote);

// The commander mode and the battle test page need the locally extracted graphics
// (never distributed): without them neither is offered.
void commanderAvailable().then((ok) => {
  hasSprites = ok;
  const offered = (Object.keys(MODES) as GameMode[]).filter((m) => ok || m !== 'commander');
  modeSelect.replaceChildren(...offered.map((m) => new Option(MODES[m].name, m)));
  showModeNote();
  $('setup-battles').hidden = !ok;
  startButton.disabled = false;
});

/** The map of the start page: the empire as it is in 395, without pieces. */
const showEmpire = () => map.update(createInitialState(0), {});

function showSetup(): void {
  choosing = true;
  map.whole();
  showEmpire();
  app.classList.add('setup');
  $('map').inert = true;
  const saves: [SaveSlot, SaveData | null][] = QUICK ? [['quick', loadGame('quick')]] : listSaves().map((d, i) => [i, d]);
  $('slots').innerHTML = saves.map(([id, d]) => `<li>${d ? `<button type="button" data-slot="${id}">${slotText(d)}</button><button type="button" data-delete="${id}" title="Cancella questa partita" aria-label="Cancella la partita del ${shownYear(d.state.year)} d.C.">${BIN}</button>` : '<span class="free">Slot libero</span>'}</li>`).join('');
  const full = saves.every(([, d]) => d);
  $('full').hidden = !full;
  if (full) $('full').textContent = QUICK ? 'Una nuova partita sostituisce quella salvata.' : `Gli slot sono pieni: una nuova partita prende il posto della più vecchia, la n. ${slotForNewGame() + 1}.`;
}

const turnText = (s: GameState): string => `turno ${turnNumber(s.year)}/${turnNumber(lastYear(s))}`;

/** A saved game in the list: when it was last played, and where it has got to. */
function slotText({ state: s, mode: m, savedAt }: SaveData): string {
  const day = savedAt ? new Date(savedAt).toLocaleString('it-IT', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Data non registrata';
  const where = s.phase === 'over' ? 'finita' : turnText(s);
  return `<strong>${shownYear(s.year)} d.C.</strong><span>${where} · ${MODES[m ?? 'classic'].name.replace('Gioco ', '').toLowerCase()}</span><small>${day}</small>`;
}

function leaveSetup(): void {
  choosing = false;
  app.classList.remove('setup');
  $('map').inert = false;
}

setup.addEventListener('submit', (e) => {
  e.preventDefault();
  const m = modeSelect.value as GameMode;
  const begin = (chosen?: number[]) => {
    leaveSetup();
    startNew(m, chosen);
  };
  if (m === 'commander') chooseGenerals(app, { provinces: createInitialState(0).provinces, year: FIRST_YEAR, light: map.light, done: begin });
  else begin();
});
$('slots').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  const name = b.dataset.slot ?? b.dataset.delete, id: SaveSlot = name === 'quick' ? 'quick' : Number(name);
  if (b.dataset.delete !== undefined) {
    if (!confirm('Cancellare questa partita? Non si potrà recuperare.')) return;
    clearSave(id);
    return showSetup();
  }
  const saved = loadGame(id);
  if (!saved) return showSetup();
  slot = id;
  leaveSetup();
  continueGame(saved);
});
setup.querySelector('[data-action="multiplayer"]')?.addEventListener('click', () => { $('soon').textContent = 'Coming soon!'; });
setup.querySelector('[data-action="test-battles"]')!.addEventListener('click', () => {
  location.href = 'battaglia.html';
});

// ---- Scenes: dialogs and battle screens, shown one at a time ------------------------
// When nothing is queued and the engine waits for a combat target, the battle
// screen opens with the choice.

type Scene = { kind: 'film' } | { kind: 'modal'; html: string } | { kind: 'battle'; report: BattleReport };
const scenes: Scene[] = [];
let busy = false;
const modal = $<HTMLDialogElement>('modal');

/** The finale (theend.html) and its music are not in the distributed build: there the game ends with the result. */
let hasFilm = false;
{
  const probe = new Image();
  probe.onload = () => { hasFilm = true; };
  probe.src = 'finale/roma.jpg';
}
const filmReady = (s: GameState) => hasFilm && !!s.history && !QUICK;
/** Fades to black, then the finale of this game; from there back to its result (?risultato=). */
function showFilm(): void {
  const dark = document.createElement('div');
  dark.className = 'to-film';
  document.body.append(dark);
  setTimeout(() => { location.href = `${esitoDi(state) === 'peggio' ? 'theend2' : 'theend'}.html?partita=${slot}&torna=${location.pathname.split('/').pop() || 'index.html'}`; }, 1600);
}

function queueModal(html: string): void {
  scenes.push({ kind: 'modal', html });
  pump();
}

function sceneDone(): void {
  busy = false;
  pump();
}
modal.addEventListener('close', sceneDone);

/** Whose general the player leads this battle with: the province's own, or the one the legions of an assault came from. */
function leaderAt(province: number): number | undefined {
  if (ledByPlayer(generals, province)) return province;
  return besieging(state, province) ? state.siegeFrom?.[province]?.find((g) => ledByPlayer(generals, g)) : undefined;
}

const battleKey = () => `${state.year}-${state.province}`;
/** The enemies are coming into a province still free, and the player has not chosen the fort yet. */
const canGoOut = () => canIntercept(state, state.province) && stayed !== battleKey();

function pump(): void {
  if (busy || choosing) return;
  // One music from the first to the last battle of the turn; those the player leads have their own, below and in scontro.ts.
  musica.vai(state?.phase === 'combat' || scenes.some((x) => x.kind === 'battle') ? 'guerra' : 'campagna');
  if (marching()) return;
  const scene = scenes.shift();
  if (scene?.kind === 'film') {
    busy = true;
    showFilm();
  } else if (scene?.kind === 'modal') {
    busy = true;
    modal.querySelector('.modal-body')!.innerHTML = scene.html;
    modal.showModal();
  } else if (scene?.kind === 'battle') {
    busy = true;
    const r = scene.report;
    showBattleScreen($('battle'), { province: r.province, year: r.year, before: r.before, report: r }, mode, sceneDone);
  } else if (generals?.some((g) => !isRoman(state.provinces[g])) && state.phase !== 'over') {
    replaceGenerals(generals);
  } else if (state?.phase === 'combat' && state.commander && (leaderAt(state.province) === undefined || canGoOut())) {
    busy = true;
    const at = state.province, led = leaderAt(at) !== undefined, calls = battleCalls();
    openFront(at);
    if (led) musica.vai('attesa');
    stopLegates = showLegateBattle($('front'), {
      ...calls,
      ...(led ? { led: {
        field(sent) {
          closeFront();
          showInterceptBattle($('battle'), { ...calls, done: sceneDone }, sent);
        },
        defend() {
          stayed = battleKey();
          closeFront();
          showCommandBattle($('battle'), { ...calls, done: sceneDone });
        },
      } } : {}),
      clash(on) {
        if (on) musica.vai('guerra'); // left to the legates after all
        soldiers.clash(on ? at : null);
      },
      done() {
        closeFront();
        sceneDone();
      },
    });
  } else if (state?.phase === 'combat' && state.commander) {
    busy = true;
    musica.vai('attesa'); // the field itself changes it when the fight begins
    showCommandBattle($('battle'), { ...battleCalls(), done: sceneDone });
  } else if (state?.phase === 'combat') {
    busy = true;
    showBattleScreen($('battle'), choiceScene(), mode, sceneDone);
  }
}

/** What a battle of commander mode asks of the engine, for the province it is waiting on. */
function battleCalls(): Omit<CommandCallbacks, 'done'> {
  const settle = (r: StepResult): string | null => {
    if (!r.ok) return r.error;
    const { battles, after } = commit(r);
    enqueue(battles, after, state.phase === 'over');
    return null;
  };
  return {
    strength: generals && leaderAt(state.province) !== undefined ? LED_STRENGTH : 1,
    leader: leaderAt(state.province),
    state: () => state,
    outcome(after, result, gate) {
      const r = submitBattle(state, after, result, { gate }), error = settle(r);
      if (error || !r.ok) throw new Error(error ?? '');
      const broken = r.events.find((e) => e.type === 'gateBroken');
      return broken?.type === 'gateBroken' ? broken.cost : 0;
    },
    intercepted(sent, after, result) {
      const r = submitIntercept(state, sent, after, result), error = settle(r);
      if (error || !r.ok) throw new Error(error ?? '');
      return r.events.find((e) => e.type === 'pursuit');
    },
    treaty: (t) => settle(submitTreaty(state, t)),
    bribe(foe, coins) {
      const r = submitBribe(state, foe, coins), error = settle(r);
      if (error || !r.ok) return error ?? '';
      return r.events.find((e) => e.type === 'bribe')!;
    },
    abandon: (to) => settle(submitAbandon(state, to)),
  };
}

/** The right column shows a battle in place of the senator and the province. */
function openFront(at: number): void {
  front = at;
  app.classList.add('fighting');
  $('front').hidden = false;
  renderMap();
}
function closeFront(): void {
  stopLegates();
  stopLegates = () => {};
  front = undefined;
  app.classList.remove('fighting');
  $('front').hidden = true;
  $('front').replaceChildren();
  renderMap();
}

/**
 * Before a battle its enemies walk into the province and charge; those going where no Roman
 * stands walk first, all together. True while they move: pump() is called again at the end.
 */
function marching(): boolean {
  if (!state || state.phase === 'over' && !scenes.some((x) => x.kind === 'battle')) coming = [];
  const next = scenes[0]?.kind === 'battle' ? scenes[0].report.province : !scenes.length && state?.phase === 'combat' ? state.province : undefined;
  if (next === undefined) {
    if (scenes.length || !coming.length) return false;
    // Nobody left to fight this turn: whoever is still on the way has simply arrived.
    coming = [];
    soldiers.march([], state, intel, undefined, () => {});
    renderMap();
    return false;
  }
  const battleIn = (id: number) => scenes.some((x) => x.kind === 'battle' && x.report.province === id) || (state.phase === 'combat' && id >= state.province && romanUnits(state.provinces[id]) > 0);
  const elsewhere = coming.filter((m) => !battleIn(m.to));
  const key = `${scenes[0]?.kind === 'battle' ? scenes[0].report.year : state.year}-${next}`;
  if (!elsewhere.length && charged === key) return false;
  const moves = elsewhere.length ? elsewhere : coming.filter((m) => m.to === next);
  coming = coming.filter((m) => !moves.includes(m));
  if (!elsewhere.length) charged = key;
  busy = true;
  map.whole(); // the enemies may come from any side
  openFront(next);
  const open = !scenes.length && canGoOut(); // they stop at the border: there is a choice to make
  const names = [...new Set(moves.map((m) => foeWithArticle(m.foe)))];
  $('front').innerHTML = `<h2>${elsewhere.length ? 'I popoli si muovono' : open ? `Nemici verso ${provinceName(next)}` : `Battaglia in ${provinceName(next)}`}</h2>
    <p role="status">${elsewhere.length ? 'I barbari si spostano oltre i confini.' : names.length ? `${listed(names).replace(/^./, (c) => c.toUpperCase())} marciano sulla provincia.` : 'I nemici attaccano.'}</p>`;
  soldiers.march(moves, seen(), intel, elsewhere.length || open ? undefined : next, () => {
    closeFront();
    busy = false;
    pump();
  });
  return true;
}

/** The province of a chosen general is lost, and he with it: the player picks another among those left. */
function replaceGenerals(had: readonly number[]): void {
  const keep = had.filter((g) => isRoman(state.provinces[g]));
  const settle = (chosen: number[]) => {
    generals = chosen;
    saveGame({ state, log, intel, mode, generals }, slot);
    render();
    sceneDone();
  };
  busy = true;
  if (GENERALS.some((_, g) => isRoman(state.provinces[g]) && !keep.includes(g))) {
    chooseGenerals(app, { provinces: state.provinces, year: state.year, fellIn: (id) => state.annals?.lost.filter((l) => l.province === id).at(-1)?.year ?? state.year, light: map.light, keep, lost: had.filter((g) => !keep.includes(g)), done: settle });
  } else settle(keep);
}

/** Battle screen with the target choice for the province the engine is waiting on. */
function choiceScene(): BattleScene {
  const L = state.province;
  const p = state.provinces[L];
  return {
    province: L,
    year: state.year,
    before: forcesSnapshot(p),
    choice: {
      foes: foesPresent(p),
      strength: attackStrength(p),
      persianWarning: p.persii > 0 && p.mob > 0,
      pick(foe) {
        const r = submitCombatTarget(state, foe);
        if (!r.ok) return null;
        const { battles, after } = commit(r);
        // This province's battle continues on the open screen; later ones follow.
        const own = battles.findIndex((b) => b.province === L);
        const [report] = own >= 0 ? battles.splice(own, 1) : [null];
        battles.forEach((b) => scenes.push({ kind: 'battle', report: b }));
        after.forEach((html) => scenes.push({ kind: 'modal', html }));
        return report;
      },
    },
  };
}

function statusHtml(s: GameState): string {
  const rows = s.provinces
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => isRoman(p))
    .map(({ p, i }) => {
      const money = s.year === 395 ? PROVINCES[i].income : p.savings;
      return `<tr><th>${provinceName(i)}</th><td>${money}</td><td>${p.mob}</td><td>${p.stat}</td></tr>`;
    })
    .join('');
  // Same columns as the original status screen (L4300–L4380): no enemy figures.
  return `<h2>Stato delle province romane</h2>
    <p>Inizio della fase entrate del turno ${turnNumber(s.year)} (${shownYear(s.year)} d.C.)</p>
    <table class="status"><thead><tr><th>Provincia</th><th>Denaro</th><th>Mobili</th><th>Statiche</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="4">Nessuna provincia romana.</td></tr>'}</tbody></table>`;
}

function gameOverHtml(s: GameState): string {
  const r = s.result!;
  const { fall } = r;
  const years = (n: number) => `${n} ${n === 1 ? 'anno' : 'anni'}`;
  const fallHtml = fall ? `<p class="outcome">L’impero romano cade nel ${fall.year} d.C.</p>
    ${italyLost(s) ? `<p>${ITALY_FELL}</p>` : ''}
    <p>${fall.delta === 0 ? 'Come nella storia vera (476)' : `<strong>${years(Math.abs(fall.delta))} ${fall.delta > 0 ? 'dopo' : 'prima'}</strong> rispetto alla storia vera (476)`}${fall.remaining && s.year <= 450 ? `; resiste ancora ${years(fall.remaining)} dopo il ${shownYear(s.year)}` : ''}.</p>
    ${fall.factors.length ? `<table class="status"><thead><tr><th>Provincia</th><th>Anni</th></tr></thead><tbody>${fall.factors.map((f) =>
      `<tr><th>${provinceName(f.province)} ${r.disputed.includes(f.province) ? 'contesa' : f.years > 0 ? 'conservata' : 'perduta'}</th><td>${f.years > 0 ? '+' : '−'}${Math.abs(f.years)}</td></tr>`).join('')}</tbody></table>` : ''}` : '';
  const list = (ids: number[]) => (ids.length ? ids.map(provinceName).join(', ') : 'nessuna');
  if (s.history && fall) return `<h2>Fine della partita</h2>
    ${filmReady(s) ? '<p><button type="button" data-action="film">Guarda il finale</button></p>' : ''}
    ${scenarioHtml(s)}
    ${conquestsHtml(s, fall.year)}
    <h2>Il voto alla partita</h2>
    <p class="note">Un solo anno per tutto l’impero, dalle province tenute: serve a confrontare le partite. Le sue parti, qui sopra, possono durare di più o di meno.</p>
    ${fallHtml}
    <p>Esito: <strong>${OUTCOME_LABEL[r.outcome]}</strong></p>
    <p><strong>Province romane</strong>: ${list(r.fullyRoman)}</p>
    <p><strong>Province contese</strong>: ${list(r.disputed)}</p>
    <p class="note">${italyLost(s) ? 'Con l’Italia cade l’Occidente: le altre province non spostano la data.' : s.year > 450 ? 'Se l’Italia regge fino al 476, ogni provincia d’Occidente aggiunge anni: di più se è libera da stranieri. Quelle d’Oriente ne tolgono se sono perdute o contese.' : 'Gallia, Hispania e Illyria erano romane solo in parte già nel 450: danno anni in più solo se sono libere da stranieri.'}</p>`;
  return `<h2>Fine della partita</h2>
    <p class="outcome">${OUTCOME_LABEL[r.outcome]} <small>(${r.outcome})</small></p>
    <p>Punteggio: <strong>${fmt(r.score)}</strong></p>
    <p><strong>Province completamente romane</strong> (valgono l’entrata intera): ${list(r.fullyRoman)}</p>
    <p><strong>Province contese</strong> (valgono metà entrata${s.commander ? ', tre quarti se ci sono solo federati' : ''}): ${list(r.disputed)}</p>
    <table class="status"><thead><tr><th>Punteggio</th><th>Esito</th></tr></thead><tbody>
      <tr><td>meno di 100</td><td>Sconfitta strategica</td></tr><tr><td>100–119</td><td>Sconfitta parziale</td></tr>
      <tr><td>120–139</td><td>Risultato storico</td></tr><tr><td>140–159</td><td>Successo parziale</td></tr>
      <tr><td>160 o più</td><td>Vittoria strategica</td></tr></tbody></table>
    ${fallHtml}
    ${scenarioHtml(s)}`;
}

const ITALY_FELL = 'A fine turno in Italia non c’era più nessuna legione.';

/** The "what if" of the game: barbarian lands held, and what would have become of them. */
function conquestsHtml(s: GameState, fall: number): string {
  if (!s.conquests?.length) return '';
  const east = scenario(s).east?.year ?? shownYear(s.year);
  const rows = s.conquests.map((c) => {
    const { fate, west } = conquestAt(c.province)!, kept = c.to === s.year;
    return `<tr><th>${provinceName(c.province)}</th><td>${c.from === c.to ? shownYear(c.from) : `${c.from}–${shownYear(c.to)}`}</td><td>${kept ? `${fate}${west && fall < 476 ? `, ma l’impero cade già nel ${fall}` : !west && east < FALL_OF_EAST ? `, ma l’Oriente cade già ${east > shownYear(s.year) ? `verso il ${east}` : 'prima'}` : ''}` : 'perduta'}</td></tr>`;
  });
  return `<table class="status"><thead><tr><th>Nuova conquista</th><th>Romana</th><th>E poi?</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

const COMBAT_RULES = `<li><strong>Combattimento</strong>: attacchi un solo nemico con forza (mobili + 2×cavalleria + ausiliari) × 5 × caso. Poi tutti i nemici contrattaccano: ogni 2 punti eliminano un’unità romana (mobili, poi statiche, cavalleria, ausiliari).</li>
    <li><strong>Logoramento</strong>: ogni contrattacco costa almeno un’unità.</li>
    <li><strong>Assalto persiano</strong>: se restano eserciti persiani dove hai legioni mobili, attaccano a ondate fino a eliminarle tutte.</li>`;
const COMMANDER_RULES = `<li><strong>Combattimento</strong>: comandi tu, contro tutti i nemici della provincia insieme. Con legioni statiche difendi una città murata, che i nemici assaltano con le macchine; se entri in una provincia dei barbari li trovi chiusi in un fortino, e hai una catapulta (due se siete in molti) per aprire la breccia; altrimenti si combatte in campo aperto.</li>
    <li><strong>Intercettare</strong>: se in una provincia romana non ci sono nemici in guerra con te, puoi affrontare in campo aperto chi sta per entrarci, scegliendo quante mobili, cavalleria e ausiliari mandare. Le statiche, o almeno una legione, restano nel forte. Fuori siete più deboli che sulle mura, ma una sconfitta non fa perdere la provincia: i nemici entrano, la contendono, e da allora puoi solo difenderti finché non li annienti. Se vi hanno battuti possono attaccare il forte nello stesso turno: la probabilità è la parte delle loro forze ancora in piedi (metà delle forze, una volta su due).</li>
    <li><strong>Nuove conquiste</strong>: Bosporus, Helvetia, Armenia, Moesia, Caledonia, Frisia e Hibernia si possono prendere. Quando arrivi, il popolo lascia una guarnigione nel forte e si ritira oltre confine, da dove continua a razziare e prova a tornare. Finché tieni quella terra, le orde che vengono da lì devono prima superarla. Le truppe che mandi, però, mancano altrove.</li>
    <li><strong>Ordini</strong>: scegli un reparto (tasti 1-5; i Lancieri sono le legioni statiche), poi clicca un nemico per attaccarlo o il terreno per spostarti. Un esercito col morale a terra va in rotta tutto insieme.</li>
    <li><strong>Unità</strong>: in battaglia ogni legione schiera più unità, di solito 5 o 6, e le tribù nemiche si moltiplicano allo stesso modo: chi è più forte lo resta.</li>
    <li><strong>Perdite</strong>: legioni e tribù calano in proporzione alle unità cadute. Se vinci, i nemici superstiti lasciano la provincia; se perdi, restano.</li>
    <li><strong>Riparazioni</strong>: se i nemici sfondano il portone della città e la provincia resta romana, la sua prossima entrata cala di 1 denaro.</li>
    <li><strong>Trattative</strong>: prima della battaglia puoi trattare coi popoli, uno alla volta, col risparmio della provincia. Le proposte cambiano da provincia a provincia, come nella storia: terre in Gallia, oro in Tracia, solo la forza in Asia. Mettilo da parte nella fase delle entrate.</li>
    <li><strong>Generali</strong>: guidi tu le battaglie nelle province dei due generali scelti all’inizio (★ sulla mappa), e lì i Romani valgono il 10% in più. Guidi tu anche l’assalto a un fortino, se le legioni partono da una di quelle province. Se una di quelle province cade, scegli un altro generale tra i superstiti. Nelle altre combattono i legati: decidi tu se trattare o fare la guerra, nel pannello a destra, e vedi calare i due eserciti. Puoi affidare loro anche le tue battaglie, prima o durante.</li>`;
const rulesHtml = () => `<h2>Regole in breve</h2>
  <p>${mode === 'commander' ? '17 turni dal 395 al 476' : '12 turni dal 395 al 450'} d.C. Ogni turno: <strong>entrate e spese</strong>, <strong>movimento</strong>, <strong>combattimento</strong>.</p>
  <ul>
    <li>Una provincia è romana finché ha almeno una legione (mobile o statica).</li>
    <li><strong>Entrate</strong>: entrata della provincia − 1 ogni 5 tribù presenti, divisa con gli eserciti nemici presenti, + risparmio.</li>
    <li><strong>Mantenimento automatico</strong>: statiche 1, mobili 3. Senza fondi le legioni si sciolgono.</li>
    <li><strong>Legione mobile</strong>: costo 5, una per provincia per turno. <strong>Statica</strong>: costo ${COST.staticLegion}, una per provincia per turno, senza togliere mobili; non si sposta. Una mobile può anche diventare statica (servono 2), ma non torna indietro. Nel primo turno il gioco propone tutte le legioni statiche: scegli tu quante lasciarne mobili.</li>
    <li><strong>Cavalleria</strong> (4, forza doppia, 1 ogni 3 mobili) e <strong>ausiliari</strong> (3, 1 ogni 2 mobili): sciolti al turno successivo.</li>
    <li><strong>Movimento</strong> verso province confinanti, anche nemiche (le conquisti). Arrivo all’inizio del combattimento.</li>
    ${mode === 'commander' ? COMMANDER_RULES : COMBAT_RULES}
    ${mode === 'commander'
      ? '<li>Le tribù crescono ogni turno. Le <strong>grandi orde</strong> arrivano negli anni della storia: Alarico, Radagaiso, il Reno nel 406, Genserico in Africa, Attila, Odoacre nel 476. Chi sopravvive passa alla provincia successiva, se non ha un patto che lo trattiene; Unni, Persiani e razziatori tornano a casa.</li>'
      : '<li>Le tribù crescono ogni turno e dalle province non romane migrano (oltre 30). Gli eserciti orientali si finanziano e avanzano.</li>'}
    ${mode === 'commander'
      ? '<li><strong>Esito finale</strong>: se a fine turno in Italia non c’è più nessuna legione, cade l’impero d’Occidente e la partita finisce. Saccheggiata o contesa, resiste. Se arrivi al 476, l’anno della caduta vera, dalle province che tieni si stima quanto dura ancora.</li>'
      : '<li><strong>Punteggio finale</strong>: provincia romana libera = entrata intera, contesa = metà. 160+ vittoria strategica.</li>'}
  </ul>
  <p>Regole complete: <code>docs/rules-reference.md</code>.</p>`;

// ---- Game flow -------------------------------------------------------------------

function continueGame(saved: SaveData): void {
  coming = [];
  charged = '';
  stayed = '';
  state = saved.state;
  log = saved.log;
  intel = saved.intel ?? {};
  mode = saved.mode ?? 'classic';
  generals = saved.generals;
  resume([]);
}

function startNew(m: GameMode, chosen?: number[]): void {
  coming = [];
  charged = '';
  stayed = '';
  if (!QUICK) slot = slotForNewGame();
  clearSave(slot);
  mode = m;
  generals = chosen;
  const g = newGame((Math.random() * 2 ** 31) | 0);
  state = g.state;
  if (m === 'commander') {
    state.commander = true;
    beginHistory(state);
  }
  intel = {};
  log = [];
  resume(g.events);
}

function resume(events: GameEvent[]): void {
  const year = state.year;
  const { battles, after } = absorb(events.concat(runQuickMode()), year);
  enqueue(battles, after);
  selected = undefined;
  saveGame({ state, log, intel, mode, generals }, slot);
  render();
  pump();
}

/** In quick mode, plays income and movement automatically up to the next manual decision. */
function runQuickMode(): GameEvent[] {
  const events: GameEvent[] = [];
  if (!QUICK) return events;
  for (let r = quickStep(state); r?.ok; r = quickStep(state)) {
    state = r.state;
    events.push(...r.events);
  }
  return events;
}

function romanSet(s: GameState): Set<number> {
  return new Set(s.provinces.map((p, i) => (isRoman(p) ? i : -1)).filter((i) => i >= 0));
}

/** Logs events and updates intel; returns the battles and dialogs to show. */
function absorb(events: GameEvent[], year: number): { battles: BattleReport[]; after: string[] } {
  log.push(...describeEvents(events, year, romanSet(state)));
  coming.push(...invasions(events));
  const battles = events.flatMap((e) => (e.type === 'battle' && romansInvolved(e.report) ? [e.report] : []));
  for (const b of battles) intel[b.province] = reportFrom(b);
  // A battle fought by the player has already been seen.
  const toShow = battles.filter((b) => !b.commanded);
  const after: string[] = [];
  const changed = events.flatMap((e) => (e.type === 'domino' ? DOMINOES.find((d) => d.id === e.id)?.tell ?? [] : []));
  if (changed.length) after.push(`<h2>La storia cambia</h2>${changed.map((t) => `<p>${t}</p>`).join('')}`);
  if (events.some((e) => e.type === 'gameOver')) after.push(gameOverHtml(state));
  else if (STATUS_EACH_TURN && !QUICK && events.some((e) => e.type === 'phase' && e.phase === 'income')) after.push(statusHtml(state));
  return { battles: toShow, after };
}

/** Applies a successful engine step (plus quick mode), saves and re-renders. */
function commit(r: StepResult & { ok: true }): { battles: BattleReport[]; after: string[] } {
  const year = state.year;
  state = r.state;
  const result = absorb(r.events.concat(runQuickMode()), year);
  saveGame({ state, log, intel, mode, generals }, slot);
  render();
  return result;
}

function enqueue(battles: BattleReport[], after: string[], ended = false): void {
  battles.forEach((report) => scenes.push({ kind: 'battle', report }));
  if (ended && filmReady(state)) {
    scenes.push({ kind: 'film' });
    return;
  }
  after.forEach((html) => scenes.push({ kind: 'modal', html }));
}

function apply(r: StepResult): void {
  if (!r.ok) {
    const err = $('decision').querySelector('[data-out="error"]');
    if (err) err.textContent = translate(r.error);
    return;
  }
  const { battles, after } = commit(r);
  enqueue(battles, after, state.phase === 'over');
  pump();
}

// ---- Rendering ----------------------------------------------------------------------

function render(): void {
  $('year').textContent = `${shownYear(state.year)} d.C. · ${turnText(state)} · ${{ classic: 'classico', modern: 'moderno', commander: 'comandante' }[mode]}${QUICK ? ' · QUICK MODE' : ''}`;
  app.classList.toggle('commander', mode === 'commander');
  app.querySelector<HTMLButtonElement>('[data-action="auto"]')!.hidden = !CLASSIC || QUICK || (state.phase !== 'income' && state.phase !== 'movement');
  $('soldiers').hidden = !CLASSIC || !hasSprites || mode !== 'commander';
  $('phase').textContent = PHASE_LABEL[state.phase];
  targets = [];
  routes = [];
  projected = new Map();
  soldiers.world(seen(), intel);
  soldiers.show(null);
  panel = renderDecision($('decision'), state, {
    income: (played) => apply({ ok: true, state: played.state, events: played.events }),
    move: (plan) => apply({ ok: true, ...submitPlan(state, plan) }),
    board: (b, after) => {
      projected = after ?? new Map();
      soldiers.show(b);
      renderInfo();
    },
    say,
    showResult: () => queueModal(gameOverHtml(state)),
    routes: (r) => {
      routes = r;
      renderMap();
    },
  });
  renderMap();
  renderInfo();
  renderLog();
}

function renderMap(): void {
  const planning = state.phase === 'movement' || state.phase === 'income';
  map.update(seen(), { current: front !== undefined ? front : state.phase === 'over' ? undefined : planning ? origin : state.province, selected, targets, over, routes, led: mode === 'commander' ? generals : undefined });
}

function renderInfo(): void {
  const id = hovered ?? selected ?? (state.phase === 'over' ? 0 : state.province);
  const p = { ...seen().provinces[id], ...projected.get(id) };
  if (!isRoman(p)) {
    $('info').innerHTML = foreignHtml(id);
    return;
  }
  // Enemies present are known by name; their numbers only from the last battle here.
  const report = intel[id];
  const known = (n: number | undefined) => (n && n > 0 ? fmt(Math.round(n)) : '?');
  const pactNote = (f: FoeId) => {
    const x = pactWith(state, id, f);
    return x ? ` <small>(${pactText(state, id, x)})</small>` : '';
  };
  const tribes = TRIBES.map((_, t) => t).filter((t) => p.tribes[t] > 0);
  const enemies = [
    ...tribes.map((t) => `<li>${icon(TRIBES[t].toLowerCase() as keyof typeof PEDINE)}${tribeName(t)}: ${known(report?.tribes[t])} tribù${pactNote({ kind: 'tribe', tribe: t })}</li>`),
    ...(['armenii', 'persii'] as const).filter((e) => p[e] > 0).map((e) => `<li>${icon(e)}${empireName(e)}: ${known(report?.[e])} eserciti${pactNote({ kind: 'empire', empire: e })}</li>`),
  ];
  const source = report ? `Numeri dall’ultima battaglia (${shownYear(report.year)} d.C.)` : 'Numeri sconosciuti: nessuna battaglia qui';
  $('info').innerHTML = `
    <h2>${provinceName(id)} <small>${hostilePresence(p) ? 'romana, contesa' : 'romana'}</small></h2>
    ${mode === 'commander' ? generalHtml(id, state.year, ledByPlayer(generals, id)) : ''}
    <p>Entrata base ${baseIncome(id, state.history)} · risparmio ${p.savings}${p.repairs ? ` · riparazioni del portone −${p.repairs}` : ''}</p>
    <p>${icon('mobili')}Mobili ${p.mob} · statiche ${p.stat} · cavalleria ${p.cav} · ausiliari ${p.aux}</p>
    ${conquestHtml(id)}
    ${enemies.length ? `<ul class="enemies">${enemies.join('')}</ul><p class="note">${source}</p>` : '<p>Nessun nemico presente.</p>'}
    <p class="neighbours">Confina con: ${PROVINCES[id].neighbours.map(provinceName).join(', ')}</p>`;
}

/** What a conquered barbarian land gives while it is held (rule R-33). */
function conquestHtml(id: number): string {
  const land = state.history && holds(state, id) ? conquestAt(id)?.land : undefined;
  return land ? `<p class="conquest">Finché la tieni, ${listed(land.peoples.map((x) => foeWithArticle(peopleId(x))))} devono prima passare di qui per arrivare in ${listed(land.covers.map((n) => provinceName(provinceNamed(n))))}.</p>` : '';
}

/** A land that is not Roman: only what it yields and how hard it is to take. A lost Roman province has no difficulty. */
function foreignHtml(id: number): string {
  const n = conquestAt(id)?.difficulty;
  return `<h2>${provinceName(id)} <small>non romana</small></h2>
    <p>Rende <strong>${baseIncome(id, state.history)} denari</strong></p>
    ${n ? `<p>Difficoltà <span class="stars" role="img" aria-label="${n} su 5">${'★'.repeat(n)}<i>${'☆'.repeat(5 - n)}</i></span></p>` : ''}`;
}

function renderLog(): void {
  const recent = log.slice(-150).reverse();
  $('log').innerHTML = recent.map((l) => `<li class="log-${l.kind}">${l.text}</li>`).join('');
}

app.querySelector('nav')!.addEventListener('click', (e) => {
  const action = (e.target as HTMLElement).closest('button')?.dataset.action;
  if (action === 'auto' && panel.finish) panel.finish(); // the orders already given are kept
  else if (action === 'auto') apply({ ok: true, ...autoTurn(state) });
  else if (action === 'status') queueModal(statusHtml(state));
  else if (action === 'rules') queueModal(rulesHtml());
  else if (action === 'new') backToSetup();
});

// The battle screen covers the page, so it has its own "Nuova partita" button.
$('battle').addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('[data-action="new-game"]')) backToSetup();
});

/** Back to the start page. The game stays in its slot. */
function backToSetup(): void {
  const battle = $('battle');
  if (!loadGame(slot)) {
    if (!confirm('Tornare alla pagina iniziale? La partita in corso non è salvata e andrà persa.')) return;
  } else if (!battle.hidden && !confirm('Tornare alla pagina iniziale? Continuando la partita, la battaglia in corso non riprenderà da questo punto.')) return;
  scenes.length = 0;
  showSetup();
  // Close whatever is on screen: a battle or a dialog.
  fermaScontro();
  soldiers.clash(null);
  closeFront();
  coming = [];
  battle.hidden = true;
  battle.innerHTML = '';
  if (modal.open) modal.close();
  musica.vai('campagna');
  busy = false;
  showEmpire(); // closing a battle has drawn the game just left
}

showSetup();

modal.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-action="film"]')) showFilm(); });
// Back from the finale: straight to the result of that game.
const seenFilm = new URLSearchParams(location.search).get('risultato');
if (seenFilm !== null) {
  history.replaceState(null, '', location.pathname);
  const id = Number(seenFilm), saved = Number.isInteger(id) ? loadGame(id) : null;
  if (saved?.state.phase === 'over') {
    slot = id;
    leaveSetup();
    continueGame(saved);
    queueModal(gameOverHtml(saved.state));
  }
}
