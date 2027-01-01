// Who is coming and what history says of it, for the panel before a battle (choicesPanel.ts).

import { peopleId } from '../core/assaults';
import { fieldFoes } from '../core/pacts';
import type { GameState } from '../core/state';
import { EPISODES } from '../data/episodes';
import { BY_THEN } from '../data/whatif';
import { PROVINCES } from '../data/provinces';
import type { People } from '../data/history';
import { provinceName } from './text';

/** These sentences are plain Italian: not the Latin names of the game. */
const NAMES: Readonly<Record<People, string>> = {
  SCOTI: 'gli Scoti', PICTI: 'i Pitti', BERBERI: 'i Berberi', SAXONES: 'i Sassoni', ALLEMANI: 'gli Alemanni', VANDALI: 'i Vandali', BURGUNDII: 'i Burgundi',
  VISIGOTHI: 'i Visigoti', OSTRAGOTHI: 'gli Ostrogoti', HUNNI: 'gli Unni', ARABI: 'gli Arabi', ARMENII: 'gli Armeni', PERSII: 'i Persiani',
};

export interface Tidings {
  /** "Gli Unni guidati da Attila stanno arrivando in Gallia." */
  coming: string[];
  stories: string[];
  /** Who comes only because history went differently, and why. */
  whatIf?: string;
  /** The question before a battle in the open. */
  question: string;
}

/** Only peoples that came this very turn, and are still at war there. */
export function tidings(s: GameState, province: number): Tidings {
  const foes = fieldFoes(s, province), name = PROVINCES[province].name;
  const at = (s.arrivals ?? []).filter((a) => a.to === name).flatMap((a) => {
    const id = JSON.stringify(peopleId(a.people));
    return foes.some((f) => JSON.stringify(f) === id) ? [{ ...a, name: a.called ?? NAMES[a.people] }] : [];
  });
  const capital = (t: string) => t[0].toUpperCase() + t.slice(1);
  const episode = (people: string) => EPISODES.find((e) => e.year === s.year && e.to === name && e.people === people);
  at.sort((a, b) => (episode(a.people)?.when ?? Infinity) - (episode(b.people)?.when ?? Infinity) || 0);
  const known = at.flatMap((a) => {
    const e = episode(a.people);
    return e ? [{ ...e, name: a.name }] : [];
  });
  return {
    coming: at.filter((a) => a.who).map((a) => `${capital(a.name)} guidati da ${a.who} stanno arrivando in ${provinceName(province)}.`),
    stories: known.map((e) => e.story),
    ...(at.some((a) => a.whatIf) && BY_THEN[name] ? { whatIf: BY_THEN[name] } : {}),
    // The battle in the open is against all of them.
    question: known.length ? `Vuoi intercettare ${foes.length > 1 ? 'i nemici' : known[0].name} ${known[0].place}?` : 'Vuoi intercettarli in campo aperto?',
  };
}
