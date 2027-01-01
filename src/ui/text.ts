// Italian UI texts. Proper names stay as in the original game.

import { EMPIRE_NAMES, TRIBES, type Empire, type FoeId } from '../data/foes';
import { PROVINCES } from '../data/provinces';
import type { Outcome } from '../core/state';

const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

export const provinceName = (id: number) => titleCase(PROVINCES[id].name);
/** With the article: "la Dacia", "l’Italia", "il Pontus". */
export function provinceThe(id: number, start = false): string {
  const n = provinceName(id);
  const s = /^[aeiouh]/i.test(n) ? `l’${n}` : `${n === 'Pontus' || n === 'Bosporus' ? 'il' : 'la'} ${n}`;
  return start ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
/** "dalla Dacia", "dall’Italia", "dal Pontus". */
export const provinceFrom = (id: number) => `da${provinceThe(id).replace(/^il /, 'l ').replace(/^l(a |’)/, 'll$1')}`;
/** "a, b e c". */
export const listed = (x: readonly string[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} e ${x.at(-1)}` : x.join(''));
export const tribeName = (t: number) => titleCase(TRIBES[t]);
export const empireName = (e: Empire) => titleCase(EMPIRE_NAMES[e]);
export const foeLabel = (f: FoeId) => (f.kind === 'tribe' ? tribeName(f.tribe) : empireName(f.empire));
/** With the article: "i Vandali", "gli Scoti". */
export const foeWithArticle = (f: FoeId) => { const n = foeLabel(f); return `${/^([aeiouh]|s[^aeiou]|z)/i.test(n) ? 'gli' : 'i'} ${n}`; };

export const PHASE_LABEL = {
  income: 'Entrate e spese',
  movement: 'Movimento',
  combat: 'Combattimento',
  over: 'Partita conclusa',
} as const;

export const UNIT_LABEL = {
  mob: 'legioni mobili',
  stat: 'legioni statiche',
  cav: 'cavalleria',
  aux: 'ausiliari',
} as const;

export const OUTCOME_LABEL: Record<Outcome, string> = {
  'STRATEGIC DEFEAT': 'Sconfitta strategica',
  'PARTIAL DEFEAT': 'Sconfitta parziale',
  'HISTORIC RESULT': 'Risultato storico',
  'PARTIAL SUCCESS': 'Successo parziale',
  'STRATEGIC VICTORY': 'Vittoria strategica',
};

/** RULE R-36, wherever the player is about to leave Italy without legions. */
export const ITALY_WARNING = 'Se a fine turno l’Italia non ha legioni, cade l’impero d’Occidente e la partita finisce.';

const MESSAGES: Record<string, string> = {
  'THERE IS NOT ENOUGH MONEY FOR THAT.': 'Non c’è abbastanza denaro.',
  'NOT ENOUGH MOBILE LEGIONS AVAILABLE.': 'Non ci sono abbastanza legioni mobili.',
  'ONLY 1 CAVALRY TO 3 MOBILE LEGIONS.': 'Al massimo 1 cavalleria ogni 3 legioni mobili.',
  'ONLY 1 AUXILIES TO 2 MOBILE LEGIONS.': 'Al massimo 1 ausiliario ogni 2 legioni mobili.',
  'THAT PROVINCE IS NOT ROMAN!': 'Quella provincia non è romana.',
  'DESTINATION TOO FAR': 'Destinazione non confinante.',
  'YOU DO NOT HAVE THAT MANY MOBILE LEGIONS': 'Non hai così tante legioni mobili.',
  'YOU DO NOT HAVE THAT MANY CAVALRY': 'Non hai così tanta cavalleria.',
  'YOU DO NOT HAVE THAT MANY AUXILIES': 'Non hai così tanti ausiliari.',
  'They will not talk about that.': 'Di questo non vogliono parlare.',
  'No Roman province to fall back to.': 'Nessuna provincia romana confinante dove ritirarsi.',
  'Nothing to move.': 'Indica almeno un’unità da muovere.',
  'FOE NOT IN PROVINCE': 'Quel nemico non è nella provincia.',
  'Quantities must be whole numbers ≥ 0.': 'Le quantità devono essere numeri interi ≥ 0.',
  'Transfer amounts must be ≥ 1.': 'Le somme da trasferire devono essere ≥ 1.',
  'No money can be moved from this province.': 'Da questa provincia non si può trasferire denaro.',
};

export const translate = (msg: string) => MESSAGES[msg] ?? msg;

export const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
