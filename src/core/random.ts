// Random number source. The original uses C64 RND(1) without reseeding; it is
// not reproducible bit-for-bit without an emulator, so the engine uses a seeded
// PRNG whose state lives in the (serializable) game state.

export interface Rng {
  /** Uniform value in [0, 1), like RND(1). */
  next(): number;
}

/** One mulberry32 step: returns the value and the new 32-bit state. */
export function mulberry32(state: number): [value: number, nextState: number] {
  const a = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, a];
}

/** Rng that reads and advances `holder.rngState`, keeping the game state the single source of truth. */
export function stateRng(holder: { rngState: number }): Rng {
  return {
    next() {
      const [value, next] = mulberry32(holder.rngState);
      holder.rngState = next;
      return value;
    },
  };
}

/** Test helper: returns the given values in order and fails loudly when exhausted. */
export function queueRng(values: readonly number[]): Rng & { remaining(): number } {
  let i = 0;
  return {
    next() {
      if (i >= values.length) throw new Error(`queueRng exhausted after ${values.length} values`);
      return values[i++];
    },
    remaining: () => values.length - i,
  };
}
