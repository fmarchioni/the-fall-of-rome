// Gioca battaglie di ogni misura coi legati e ne stampa l'esito, una riga ciascuna:
//   npx vite-node tools/aoe/campione.ts [battaglie] [seme] [rapporto minimo] [massimo] [fortino|conquista|campo]
// Raccolte in un file, fanno da tabella a campagna.ts (CAMPIONE=file): centinaia di partite in pochi secondi.
import { affidaAiLegati, battagliaDiCampagna, esitoCampagna } from '../../src/battaglia/campagna';
import { evenFor } from '../../src/core/diplomacy';
import { mulberry32 } from '../../src/core/random';
import { TRIBE_COUNT, type FoeId } from '../../src/data/foes';
const DA = Number(process.argv[4] ?? 0.12), A = Number(process.argv[5] ?? 5); // rapporti di forze
let s = Number(process.argv[3] ?? 1) * 7919;
const caso = () => { const [v, n] = mulberry32(s); s = n; return v; };
for (let k = 0; k < Number(process.argv[2] ?? 100); k++) {
  const conquista = process.argv[6] === 'conquista', fortino = process.argv[6] === 'fortino', rapporto = Math.exp(Math.log(DA) + caso() * Math.log(A / DA)), forte = fortino || (!conquista && process.argv[6] !== 'campo' && caso() < 0.5);
  const mob = Math.floor(caso() * 8) + (forte ? 0 : 1), prima = { mob, stat: forte ? 1 + Math.floor(caso() * 6) : 0, cav: Math.floor(caso() * (mob / 3 + 1)), aux: Math.floor(caso() * (mob / 2 + 1)), tribes: new Array(TRIBE_COUNT).fill(0), armenii: 0, persii: 0 };
  const unita = prima.mob + prima.stat + prima.cav + prima.aux, quale = Math.floor(caso() * (TRIBE_COUNT + 2));
  const foe: FoeId = quale < TRIBE_COUNT ? { kind: 'tribe', tribe: quale } : { kind: 'empire', empire: quale === TRIBE_COUNT ? 'armenii' : 'persii' };
  const n = Math.max(1, Math.round((unita / rapporto) * evenFor(foe)));
  if (foe.kind === 'tribe') prima.tribes[foe.tribe] = n; else prima[foe.empire] = n;
  const b = battagliaDiCampagna(prima, s, 1, conquista);
  affidaAiLegati(b);
  const e = esitoCampagna(b, prima), quota = (l: 'romani' | 'nemici') => +(1 - b.comandi[l].vivi / b.comandi[l].iniziali).toFixed(3);
  console.log(JSON.stringify([conquista ? 2 : forte ? 1 : 0, +(unita / (n / evenFor(foe))).toFixed(3), quale, e.esito === 'won' ? 1 : 0, quota('romani'), quota('nemici'), Math.round(b.t)]));
}
