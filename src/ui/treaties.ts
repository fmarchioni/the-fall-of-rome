// Texts and controls for the talks with the barbarians (commander mode). Prices,
// offers and reasons all come from src/core/diplomacy.ts.

import { bribesFor, hireDamage, hunsDamage, termsFor, hireTargets, openOffers, retreatsFrom, swordsTarget, treatyPrice, tributeFor, type BribeOffer, type Treaty, type TreatyKind } from '../core/diplomacy';
import { federateAuxilia, fieldFoes, foeCount, pactWith, revoltRisk, type Pact } from '../core/pacts';
import { foesPresent } from '../core/combat';
import type { GameState } from '../core/state';
import { PROVINCES } from '../data/provinces';
import type { FoeId } from '../data/foes';
import { fmt, foeLabel, provinceName } from './text';

export const money = (n: number) => `${n} ${n === 1 ? 'denaro' : 'denari'}`;
const isPersian = (f: FoeId) => f.kind === 'empire' && f.empire === 'persii';

export const treatyLabel = (k: TreatyKind, foe: FoeId): string =>
  k === 'annual' ? (isPersian(foe) ? 'Pace con contributo' : 'Tributo a ogni turno')
    : { tribute: 'Tributo', foedus: 'Foedus', marriage: 'Matrimonio', pass: 'Lasciateli passare', hire: 'Assoldateli', swords: 'Assoldateli', plunder: 'Lasciateli saccheggiare', partition: 'Spartizione', office: 'Comando romano', market: 'Trattato di confine', huns: 'Unni assoldati' }[k];

/** The treaty as a noun, for the log and the messages. */
export const treatyNoun = (k: TreatyKind, foe: FoeId): string =>
  k === 'huns' ? 'Unni assoldati contro' : k === 'pass' ? 'accordo di passaggio' : k === 'hire' || k === 'swords' ? 'ingaggio' : k === 'plunder' ? 'saccheggio concesso' : treatyLabel(k, foe).toLowerCase();

/** Where history lets them go, or -1. */
const passTo = (s: GameState, L: number, foe: FoeId) => { const way = termsFor(s, L, foe, 'pass')?.to; return PROVINCES.findIndex((p) => p.name === way); };

function effect(s: GameState, L: number, k: TreatyKind, foe: FoeId): string {
  const n = foeCount(s.provinces[L], foe);
  switch (k) {
    case 'tribute': return 'pace qui per questo turno e il prossimo';
    case 'annual': return isPersian(foe) ? 'pace ovunque finché paghi, stessa somma ogni turno' : 'pace qui finché paghi; +50% a ogni turno';
    case 'foedus': {
      const terms = termsFor(s, L, foe, k), risk = revoltRisk(s, { province: L, foe, kind: 'foedus', until: 0, price: 0, size: n, risk: terms?.risk, guard: terms?.guard });
      return `${terms?.share === 2 ? 'metà' : '1/3'} dell’entrata a ogni turno${n >= 20 ? `; ausiliari gratis: ${Math.min(3, Math.floor(n / 20))}` : ''}; rivolta ${risk}% a turno${terms?.guard ? `, che cresce con meno di ${terms.guard} legioni` : ''}`;
    }
    case 'marriage': return 'pace ovunque per 3 turni, una volta sola';
    case 'pass': { const to = passTo(s, L, foe); return to < 0 ? 'tutte le tribù vanno nella provincia scelta' : `se ne vanno tutti in ${provinceName(to)}`; }
    case 'office': return 'pace qui per questo turno e i prossimi due';
    case 'market': return 'fiere e santuari aperti: pace qui per questo turno e i prossimi due';
    case 'huns': return `ne eliminano subito ${hunsDamage(n)} su ${n}, poi decidi per gli altri; una volta a turno in tutto l’impero`;
    case 'swords': {
      const t = swordsTarget(s, L)!, first = Math.min(hireDamage(n, t.against), foeCount(s.provinces[t.to], t.against));
      return `stessa somma a ogni turno; pace qui, e a ogni turno colpiscono Picti e Scoti (ora ${foeLabel(t.against)}, ${provinceName(t.to)}: ${first}); crescono del 10%; rivolta 5%, poi +10 a turno`;
    }
    case 'plunder': return 'tutto il risparmio e metà della prossima entrata; pace qui per questo turno e il prossimo';
    case 'partition': return 'cedi la provincia: pace ovunque coi Persiani per 5 turni; la guarnigione si ritira, le legioni statiche si sciolgono';
    case 'hire': return 'pace qui per questo turno; colpiscono chi vuoi, poi crescono del 10%';
  }
}

/** One line for a pact in force. */
export function pactText(s: GameState, L: number, x: Pact): string {
  if (x.kind === 'refusal') return x.bribed ? 'il generale non si è fatto corrompere' : 'patto rotto: non trattano';
  if (x.kind === 'swords') return `mercenari, prossima paga ${x.price}, rivolta ${revoltRisk(s, x)}% a turno`;
  if (x.kind === 'plunder') return `saziati dal saccheggio fino al ${x.until}`;
  if (x.kind === 'foedus') return `federati, rivolta ${revoltRisk(s, x)}% a turno`;
  if (x.kind === 'annual') return `in pace, prossimo tributo ${x.price}${x.province === L ? '' : ` (paga ${provinceName(x.province)})`}`;
  return `in pace fino al ${x.until}`;
}

const foeKey = (f: FoeId) => (f.kind === 'tribe' ? `t${f.tribe}` : f.empire);

/**
 * What can be agreed on the field for now: pay, or give up land. The other treaties of diplomacy.ts
 * (marriage, passage, hiring, plunder) stay in the engine, and are only hidden here.
 */
const ON_FIELD: Partial<Record<TreatyKind, string>> = { tribute: 'Pagate il dazio', annual: 'Dazio a ogni turno', foedus: 'Cedete terre', partition: 'Cedete la provincia' };
/** Historical games: every province has its own (src/data/talks.ts). */
const HISTORICAL: Partial<Record<TreatyKind, string>> = {
  market: 'Trattato di confine', office: 'Nominate generale il loro capo', foedus: 'Cedete terre', huns: 'Assoldate gli Unni', hire: 'Grano perché combattano per voi',
  pass: 'Lasciateli passare', tribute: 'Pagate il dazio', annual: 'Dazio a ogni turno', plunder: 'Lasciateli saccheggiare',
};
const labelsOf = (s: GameState) => (s.history ? HISTORICAL : ON_FIELD);
const labelOf = (s: GameState, L: number, k: TreatyKind, foe: FoeId) => (k === 'foedus' && termsFor(s, L, foe, k)?.share === 2 ? 'Spartite la provincia' : labelsOf(s)[k]);
/** Only what the province can pay for: the rest is not shown. */
export const fieldOffers = (s: GameState, L: number, foe: FoeId): TreatyKind[] => {
  const open = openOffers(s, L, foe);
  return (Object.keys(labelsOf(s)) as TreatyKind[]).filter((k) => open.includes(k) && treatyPrice(s, L, k, foe) <= s.provinces[L].savings);
};

const left = (purse: number, cost: number) => {
  const n = purse - cost;
  return `<small class="left">${cost ? `Ti ${n === 1 ? 'avanzerà' : 'avanzeranno'}` : `Ora non paghi: ti ${n === 1 ? 'resta' : 'restano'}`} ${money(n)}</small>`;
};
/** Inside of the bribe button, for the coins chosen with − and +. */
export const bribeText = (purse: number, { coins, upTo }: BribeOffer): string =>
  `<strong>Corrompi generale</strong> · ${money(coins)}<small>riesce al ${Math.round((100 * upTo) / 6)}%: pace qui per questo turno; se no il denaro è perso</small>${left(purse, coins)}`;

/** The choices of the negotiation panel, one group per people, each with room for a portrait (canvas[data-face]) and what
 *  is left in the purse after signing. */
export function talksHtml(s: GameState, L: number): string {
  const p = s.provinces[L], purse = p.savings;
  return fieldFoes(s, L).map((foe) => {
    const offers = fieldOffers(s, L, foe), price = (k: TreatyKind) => treatyPrice(s, L, k, foe);
    const broken = pactWith(s, L, foe);
    const note = broken ? `<p class="na">${broken.bribed ? 'Il generale ha tenuto il denaro: combatte.' : 'Il patto è stato rotto: questo turno non trattano.'}</p>` : '';
    const bribe = bribesFor(s, L, foe), most = bribe.length;
    const step = (by: number, sign: string, label: string) => `<button type="button" data-step="${by}" aria-label="${label}"${by < 0 ? ' disabled' : ''}>${sign}</button>`;
    const bribes = most ? `<div class="talk bribe"><button type="button" data-bribe="1" data-foe="${foeKey(foe)}">${bribeText(purse, bribe[0])}</button>${most > 1 ? `<span class="steps">${step(-1, '−', 'Offri un denaro in meno')}${step(1, '+', 'Offri un denaro in più')}</span>` : ''}</div>` : '';
    const rows = offers.map((k) => {
      const where = k === 'partition' ? `<select aria-label="Dove ritirarsi">${retreatsFrom(s, L).map((n) => `<option value="${n}">ritirata in ${provinceName(n)}</option>`).join('')}</select>`
        : k === 'hire' ? `<select aria-label="Contro chi">${hireTargets(s, L, foe).map((t, i) => `<option value="${i}">contro ${foeLabel(t.against)}, ${provinceName(t.to)}</option>`).join('')}</select>` : '';
      return `<div class="talk"><button type="button" data-treaty="${k}" data-foe="${foeKey(foe)}"><strong>${labelOf(s, L, k, foe)}</strong> · ${price(k) ? money(price(k)) : 'niente ora'}<small>${effect(s, L, k, foe)}</small>${left(purse, price(k))}</button>${where}</div>`;
    });
    return `<section class="talks"><h3><canvas width="100" height="84" data-face="${foeKey(foe)}"></canvas><span>${foeLabel(foe)}<small>${fmt(foeCount(p, foe))} ${foe.kind === 'tribe' ? 'tribù' : foeCount(p, foe) === 1 ? 'esercito' : 'eserciti'}</small></span></h3>${rows.join('')}${bribes}${note}</section>`;
  }).join('');
}

/** Reads the treaty behind a clicked button of talksHtml. */
export function treatyFrom(s: GameState, L: number, b: HTMLButtonElement): Treaty {
  const foe = fieldFoes(s, L).find((f) => foeKey(f) === b.dataset.foe)!;
  const kind = b.dataset.treaty as TreatyKind;
  const v = Number(b.parentElement?.querySelector('select')?.value);
  if (kind === 'pass' && passTo(s, L, foe) >= 0) return { kind, foe, to: passTo(s, L, foe) };
  if (kind === 'pass' || kind === 'partition') return { kind, foe, to: v };
  if (kind === 'hire') return { kind, foe, ...hireTargets(s, L, foe)[v] };
  return { kind, foe };
}

/** Income step: pacts in force here and what talks would cost, so money can be put aside. */
export function incomePactsHtml(s: GameState, L: number): string {
  if (!s.commander) return '';
  const p = s.provinces[L];
  const foes = foesPresent(p);
  const here = foes.map((f) => ({ f, x: pactWith(s, L, f) }));
  // A peace paid from here still costs when none of them is around.
  for (const x of s.pacts ?? []) if (x.province === L && x.due && !foes.some((f) => foeKey(f) === foeKey(x.foe))) here.push({ f: x.foe, x });
  if (!here.length) return '';
  const aux = federateAuxilia(s, L);
  return `<fieldset class="pacts"><legend>Popoli nella provincia</legend>
    <ul>${here.map(({ f, x }) => (x && x.kind !== 'refusal'
      ? `<li>${foeLabel(f)}: ${pactText(s, L, x)}${x.due ? ` · pagati ${x.due}` : x.unpaid ? ' · <span class="warn">non pagati</span>' : ''} <button type="button" data-denounce="${foeKey(f)}">Rompi il patto</button></li>`
      : `<li>${foeLabel(f)}: ${x ? pactText(s, L, x) : `per un tributo servono circa ${tributeFor(f, foeCount(p, f))} di risparmio`}</li>`)).join('')}</ul>
    ${aux ? `<p class="note">Ausiliari gratis dai federati, per questo turno: ${aux}.</p>` : ''}</fieldset>`;
}
export const foeFromKey = (s: GameState, L: number, key: string): FoeId | undefined =>
  [...foesPresent(s.provinces[L]), ...(s.pacts ?? []).map((x) => x.foe)].find((f) => foeKey(f) === key);
