// Game events: the engine's narrative output, consumed by the event log and the
// battle presentation. Events never feed back into the simulation.

import type { Empire, FoeId } from '../data/foes';
import type { TreatyKind } from './diplomacy';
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
  /** Commander mode: fought by the player on the field (src/battaglia), not by resolveCombat. */
  commanded?: BattleResult;
  /** Fought in the open against newcomers: the fort was not attacked (intercept.ts). */
  intercept?: true;
}

/** How a commanded battle ended: enemy routed, Romans routed, or nightfall with both still there. */
export type BattleResult = 'won' | 'lost' | 'draw';

export type GameEvent =
  | { type: 'income'; province: number; amount: number; savings: number }
  | { type: 'convert'; province: number; count: number }
  | { type: 'disband'; province: number; unit: 'mob' | 'stat'; count: number }
  | { type: 'recruit'; province: number; unit: 'mob' | 'stat' | 'cav' | 'aux'; count: number }
  | { type: 'transfer'; from: number; to: number; amount: number }
  | { type: 'armyEconomy'; province: number; empire: Empire; before: number; after: number }
  | { type: 'move'; from: number; to: number; forces: Movers }
  | { type: 'tribeMigration'; from: number; to: number; tribe: number; count: number; who?: string; called?: string }
  | { type: 'armyMigration'; from: number; to: number; empire: Empire; count?: number; who?: string; called?: string }
  /** After a defeat in the open: do the winners go on against the fort? `left`: share of them still standing, and the chance that they do. */
  | { type: 'pursuit'; province: number; left: number; attack: boolean }
  /** A people attacked at home leaves a garrison and withdraws; without `to` it submits. */
  | { type: 'withdraw'; province: number; foe: FoeId; to?: number }
  /** The city gate was broken in battle: the next income pays for it. */
  | { type: 'gateBroken'; province: number; cost: number }
  /** RULE R-37: what the player has done changes the calendar of the assaults (data/whatif.ts). Told once. */
  | { type: 'domino'; id: string }
  | { type: 'provinceLost'; province: number }
  | { type: 'provinceGained'; province: number }
  | { type: 'treaty'; province: number; foe: FoeId; kind: TreatyKind; price: number; to?: number; against?: FoeId; destroyed?: number }
  | { type: 'bribe'; province: number; foe: FoeId; coins: number; roll: number; accepted: boolean }
  | { type: 'swords'; province: number; foe: FoeId; to: number; against: FoeId; destroyed: number }
  | { type: 'abandon'; province: number; to: number; forces: Movers; disbanded: number; money: number }
  | { type: 'pactPaid'; province: number; foe: FoeId; amount: number }
  | { type: 'pactBroken'; province: number; foe: FoeId; why: 'unpaid' | 'revolt' | 'betrayal' | 'denounced'; to?: number }
  | { type: 'battle'; report: BattleReport }
  | { type: 'phase'; phase: 'income' | 'movement' | 'combat'; year: number }
  | { type: 'gameOver'; earlyEnd: boolean; /** R-36: the year Italy fell, and the West with it. */ italyLost?: number };
