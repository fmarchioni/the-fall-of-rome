// The generals of commander mode: the window at the start of a game where the player picks
// the two to lead in person.

import { isRoman, YEAR_STEP, type ProvinceState } from '../core/state';
import { GENERALS, generalOf, LED, LED_STRENGTH } from '../data/generals';
import { PROVINCES } from '../data/provinces';
import { RITRATTI } from './ritratti';
import { provinceName } from './text';

const portrait = (id: number, cls: string) => `<img class="${cls}" src="${RITRATTI[id]}" alt="">`;

/** The standard of the legions, planted on the medallion of a general already chosen. */
const VEXILLUM = `<svg class="vexillum" viewBox="0 0 60 90" aria-hidden="true">
  <path d="M30 6V88" stroke="#2a1a08" stroke-width="6" stroke-linecap="round"/><path d="M30 6V88" stroke="#c99a3c" stroke-width="3" stroke-linecap="round"/>
  <path d="M30 1l5 8-5 8-5-8z" fill="#ffd84a" stroke="#2a1a08" stroke-width="1.5"/>
  <path d="M8 21H52V63H8z" fill="#a81616" stroke="#2a1a08" stroke-width="2"/>
  <path d="M12 25H48V58H12z" fill="none" stroke="#ffd84a" stroke-width="1.6"/>
  <path d="M8 63H52V69H8z" fill="#ffd84a" stroke="#2a1a08" stroke-width="1.5"/><path d="M14 63v6M20 63v6M26 63v6M34 63v6M40 63v6M46 63v6" stroke="#8a5a10" stroke-width="1.5"/>
  <path d="M4 20H56" stroke="#2a1a08" stroke-width="7" stroke-linecap="round"/><path d="M4 20H56" stroke="#ffd84a" stroke-width="4" stroke-linecap="round"/>
  <text x="30" y="46" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="12.5" fill="#ffe9a8">SPQR</text>
</svg>`;

export interface GeneralsChoice {
  /** The provinces now: only generals whose province is Roman are offered. */
  provinces: readonly ProvinceState[];
  /** The turn: the names follow the years. */
  year: number;
  /** Already leading, not to be changed. */
  keep?: readonly number[];
  /** Fallen with their provinces: a new general must be chosen. Missing at the start of a game. */
  lost?: readonly number[];
  /** The year a province fell, to name who commanded it then. */
  fellIn?(province: number): number;
  done(chosen: number[]): void;
  /** Lights up on the map the province of the general shown, and those already chosen; null at the end. */
  light(shown: number | null, chosen: readonly number[]): void;
}

/** `done` receives the provinces of all the generals led by the player; never called if the player goes back (only at the start). */
export function chooseGenerals(host: HTMLElement, { provinces, year, keep = [], lost, fellIn, done, light }: GeneralsChoice): void {
  const offered = GENERALS.map((_, id) => id).filter((id) => isRoman(provinces[id]) && !keep.includes(id));
  const wanted = Math.min(LED, keep.length + offered.length);
  const box = document.createElement('dialog');
  box.className = 'modal generals';
  box.setAttribute('aria-label', 'Scegli i generali');
  box.innerHTML = `${lost ? `<h2>Scegli un altro generale</h2>
    <p>${lost.map((id) => `${provinceName(id)} è perduta, e con lei ${generalOf(id, fellIn?.(id) ?? year)}`).join('. ')}. Scegli tra chi tiene ancora la sua provincia.</p>` : `<h2>Scegli i tuoi ${LED} generali</h2>
    <p>Guiderai tu le battaglie nelle loro province, e lì i Romani avranno il ${Math.round((LED_STRENGTH - 1) * 100)}% di forza in più. Nelle altre comandano i legati.</p>`}
    <div class="gen-stage">
      <button type="button" data-by="-1" aria-label="Generale precedente">‹</button>
      <div class="gen-track">${offered.map((id, i) => `<button type="button" class="medal" tabindex="-1" aria-hidden="true" data-i="${i}">${portrait(id, '')}${VEXILLUM}</button>`).join('')}</div>
      <button type="button" data-by="1" aria-label="Generale successivo">›</button>
    </div>
    <p class="gen-name" aria-live="polite"></p>
    <button type="button" class="gen-pick" data-pick></button>
    <div class="gen-chosen"></div>
    <div class="gen-end">${lost ? '<span></span>' : '<button type="button" data-back>Indietro</button>'}<button type="button" class="primary" data-go>${lost ? 'Conferma' : 'Inizia la partita'}</button></div>`;
  const $ = <T extends HTMLElement>(s: string) => box.querySelector<T>(s)!;
  let gone = false;
  let k = 0;
  let chosen: number[] = [...keep];
  const show = () => {
    const at = offered[k], mine = chosen.includes(at), full = chosen.length === wanted, p = provinces[at];
    // The medallions turn as on a wheel: one in front, its neighbours at the sides, the others hidden.
    const n = offered.length;
    box.querySelectorAll<HTMLElement>('.medal').forEach((m, i) => {
      const d = ((i - k + n + Math.floor(n / 2)) % n) - Math.floor(n / 2);
      m.style.setProperty('--d', String(d));
      m.classList.toggle('front', d === 0);
      m.classList.toggle('side', Math.abs(d) === 1);
      m.classList.toggle('mine', chosen.includes(offered[i]));
    });
    light(at, chosen);
    $('.gen-name').innerHTML = `<strong>${generalOf(at, year)}</strong> ${provinceName(at)}
      <small>Entrata ${PROVINCES[at].income} · legioni ${p.mob + p.stat} · ${k + 1} di ${offered.length}${mine ? ' · <b>già scelto</b>' : ''}</small>`;
    const pick = $<HTMLButtonElement>('[data-pick]');
    pick.textContent = mine ? 'Rimuovi il generale' : full ? 'Scelta completa: rimuovine uno per cambiare' : 'Scegli questo generale';
    pick.disabled = full && !mine;
    $('.gen-chosen').innerHTML = Array.from({ length: wanted }, (_, i) => {
      const id = chosen[i];
      return id === undefined ? `<div class="gen-slot">${i + 1}° generale: da scegliere</div>`
        : `<button type="button" class="gen-slot" data-see="${id}"${keep.includes(id) ? ' disabled' : ' title="Rivedi"'}>${portrait(id, '')}<span>${generalOf(id, year)}<small>${provinceName(id)}</small></span></button>`;
    }).join('');
    $<HTMLButtonElement>('[data-go]').disabled = !full;
  };
  const turn = (by: number) => {
    k = (k + by + offered.length) % offered.length;
    show();
  };
  box.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.dataset.by) turn(Number(b.dataset.by));
    else if (b.dataset.i) { k = Number(b.dataset.i); show(); }
    else if (b.dataset.see) { k = offered.indexOf(Number(b.dataset.see)); show(); }
    else if (b.dataset.pick !== undefined) {
      const at = offered[k];
      chosen = chosen.includes(at) ? chosen.filter((x) => x !== at) : [...chosen, at];
      show();
      if (chosen.length === wanted) $('[data-go]').focus();
    } else {
      const go = b.dataset.go !== undefined;
      gone = true;
      box.close();
      if (go) done(chosen);
    }
  });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); turn(e.key === 'ArrowLeft' ? -1 : 1); }
  });
  if (lost) box.addEventListener('cancel', (e) => e.preventDefault());
  box.addEventListener('close', () => {
    box.remove();
    removeEventListener('resize', place);
    light(null, []);
    // Closed in some other way (some browsers let a second Esc through): the choice is still due.
    if (lost && !gone) chooseGenerals(host, { provinces, year, keep, lost, fellIn, done, light });
  });
  // Over the right column, so that the whole map stays in sight; in the middle when there is no such column.
  const place = () => {
    const map = host.querySelector('.map-wrap')!.getBoundingClientRect(), room = innerWidth - map.right;
    box.classList.toggle('aside', room > 300);
    box.style.left = room > 300 ? `${map.right + 8}px` : '';
  };
  host.append(box);
  show();
  box.showModal();
  place();
  addEventListener('resize', place);
  $('[data-pick]').focus();
}

/** "Comanda ..." for the information panel. */
export function generalHtml(id: number, year: number, mine: boolean): string {
  const name = generalOf(id, year), before = generalOf(id, year - YEAR_STEP);
  return name ? `<p class="general">${portrait(id, '')}<span><strong>${name}</strong><small>${before !== name ? `Succede a ${before}. ` : ''}${mine ? `★ In battaglia lo guidi tu: +${Math.round((LED_STRENGTH - 1) * 100)}% di forza` : 'Combatte senza di te, coi suoi legati'}</small></span></p>` : '';
}
