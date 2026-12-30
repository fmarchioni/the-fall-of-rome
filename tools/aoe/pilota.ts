// Un giocatore che segue i consigli sullo schermo, a confronto coi legati e con chi non fa niente:
//   npx vite-node tools/aoe/pilota.ts [partite] [scenario] [nemici, in quota dei proposti]
// Obbedisce dopo un secondo e mezzo; "attaccate" vuol dire cliccare il nemico più vicino.
import { FAZIONI } from '../../src/battaglia/dati';
import { attacca, batti, breccia, consiglio, faiTestuggine, manda, nuovaBattaglia, passo, repartoDiTipo, schieraArcieri, schieraFanti, type Battaglia, type Reparto, type Scenario } from '../../src/battaglia/sim';
const N = Number(process.argv[2] ?? 2), scenario = (process.argv[3] ?? 'campo') as Scenario, quota = Number(process.argv[4] ?? 1);
const romani = scenario === 'conquista' ? { mob: 24, stat: 0, aux: 12, cav: 6 } : { mob: 14, stat: 10, aux: 12, cav: 6 };
function clicca(b: Battaglia, r: Reparto, dove?: (o: Battaglia['omini'][number]) => boolean): void {
  const miei = b.omini.filter((o) => o.lato === 'romani' && o.azione !== 'morto' && repartoDiTipo(o.tipo) === r), x = miei.reduce((s, o) => s + o.x, 0) / miei.length, y = miei.reduce((s, o) => s + o.y, 0) / miei.length;
  const v = b.omini.filter((o) => o.lato === 'nemici' && o.azione !== 'morto' && (!dove || dove(o))).sort((a, z) => Math.hypot(a.x - x, a.y - y) - Math.hypot(z.x - x, z.y - y))[0];
  if (v) attacca(b, 'romani', r, v.id); else if (dove) clicca(b, r);
}
function gioca(f: string, n: number, seme: number, chi: 'consigli' | 'legati' | 'fermo'): boolean {
  const b = nuovaBattaglia({ scenario, fazione: f, nemici: n, romani, seme, limite: 240 }, { romani: chi === 'legati', nemici: true });
  let detto = '', da = 0;
  while (!b.esito) {
    passo(b);
    b.eventi.length = 0;
    if (chi !== 'consigli') continue;
    const c = consiglio(b);
    if (c?.testo !== detto) { detto = c?.testo ?? ''; da = b.t; }
    if (!c || b.t - da < (c.fai === 'testuggine' ? 0.7 : 1.5)) continue;
    da = b.t;
    if (c.fai === 'testuggine') faiTestuggine(b, 'romani');
    else if (c.fai === 'linea' || c.fai === 'quadrato') schieraFanti(b, 'romani', c.fai);
    else if (c.fai === 'lati' || c.fai === 'dietro' || c.fai === 'mura') schieraArcieri(b, 'romani', c.fai);
    else if (c.fai === 'macchine') batti(b, 'romani', 'macchine', { che: 'porta', k: 0 });
    else if (c.testo.includes('rientrate')) manda(b, 'romani', 'fanti', 350, 580);
    else if (c.testo.includes('fuori tiro')) manda(b, 'romani', 'fanti', 1230, 520);
    else if (c.testo.includes('porta') && !breccia(b)) batti(b, 'romani', 'fanti', { che: 'porta', k: 0 });
    else clicca(b, c.fai as Reparto, c.testo.includes('arcieri') ? (o) => repartoDiTipo(o.tipo) === 'tiratori' : c.testo.includes('fianco') ? (o) => repartoDiTipo(o.tipo) === 'fanti' : c.testo.includes('avalleria') && c.fai === 'cavalieri' && c.testo.includes('Fermate') ? (o) => repartoDiTipo(o.tipo) === 'cavalieri' : undefined);
  }
  return b.esito === 'vittoria';
}
const somma = { consigli: 0, legati: 0, fermo: 0 };
for (const f of FAZIONI) for (let k = 0; k < N; k++) for (const chi of ['consigli', 'legati', 'fermo'] as const) if (gioca(f.id, Math.min(scenario === 'conquista' ? 70 : 120, Math.round((scenario === 'fortino' ? f.proposti : f.propostiCampo) * quota)), k * 977 + 31, chi)) somma[chi]++;
const T = FAZIONI.length * N;
console.log(`${scenario} ×${quota}: ${Object.entries(somma).map(([k, v]) => `${k} ${Math.round((100 * v) / T)}%`).join(', ')} (${T} battaglie ciascuno)`);
