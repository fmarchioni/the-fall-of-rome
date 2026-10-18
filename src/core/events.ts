// Game events: the engine's narrative output, consumed by the event log and the
// battle presentation. Events never feed back into the simulation.

import type { Empire, FoeId } from '../data/foes';
import type { Movers } from './state';

export interface UnitCounts {
  mob: number;
  stat: number;
  cav: number;
  aux: number;
}

export interface ForcesSnapshot extends UnitCounts {
  tribes: number[];
  armenii: number;
  persii: number;
}

export interface CounterAttackWave {
  /** Enemy strength rolled for this wave. */
  force: number;
  romanLosses: UnitCounts;
  /** Armies of the other empire destroyed by the leftover force. */
  armiesHit: number;
}

export interface CounterAttack {
  by: Empire | 'tribes';
  waves: CounterAttackWave[];
}

export interface BattleReport {
  province: number;
  year: number;
  before: ForcesSnapshot;
  after: ForcesSnapshot;
  /** Absent when the Romans had no attack strength or no foe was present. */
  romanAttack?: {
    target: FoeId;
    strength: number;
    damage: number;
    /** Tribes (possibly fractional) or armies removed by the attack. */
    destroyed: number;
    wipedOut: boolean;
  };
  counterAttacks: CounterAttack[];
  /** Tribes lost to leftover enemy force and attrition (TL). */
  tribalLosses: number;
}

export type GameEvent =
  | { type: 'income'; province: number; amount: number; savings: number }
  | { type: 'convert'; province: number; count: number }
  | { type: 'disband'; province: number; unit: 'mob' | 'stat'; count: number }
  | { type: 'recruit'; province: number; unit: 'mob' | 'cav' | 'aux'; count: number }
  | { type: 'transfer'; from: number; to: number; amount: number }
  | { type: 'armyEconomy'; province: number; empire: Empire; before: number; after: number }
  | { type: 'move'; from: number; to: number; forces: Movers }
  | { type: 'tribeMigration'; from: number; to: number; tribe: number; count: number }
  | { type: 'armyMigration'; from: number; to: number; empire: Empire }
  | { type: 'provinceLost'; province: number }
  | { type: 'provinceGained'; province: number }
  | { type: 'battle'; report: BattleReport }
  | { type: 'phase'; phase: 'income' | 'movement' | 'combat'; year: number }
  | { type: 'gameOver'; earlyEnd: boolean };
