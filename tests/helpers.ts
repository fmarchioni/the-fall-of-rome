import { TRIBES } from '../src/data/foes';
import { PROVINCES } from '../src/data/provinces';
import { createInitialState, type GameState, type ProvinceState } from '../src/core/state';

export const P = Object.fromEntries(PROVINCES.map((p) => [p.name, p.id])) as Record<string, number>;
export const T = Object.fromEntries(TRIBES.map((t, i) => [t, i])) as Record<string, number>;

/** Initial state with some provinces overwritten (fields not given are kept). */
export function stateWith(overrides: Record<number, Partial<ProvinceState>> = {}): GameState {
  const s = createInitialState(1);
  for (const [id, o] of Object.entries(overrides)) Object.assign(s.provinces[Number(id)], o);
  return s;
}

export function tribes(entries: Record<string, number>): number[] {
  const t = new Array(TRIBES.length).fill(0);
  for (const [name, n] of Object.entries(entries)) t[T[name]] = n;
  return t;
}

/** A province with no forces at all, to be customised. */
export const EMPTY: Partial<ProvinceState> = {
  savings: 0,
  mob: 0,
  stat: 0,
  cav: 0,
  aux: 0,
  tribes: tribes({}),
  armenii: 0,
  persii: 0,
  armeniiMoney: 0,
  persiiMoney: 0,
};
