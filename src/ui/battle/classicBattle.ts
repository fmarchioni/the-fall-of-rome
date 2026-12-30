// "Classic" battle presentation: the original text screens, revealed step by step.
// It only reads the engine's BattleReport; the outcome is already decided.

import type { BattleReport, UnitCounts } from '../../core/events';
import { TRIBES } from '../../data/foes';
import { UNIT_LABEL, empireName, fmt, foeLabel, provinceName, tribeName } from '../text';

const UNIT_SINGULAR = { mob: 'legione mobile', stat: 'legione statica', cav: 'cavalleria', aux: 'ausiliario' } as const;

function lossText(l: UnitCounts): string {
  const parts = (['mob', 'stat', 'cav', 'aux'] as const)
    .filter((k) => l[k] > 0)
    .map((k) => `${l[k]} ${l[k] === 1 ? UNIT_SINGULAR[k] : UNIT_LABEL[k]}`);
  return parts.length ? `perse ${parts.join(', ')}` : 'nessuna perdita romana';
}

function resultTable(r: BattleReport): string {
  const rows: string[] = [];
  for (const k of ['mob', 'stat', 'cav', 'aux'] as const) {
    if (r.before[k] + r.after[k] > 0) rows.push(row(UNIT_LABEL[k], r.before[k], r.after[k], 'sq', 'roman'));
  }
  TRIBES.forEach((_, t) => {
    if (r.before.tribes[t] + r.after.tribes[t] > 0) rows.push(row(tribeName(t), r.before.tribes[t], r.after.tribes[t], 'tri'));
  });
  for (const e of ['armenii', 'persii'] as const) {
    if (r.before[e] + r.after[e] > 0) rows.push(row(empireName(e), r.before[e], r.after[e], 'dia'));
  }
  return `<table class="bs-result"><thead><tr><th>Esito</th><th>Prima</th><th>Dopo</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

function row(label: string, before: number, after: number, shape: string, side = ''): string {
  const cls = [side, after < before ? 'down' : ''].filter(Boolean).join(' ');
  return `<tr class="${cls}"><th><span class="shape ${shape}" aria-hidden="true"></span>${label}</th><td>${fmt(before)}</td><td>${fmt(after)}</td></tr>`;
}

/** The successive lines of a battle, as HTML fragments. */
export function classicSteps(r: BattleReport): string[] {
  const steps: string[] = [];
  const a = r.romanAttack;
  if (a) {
    const unit = a.target.kind === 'tribe' ? 'tribù' : 'eserciti';
    steps.push(
      `<strong>Attacco romano</strong> contro ${foeLabel(a.target)}: forza ${a.strength} → colpo ${fmt(a.damage)}.<br>` +
        `${foeLabel(a.target)}: ${fmt(a.destroyed)} ${unit} eliminati.`,
    );
  } else {
    steps.push('<strong>Nessun attacco romano</strong>: qui ci sono solo legioni statiche.');
  }
  for (const c of r.counterAttacks) {
    const who = c.by === 'tribes' ? 'Le tribù' : `I ${empireName(c.by)}`;
    const other = c.by === 'tribes' ? 'orientali' : empireName(c.by === 'armenii' ? 'persii' : 'armenii');
    c.waves.forEach((w, i) => {
      const label = c.waves.length > 1 ? `<strong>Assalto persiano</strong>, ondata ${i + 1}` : `<strong>${who} contrattaccano</strong>`;
      const hit = w.armiesHit > 0 ? `; ${w.armiesHit} eserciti ${other} travolti` : '';
      steps.push(`${label}: forza ${fmt(w.force)} → ${lossText(w.romanLosses)}${hit}.`);
    });
  }
  steps.push(resultTable(r));

  const outcome: string[] = [];
  if (a?.wipedOut) outcome.push(`<span class="good">${foeLabel(a.target)} annientati!</span>`);
  const legionsBefore = r.before.mob + r.before.stat;
  const legionsAfter = r.after.mob + r.after.stat;
  if (legionsBefore > 0 && legionsAfter === 0) outcome.push(`<span class="bad">${provinceName(r.province)} è perduta.</span>`);
  else if (legionsAfter > 0) outcome.push(`${provinceName(r.province)} resta romana.`);
  steps.push(`<p class="bs-outcome">${outcome.join(' ')}</p>`);
  return steps;
}

/**
 * Appends the steps to `list` one after another with a fade-in from below.
 * Returns a function that shows everything at once.
 */
export function playClassic(list: HTMLElement, r: BattleReport, onFinished: () => void, delayMs = 750): () => void {
  const items = classicSteps(r).map((html) => {
    const li = document.createElement('li');
    li.className = 'bs-step';
    li.innerHTML = html;
    list.append(li);
    return li;
  });
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let next = 0;
  let timer: number | undefined;
  let done = false;
  const reveal = () => {
    const li = items[next++];
    li.classList.add('shown');
    li.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    if (next < items.length) timer = window.setTimeout(reveal, delayMs);
    else finish();
  };
  const finish = () => {
    if (done) return;
    done = true;
    onFinished();
  };
  const showAll = () => {
    window.clearTimeout(timer);
    items.forEach((li) => li.classList.add('shown'));
    next = items.length;
    finish();
  };
  if (reduce) showAll();
  else timer = window.setTimeout(reveal, 250);
  return showAll;
}
