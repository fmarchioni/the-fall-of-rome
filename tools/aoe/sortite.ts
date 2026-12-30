// Intercettazioni in campo aperto (src/core/intercept.ts): la probabilità mostrata è giusta? Per fasce di probabilità, quante
// ne vincono i legati, e quante ne vincerebbero le stesse forze difendendo le mura (tutte statiche).
//   npx vite-node tools/aoe/sortite.ts [battaglie] [primo seme]
import { affidaAiLegati, battagliaDiCampagna, pesoSortita, probabilitaVittoria, schieramento } from '../../src/battaglia/campagna';
import { evenFor } from '../../src/core/diplomacy';
import type { ForcesSnapshot } from '../../src/core/events';
import { mulberry32 } from '../../src/core/random';

const N = Number(process.argv[2] ?? 60), primo = Number(process.argv[3] ?? 1);
for (let i = primo; i < primo + N; i++) {
  let r = i * 7919;
  const caso = () => { const [v, n] = mulberry32(r); r = n; return v; };
  const mob = 3 + Math.floor(caso() * 9), aux = Math.floor(caso() * (mob / 2 + 1)), cav = Math.floor(caso() * (mob / 3 + 1)), unita = mob + aux + cav;
  const popolo = Math.floor(caso() * 13), rapporto = 0.7 + caso() * 1.7;
  const prima: ForcesSnapshot = { mob, stat: 0, cav, aux, tribes: new Array(11).fill(0), armenii: 0, persii: 0 };
  const foe = popolo < 11 ? { kind: 'tribe' as const, tribe: popolo } : { kind: 'empire' as const, empire: popolo === 11 ? 'armenii' as const : 'persii' as const };
  const n = Math.max(1, Math.round((unita * evenFor(foe)) / rapporto));
  if (foe.kind === 'tribe') prima.tribes[foe.tribe] = n; else prima[foe.empire] = n;
  const vero = (unita * evenFor(foe)) / n, { prep } = schieramento(prima, i, 1, false, true);
  const vince = (f: ForcesSnapshot, sortita: boolean) => { const b = battagliaDiCampagna(f, i, 1, false, sortita); affidaAiLegati(b); return b.esito === 'vittoria' ? 1 : 0; };
  console.log(JSON.stringify([probabilitaVittoria(vero * pesoSortita(prep.schiere), 'campo', prep.schiere), vince(prima, true), vince({ ...prima, mob: 0, stat: mob }, false), popolo, +vero.toFixed(2)]));
}
