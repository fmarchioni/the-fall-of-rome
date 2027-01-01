// Full-screen battle scene: as in the original, the map disappears and only the
// battle is shown. Header (province silhouette, SPQR if Roman), forces, target
// choice when there is one, then the battle steps from the chosen presentation.
// Classic and modern modes read the same engine BattleReport.

import type { BattleReport, ForcesSnapshot } from '../../core/events';
import { TRIBES, type FoeId } from '../../data/foes';
import { provinceSilhouette } from '../mapView';
import { shownYear } from '../../core/state';
import { UNIT_LABEL, empireName, fmt, foeLabel, provinceName, tribeName } from '../text';
import { playClassic } from './classicBattle';
import { playModern } from './modernBattle';

/** Chosen when a game starts and saved with it: text battles, animated ones, or fought by the player (commandBattle.ts). */
export type GameMode = 'classic' | 'modern' | 'commander';

export interface BattleScene {
  province: number;
  year: number;
  /** Forces before the battle (numbers reported, as on the original screen). */
  before: ForcesSnapshot;
  /** Automatic battle (single foe, or statics only): already resolved. */
  report?: BattleReport;
  /** Player choice: `pick` resolves the battle in the engine and returns its report. */
  choice?: { foes: FoeId[]; strength: number; persianWarning: boolean; pick(foe: FoeId): BattleReport | null };
}

/** Presentation of the battle steps. Both read the same report; neither changes it. */
type Presenter = (list: HTMLElement, r: BattleReport, onFinished: () => void) => () => void;
function presenterFor(mode: GameMode): Presenter {
  return mode === 'modern' ? playModern : playClassic;
}

function silhouetteSvg(province: number, roman: boolean): string {
  const s = provinceSilhouette(province);
  const pad = 2;
  return `<svg class="bs-region ${roman ? 'roman' : 'barbarian'}" viewBox="${s.x - pad} ${s.y - pad} ${s.w + pad * 2} ${s.h + pad * 2}"
      role="img" aria-label="${provinceName(province)}"><path d="${s.d}" /></svg>`;
}

const SPQR = `<svg class="bs-spqr" viewBox="0 0 40 40" role="img" aria-label="Provincia romana">
  <circle cx="20" cy="20" r="18" />
  <path class="laurel" d="M9 27c-3-5-3-11 1-16M31 27c3-5 3-11-1-16" />
  <text x="20" y="23.5" text-anchor="middle" textLength="25" lengthAdjust="spacingAndGlyphs">SPQR</text></svg>`;

export function forcesTables(f: ForcesSnapshot): string {
  const roman = (['mob', 'stat', 'cav', 'aux'] as const)
    .filter((k) => f[k] > 0)
    .map((k) => `<tr><th>${UNIT_LABEL[k]}</th><td>${f[k]}</td></tr>`)
    .join('');
  const foes = [
    ...TRIBES.map((_, t) => t).filter((t) => f.tribes[t] > 0)
      .map((t) => `<tr><th><span class="shape tri" aria-hidden="true"></span>${tribeName(t)}</th><td>${fmt(f.tribes[t])} tribù</td></tr>`),
    ...(['armenii', 'persii'] as const).filter((e) => f[e] > 0)
      .map((e) => `<tr><th><span class="shape dia" aria-hidden="true"></span>${empireName(e)}</th><td>${f[e]} ${f[e] === 1 ? 'esercito' : 'eserciti'}</td></tr>`),
  ].join('');
  return `<div class="bs-forces">
    <section><h3><span class="shape sq" aria-hidden="true"></span>Forze romane</h3>
      <table class="forces"><tbody>${roman || '<tr><th>nessuna</th><td></td></tr>'}</tbody></table></section>
    <section><h3>Forze ostili presenti</h3>
      <table class="forces"><tbody>${foes || '<tr><th>nessuna</th><td></td></tr>'}</tbody></table></section>
  </div>`;
}

/** Province silhouette with the SPQR badge when Roman. */
export const emblemHtml = (province: number, roman: boolean): string => `<div class="bs-emblem">${silhouetteSvg(province, roman)}${roman ? SPQR : ''}</div>`;

/** Province silhouette, title and year. */
export function battleHead(province: number, year: number, roman: boolean): string {
  return `<header class="bs-head">
          ${emblemHtml(province, roman)}
          <div><h2 id="bs-title">Combattimento — ${provinceName(province)}</h2><p class="note">${shownYear(year)} d.C.</p></div>
          <button type="button" class="bs-new" data-action="new-game">Nuova partita</button>
        </header>`;
}

/** Opens the battle screen in `root`; calls `onDone` when the player continues. */
export function showBattleScreen(root: HTMLElement, scene: BattleScene, mode: GameMode, onDone: () => void): void {
  const roman = scene.before.mob + scene.before.stat > 0;
  root.innerHTML = `
    <div class="battle-screen" role="dialog" aria-modal="true" aria-labelledby="bs-title">
      <div class="bs-inner">
        ${battleHead(scene.province, scene.year, roman)}
        ${forcesTables(scene.before)}
        <div class="bs-choice"></div>
        <ol class="bs-steps" aria-live="polite"></ol>
        <footer class="bs-foot">
          <button type="button" data-action="battle-skip">Mostra tutto</button>
          <button type="button" class="primary" data-action="battle-continue" hidden>Continua</button>
        </footer>
      </div>
    </div>`;
  root.hidden = false;
  const screen = root.querySelector<HTMLElement>('.battle-screen')!;
  const choice = root.querySelector<HTMLElement>('.bs-choice')!;
  const list = root.querySelector<HTMLElement>('.bs-steps')!;
  const skip = root.querySelector<HTMLButtonElement>('[data-action="battle-skip"]')!;
  const cont = root.querySelector<HTMLButtonElement>('[data-action="battle-continue"]')!;
  let showAll: (() => void) | undefined;

  const play = (r: BattleReport) => {
    showAll = presenterFor(mode)(list, r, () => {
      skip.hidden = true;
      cont.hidden = false;
      cont.focus();
    });
  };
  skip.addEventListener('click', () => showAll?.());
  // A click anywhere on the screen also reveals the remaining steps.
  screen.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('button')) showAll?.();
  });
  cont.addEventListener('click', () => {
    root.hidden = true;
    root.innerHTML = '';
    onDone();
  });

  if (scene.choice) {
    const c = scene.choice;
    skip.hidden = true;
    const count = (f: FoeId) =>
      f.kind === 'tribe' ? `${fmt(scene.before.tribes[f.tribe])} tribù` : `${scene.before[f.empire]} ${scene.before[f.empire] === 1 ? 'esercito' : 'eserciti'}`;
    choice.innerHTML = `
      <p class="forces-line">Forza d’attacco <strong>${c.strength}</strong> · scegli un nemico</p>
      ${c.persianWarning ? '<p class="warn">⚠ Assalto persiano: se restano eserciti persiani, attaccheranno a ondate fino a eliminare le tue legioni mobili.</p>' : ''}
      <div class="foe-list">${c.foes
        .map((f, i) => `<button type="button" class="foe" data-foe="${i}">
          <span class="shape ${f.kind === 'tribe' ? 'tri' : 'dia'}" aria-hidden="true"></span>
          Attacca <strong>${foeLabel(f)}</strong> <small>${count(f)}</small></button>`)
        .join('')}</div>`;
    choice.querySelectorAll<HTMLButtonElement>('button[data-foe]').forEach((b) =>
      b.addEventListener('click', () => {
        const report = c.pick(c.foes[Number(b.dataset.foe)]);
        if (!report) return;
        choice.querySelectorAll('button').forEach((x) => (x.disabled = true));
        b.classList.add('chosen');
        skip.hidden = false;
        play(report);
      }),
    );
    choice.querySelector<HTMLButtonElement>('button[data-foe]')?.focus();
  } else if (scene.report) {
    const a = scene.report.romanAttack;
    choice.innerHTML = a
      ? `<p class="forces-line">Forza d’attacco <strong>${a.strength}</strong> · unico nemico: ${foeLabel(a.target)}</p>`
      : '';
    play(scene.report);
    skip.focus();
  }
}
