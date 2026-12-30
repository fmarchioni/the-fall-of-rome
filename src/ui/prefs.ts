// Player preferences, kept in the browser (per viewer, not part of the save).
// The game mode is not here: it is chosen per game and saved with it.

export interface Prefs {
  /** Speed of the animated battles (1, 2 or 4). */
  battleSpeed: number;
}

const KEY = 'fall-of-rome-prefs-v1';
const DEFAULTS: Prefs = { battleSpeed: 1 };

export function loadPrefs(): Prefs {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>;
    return { battleSpeed: typeof stored.battleSpeed === 'number' ? stored.battleSpeed : DEFAULTS.battleSpeed };
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePrefs(p: Prefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* preferences are a convenience only */
  }
}
