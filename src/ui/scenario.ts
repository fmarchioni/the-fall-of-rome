// The end of the game as an alternative history: a map of Rome after the last turn and the fate of each piece (core/scenario.ts).

import { FALL_OF_EAST, WEST, scenario, type Piece } from '../core/scenario';
import { REAL_FALL } from '../data/history';
import { MAP_H, MAP_W, SHAPES } from '../data/mapShapes';
import { INITIAL_ROMAN_PROVINCES, PROVINCES } from '../data/provinces';
import { hostilePresence, isRoman, italyLost, shownYear, type GameState } from '../core/state';
import { MAPPA } from './mappa';
import { listed, provinceName } from './text';

/** A western piece without Italy takes its name, and its real counterpart, from its richest province. */
const REALMS: Record<string, [name: string, like: string]> = {
  GALLIA: ['Il regno romano di Gallia', 'Come quello di Siagrio a Soissons, che nella storia resistette fino al 486.'],
  AFRICA: ['L’Africa romana', 'Cartagine ha grano e navi: è la provincia che può vivere meglio anche senza Roma.'],
  HISPANIA: ['La Hispania romana', 'Dietro i Pirenei, con le sue miniere, è un impero in piccolo.'],
  ILLYRIA: ['L’Illyria romana', 'Come la Dalmazia di Giulio Nepote, ultimo imperatore riconosciuto, che resse fino al 480.'],
  BRITANNIA: ['La Britannia romana', 'Come quella di Ambrogio Aureliano, sola contro i Sassoni.'],
};
const names = (ids: readonly number[]) => listed(ids.map(provinceName));
const guardText = (p: Piece) => `${p.legions} ${p.legions === 1 ? 'legione' : 'legioni'}, ${p.guard >= 1.3 ? 'molte per un territorio così' : p.guard <= 0.7 ? 'troppo poche per durare' : 'quanto basta'}`;

function westHtml(p: Piece, whole: boolean): string {
  const italy = p.provinces.some((i) => PROVINCES[i].name === 'ITALIA');
  const richest = [...p.provinces].sort((a, b) => PROVINCES[b].income - PROVINCES[a].income || a - b)[0];
  const [name, like] = whole
    ? ['L’impero d’Occidente, intero', `Il ${REAL_FALL} passa senza che nessuno deponga l’imperatore: Roma governa ancora dalla Britannia all’Africa.`]
    : italy
      ? ['L’impero d’Occidente', p.provinces.length === 1 ? 'Ridotto alla sola Italia, come nella storia.' : 'C’è ancora un imperatore a Ravenna, con meno terre di un tempo.']
      : REALMS[PROVINCES[richest].name];
  const against = p.year - REAL_FALL;
  return `<li><h3>${name} <span>fino al ${p.year} circa</span></h3>
    <p>${names(p.provinces)}. ${like} ${guardText(p)}.${p.disputed.length ? ` ${p.disputed.length === 1 ? 'Contesa' : 'Contese'}: ${names(p.disputed)}.` : ''}
    ${against > 0 ? `Dura ${against} ${against === 1 ? 'anno' : 'anni'} più dell’Occidente vero.` : against < 0 ? 'Non arriva al 476.' : 'Finisce come nella storia vera.'}</p></li>`;
}

function eastHtml(p: Piece | undefined): string {
  if (!p) return '<li><h3>L’Oriente</h3><p>Perduto: non ci sarà nessuna Bisanzio.</p></li>';
  const lost = PROVINCES.slice(0, INITIAL_ROMAN_PROVINCES).filter(({ id }) => !WEST.includes(id) && !p.provinces.includes(id)).map(({ id }) => id);
  const missing = lost.length ? ` Senza ${names(lost)}.` : '';
  return p.year === FALL_OF_EAST
    ? `<li><h3>L’impero d’Oriente <span>fino al ${FALL_OF_EAST}</span></h3><p>Costantinopoli e l’Asia sono romane: Bisanzio nasce come nella storia.${missing}</p></li>`
    : `<li><h3>Quel che resta dell’Oriente <span>fino al ${p.year} circa</span></h3><p>Senza gli Stretti o l’Asia non c’è Bisanzio: ${names(p.provinces)} ${p.provinces.length === 1 ? 'resiste da sola' : 'resistono da sole'}, poi ${p.provinces.length === 1 ? 'cade' : 'cadono'}.${missing}</p></li>`;
}

function mapHtml(s: GameState): string {
  const shapes = SHAPES.map((d, i) => {
    if (!isRoman(s.provinces[i])) return '';
    const side = i >= INITIAL_ROMAN_PROVINCES ? 'new' : WEST.includes(i) ? 'west' : 'east', disputed = hostilePresence(s.provinces[i]) > 0;
    return `<path d="${d}" fill-rule="evenodd" class="${side}${disputed ? ' contested' : ''}"><title>${provinceName(i)}${disputed ? ' (contesa)' : ''}</title></path>`;
  }).join('');
  return `<svg class="scenario-map" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="Le terre romane nel ${shownYear(s.year)}"><image href="${MAPPA}" width="${MAP_W}" height="${MAP_H}" preserveAspectRatio="none"/><g>${shapes}</g></svg>
    <p class="scenario-key"><span class="west">Occidente</span><span class="east">Oriente</span><span class="new">Conquiste</span><span class="contested">Più chiara: contesa</span></p>`;
}

export function scenarioHtml(s: GameState): string {
  const { west, east, wholeWest } = scenario(s);
  return `<section class="scenario"><h2>La storia che hai scritto</h2>${italyLost(s) ? `<p><strong>Nel ${shownYear(s.year)} cade l’Italia, e con lei l’impero d’Occidente.</strong>${west.length ? ' Le province rimaste vanno avanti da sole.' : ''}</p>` : ''}${mapHtml(s)}
    <ul>${west.length ? west.map((p) => westHtml(p, wholeWest)).join('') : '<li><h3>L’Occidente</h3><p>Nel ${shownYear(s.year)} è già tutto perduto.</p></li>'}${eastHtml(east)}</ul></section>`;
}
