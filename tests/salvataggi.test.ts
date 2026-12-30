// The five save slots.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newGame } from '../src/core/engine';
import { SLOTS, listSaves, loadGame, saveGame, slotForNewGame } from '../src/persistence/saveLoad';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});
const game = (seed = 1) => ({ state: newGame(seed).state, log: [] });
const saveAt = (slot: number, time: number) => {
  vi.spyOn(Date, 'now').mockReturnValueOnce(time);
  saveGame(game(slot), slot);
};

describe('save slots', () => {
  it('a new game takes the first free slot', () => {
    expect(listSaves()).toEqual(Array(SLOTS).fill(null));
    saveAt(0, 10);
    saveAt(2, 20);
    expect(slotForNewGame()).toBe(1);
  });

  it('when all are taken, the game saved longest ago gives way', () => {
    [50, 40, 10, 30, 20].forEach((t, i) => saveAt(i, t));
    expect(slotForNewGame()).toBe(2);
    saveAt(2, 60);
    expect(slotForNewGame()).toBe(4);
  });

  it('the single save of before moves into a free slot, once, and is the first to give way', () => {
    store.set('fall-of-rome-save-v1', JSON.stringify(game(7)));
    expect(listSaves()[0]?.state).toEqual(game(7).state);
    expect(store.has('fall-of-rome-save-v1')).toBe(false);
    for (let i = 1; i < SLOTS; i++) saveAt(i, i);
    expect(slotForNewGame()).toBe(0);
  });

  it('the old save waits when there is no room, and quick mode stays apart', () => {
    for (let i = 0; i < SLOTS; i++) saveAt(i, i + 1);
    store.set('fall-of-rome-save-v1', JSON.stringify(game(7)));
    listSaves();
    expect(store.has('fall-of-rome-save-v1')).toBe(true);
    saveGame(game(9), 'quick');
    expect(loadGame('quick')?.state).toEqual(game(9).state);
    expect(listSaves()).toHaveLength(SLOTS);
  });
});
