// Turns engine events into readable log lines (Italian).

import { DOMINOES } from '../data/whatif';
import type { BattleReport, GameEvent } from '../core/events';
import { shownYear } from '../core/state';
import { money, treatyNoun } from './treaties';
import { UNIT_LABEL, empireName, fmt, foeLabel, provinceName, tribeName } from './text';

export interface LogLine {
  year: number;
  kind: 'phase' | 'economy' | 'military' | 'enemy' | 'battle' | 'loss' | 'gain' | 'end';
  text: string;
}

/** A battle worth showing: Roman units and at least one foe were in the province. */
export function romansInvolved(r: BattleReport): boolean {
  const b = r.before;
  const foes = b.tribes.some((t) => t > 0) || b.armenii > 0 || b.persii > 0;
  return b.mob + b.stat + b.cav + b.aux > 0 && foes;
}

export function battleSummary(r: BattleReport): string {
  const lost = (k: 'mob' | 'stat' | 'cav' | 'aux') => r.before[k] - r.after[k];
  const losses = (['mob', 'stat', 'cav', 'aux'] as const)
    .filter((k) => lost(k) > 0)
    .map((k) => `${lost(k)} ${UNIT_LABEL[k]}`);
  const attack = r.commanded
    ? `${r.intercept ? 'in campo aperto, ' : ''}${{ won: 'vittoria, nemici in fuga', lost: 'sconfitta', draw: 'battaglia sospesa al calare della notte' }[r.commanded]}`
    : r.romanAttack
    ? `attacco contro ${foeLabel(r.romanAttack.target)}: ${fmt(r.romanAttack.destroyed)} ${
        r.romanAttack.target.kind === 'tribe' ? 'tribù' : 'eserciti'
      } eliminati${r.romanAttack.wipedOut ? ' (annientati)' : ''}`
    : 'nessun attacco romano';
  return `${provinceName(r.province)} — ${attack}; perdite romane: ${losses.length ? losses.join(', ') : 'nessuna'}.${r.intercept && r.commanded !== 'won' ? ' I nemici entrano nella provincia, che ora è contesa.' : ''}`;
}

/** Log lines for a batch of events; `stateAfter` tells which provinces are Roman. */
export function describeEvents(events: readonly GameEvent[], year: number, romanIds: Set<number>): LogLine[] {
  const out: LogLine[] = [];
  let y = year;
  for (const e of events) {
    switch (e.type) {
      case 'phase':
        y = e.year;
        out.push({ year: y, kind: 'phase', text: `${shownYear(e.year)} d.C. — fase ${e.phase === 'income' ? 'entrate e spese' : e.phase === 'movement' ? 'movimento' : 'combattimento'}` });
        break;
      case 'income':
        out.push({ year: y, kind: 'economy', text: `${provinceName(e.province)}: entrata ${e.amount}, risparmio ${e.savings}.` });
        break;
      case 'convert':
        out.push({ year: y, kind: 'military', text: `${provinceName(e.province)}: ${e.count} legioni convertite in statiche.` });
        break;
      case 'disband':
        out.push({ year: y, kind: 'loss', text: `${provinceName(e.province)}: ${e.count} ${UNIT_LABEL[e.unit]} sciolte per mancanza di fondi.` });
        break;
      case 'recruit':
        out.push({ year: y, kind: 'military', text: `${provinceName(e.province)}: reclutati ${e.count} ${UNIT_LABEL[e.unit]}.` });
        break;
      case 'transfer':
        out.push({ year: y, kind: 'economy', text: `${provinceName(e.from)} → ${provinceName(e.to)}: trasferiti ${e.amount} denari.` });
        break;
      case 'move':
        out.push({
          year: y,
          kind: 'military',
          text: `${provinceName(e.from)} → ${provinceName(e.to)}: ${[
            e.forces.mob && `${e.forces.mob} legioni`,
            e.forces.cav && `${e.forces.cav} cavalleria`,
            e.forces.aux && `${e.forces.aux} ausiliari`,
          ].filter(Boolean).join(', ')}.`,
        });
        break;
      case 'tribeMigration':
        if (romanIds.has(e.to)) {
          // Numbers are not reported (as in the original): only who moved where.
          out.push({ year: y, kind: 'enemy', text: `${e.called ? e.called[0].toUpperCase() + e.called.slice(1) : `Tribù di ${tribeName(e.tribe)}`} migrano da ${provinceName(e.from)} in ${provinceName(e.to)}${e.who ? `, ${e.called ? 'guidati' : 'guidate'} da ${e.who}` : ''}.` });
        }
        break;
      case 'armyMigration':
        out.push({ year: y, kind: 'enemy', text: `${(e.count ?? 1) > 1 ? 'Eserciti' : 'Un esercito'} ${empireName(e.empire)} ${(e.count ?? 1) > 1 ? 'avanzano' : 'avanza'} da ${provinceName(e.from)} in ${provinceName(e.to)}${e.who ? `, ${(e.count ?? 1) > 1 ? 'guidati' : 'guidato'} da ${e.who}` : ''}.` });
        break;
      case 'armyEconomy':
        // Not reported: enemy army numbers are only learnt in battle.
        break;
      case 'pursuit':
        out.push({ year: y, kind: 'enemy', text: `${provinceName(e.province)}: dopo la battaglia i nemici hanno ancora il ${Math.round(e.left * 100)}% delle forze e ${e.attack ? 'attaccano subito il forte' : 'per ora non attaccano il forte'}.` });
        break;
      case 'withdraw':
        out.push({ year: y, kind: 'gain', text: `${provinceName(e.province)}: ${foeLabel(e.foe)} lasciano una guarnigione nel forte${e.to === undefined ? '; gli altri si sottomettono a Roma' : ` e si ritirano in ${provinceName(e.to)}`}.` });
        break;
      case 'gateBroken':
        out.push({ year: y, kind: 'loss', text: `${provinceName(e.province)}: portone sfondato, ${money(e.cost)} in meno dalla prossima entrata per le riparazioni.` });
        break;
      case 'domino': {
        const tell = DOMINOES.find((d) => d.id === e.id)?.tell;
        if (tell) out.push({ year: y, kind: 'phase', text: `La storia cambia. ${tell}` });
        break;
      }
      case 'provinceLost':
        out.push({ year: y, kind: 'loss', text: `${provinceName(e.province)} non è più romana.` });
        break;
      case 'provinceGained':
        out.push({ year: y, kind: 'gain', text: `${provinceName(e.province)} è ora romana.` });
        break;
      case 'treaty':
        out.push({ year: y, kind: 'gain', text: `${provinceName(e.province)}: ${treatyNoun(e.kind, e.foe)}${e.kind === 'huns' ? '' : ' con'} ${foeLabel(e.foe)}${e.price ? `, ${money(e.price)}` : ''}${
          e.kind === 'huns' ? `; ${e.destroyed} eliminati` : e.kind === 'pass' ? `; vanno in ${provinceName(e.to!)}` : e.kind === 'partition' ? '; la provincia è ceduta' : e.against ? `; colpiscono ${foeLabel(e.against!)} in ${provinceName(e.to!)}: ${e.destroyed} eliminati` : ''}.` });
        break;
      case 'bribe':
        out.push({ year: y, kind: e.accepted ? 'gain' : 'loss', text: `${provinceName(e.province)}: ${money(e.coins)} per corrompere il generale (${foeLabel(e.foe)}): ${e.accepted ? 'per questo turno non combatte' : 'tiene il denaro e combatte'}.` });
        break;
      case 'swords':
        out.push({ year: y, kind: 'gain', text: `${provinceName(e.province)}: i mercenari ${foeLabel(e.foe)} colpiscono ${foeLabel(e.against)} in ${provinceName(e.to)}: ${e.destroyed} eliminati.` });
        break;
      case 'abandon': {
        const { mob, cav, aux } = e.forces;
        const went = [mob && `${mob} ${mob === 1 ? 'legione mobile' : 'legioni mobili'}`, cav && `${cav} di cavalleria`, aux && `${aux} di ausiliari`, e.money && money(e.money)].filter(Boolean).join(', ');
        out.push({ year: y, kind: 'loss', text: `${provinceName(e.province)} abbandonata${went ? `: ${went} verso ${provinceName(e.to)}` : ''}${e.disbanded ? `; legioni statiche sciolte: ${e.disbanded}` : ''}.` });
        break;
      }
      case 'pactPaid':
        out.push({ year: y, kind: 'economy', text: `${provinceName(e.province)}: ${money(e.amount)} a ${foeLabel(e.foe)}, secondo i patti.` });
        break;
      case 'pactBroken':
        out.push({ year: y, kind: 'loss', text: `${provinceName(e.province)}: ${{
          unpaid: `${foeLabel(e.foe)} non pagati, il patto è rotto`,
          revolt: `rivolta dei ${foeLabel(e.foe)}`,
          betrayal: `tradimento dei ${foeLabel(e.foe)}${e.to === undefined ? '' : `, che entrano in ${provinceName(e.to)}`}`,
          denounced: `hai rotto il patto con ${foeLabel(e.foe)}`,
        }[e.why]}.` });
        break;
      case 'battle':
        if (romansInvolved(e.report)) out.push({ year: y, kind: 'battle', text: battleSummary(e.report) });
        break;
      case 'gameOver':
        out.push({ year: y, kind: 'end', text: e.italyLost ? `L’Italia è caduta: nel ${e.italyLost} finisce l’impero d’Occidente.` : e.earlyEnd ? 'Non resta alcuna forza romana: la partita termina.' : 'La partita è terminata.' });
        break;
    }
  }
  return out;
}
