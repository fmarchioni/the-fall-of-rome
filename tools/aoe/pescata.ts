// Battaglie pescate fra quelle già giocate (campione.ts) invece che combattute: una campagna in pochi millisecondi.
import { readFileSync } from 'node:fs';
import type { BattleResult, ForcesSnapshot } from '../../src/core/events';
import { SCAMPATI } from '../../src/battaglia/campagna';
import { mulberry32 } from '../../src/core/random';

// CAMPIONE=file: le battaglie si pescano fra quelle già giocate (campione.ts) con forze simili.
export const campione = process.env.CAMPIONE ? readFileSync(process.env.CAMPIONE, 'utf8').trim().split('\n').filter((l) => l.endsWith(']')).map((l) => JSON.parse(l) as number[]) : null;
let dado = 1;
const caso = () => { const [v, n] = mulberry32(dado); dado = n; return v; };
export function pescata(prima: ForcesSnapshot, rapp: number, assalto = false): { dopo: ForcesSnapshot; esito: BattleResult } {
  const vicine = campione!.filter((c) => c[0] === (prima.stat ? 1 : assalto ? 2 : 0)).sort((a, b) => Math.abs(Math.log(a[1] / rapp)) - Math.abs(Math.log(b[1] / rapp))).slice(0, 9);
  const [, , , vinta, pr, pn] = vicine[Math.floor(caso() * vicine.length)], qr = vinta ? pr : 1 - (1 - pr) * SCAMPATI;
  // Chi perde paga anche l'inseguimento, come in esitoCampagna.
  const resta = (n: number, q: number) => Math.round(n * (1 - q)), nemici = (n: number) => (vinta ? 0 : resta(n, pn));
  return { esito: vinta ? 'won' : 'lost', dopo: { mob: resta(prima.mob, qr), stat: resta(prima.stat, qr), cav: resta(prima.cav, qr), aux: resta(prima.aux, qr), tribes: prima.tribes.map(nemici), armenii: nemici(prima.armenii), persii: nemici(prima.persii) } };
}
