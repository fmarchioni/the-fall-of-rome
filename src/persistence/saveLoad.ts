// Local saves in the browser. Storage can be unavailable (private mode, blocked
// site data): every access is guarded and failure only disables saving.
// Five slots, one game each. A quick-mode test game has a slot of its own, so it never
// takes the place of a real one.

import type { GameState } from '../core/state';
import type { LogLine } from '../ui/eventLog';
import type { GameMode } from '../ui/battle/battleScreen';
import type { Intel } from '../ui/intel';

export const SLOTS = 5;
export type SaveSlot = number | 'quick';

const QUICK_KEY = 'fall-of-rome-save-quick-v1';
/** The only save there was before the slots. */
const OLD_KEY = 'fall-of-rome-save-v1';
const keyOf = (slot: SaveSlot) => (slot === 'quick' ? QUICK_KEY : `fall-of-rome-slot-${slot}-v1`);

export interface SaveData {
  state: GameState;
  log: LogLine[];
  /** Enemy numbers known from battles (absent in saves made before this field existed). */
  intel?: Intel;
  /** Classic or modern game (absent in older saves: classic). */
  mode?: GameMode;
  /** Commander mode: provinces whose battles the player leads (absent in older saves: all). */
  generals?: number[];
  /** When it was last saved, in milliseconds (absent in saves made before the slots). */
  savedAt?: number;
}

export function saveGame(data: SaveData, slot: SaveSlot): boolean {
  try {
    localStorage.setItem(keyOf(slot), JSON.stringify({ ...data, savedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

function read(key: string): SaveData | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    return data?.state?.version === 1 ? data : null;
  } catch {
    return null;
  }
}
export const loadGame = (slot: SaveSlot): SaveData | null => read(keyOf(slot));

export function clearSave(slot: SaveSlot): void {
  try {
    localStorage.removeItem(keyOf(slot));
  } catch {
    /* ignore */
  }
}

const ALL = Array.from({ length: SLOTS }, (_, i) => i);

/** The game saved before the slots existed moves into a free one. */
function adoptOldSave(): void {
  const old = read(OLD_KEY);
  const free = ALL.find((i) => !loadGame(i));
  if (!old || free === undefined) return;
  try {
    localStorage.setItem(keyOf(free), JSON.stringify(old));
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* it stays where it was */
  }
}

/** The slots in order, null where free. */
export function listSaves(): (SaveData | null)[] {
  adoptOldSave();
  return ALL.map(loadGame);
}

/** The slot for a new game: the first free one, or that of the game left untouched for longest. */
export function slotForNewGame(saves: readonly (SaveData | null)[] = listSaves()): number {
  const free = saves.findIndex((d) => !d);
  if (free >= 0) return free;
  const times = saves.map((d) => d!.savedAt ?? 0);
  return times.indexOf(Math.min(...times));
}
