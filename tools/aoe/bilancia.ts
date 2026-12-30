// Bot contro bot, per tarare la demo: npx vite-node tools/aoe/bilancia.ts [partite] [nemici] [parte/parti] [fortino|conquista|campo]
// Con nemici = cerca trova da solo quanti attaccanti proporre (circa 3 vittorie su 4 seguendo i consigli).
import { FAZIONI, fazione } from '../../src/battaglia/dati';
import { type Scenario, nuovaBattaglia, passo, type Battaglia } from '../../src/battaglia/sim';
const N = Number(process.argv[2] ?? 6), quanti = Number(process.argv[3]) || 0, cerca = process.argv[3] === 'cerca';
const scenario = (process.argv[5] ?? 'fortino') as Scenario;
const [parte, parti] = (process.argv[4] ?? '0/1').split('/').map(Number);
const romani = { mob: scenario === 'conquista' ? 24 : 14, stat: scenario === 'conquista' ? 0 : 10, aux: 12, cav: 6 };
function gioca(f: string, seme: number, fissa?: 'inerte', n = quanti): Battaglia {
  const b = nuovaBattaglia({ scenario, fazione: f, nemici: n || fazione(f)[scenario === 'fortino' ? 'proposti' : 'propostiCampo'], romani, seme }, { romani: !fissa, nemici: true });
  while (!b.esito && b.t < 400) { passo(b); b.eventi.length = 0; }
  return b;
}
for (const f of FAZIONI.filter((_, i) => i % parti === parte)) {
  if (cerca) {
    let a = 40, z = 120;
    while (z - a > 4) {
      const n = (a + z) >> 1;
      const vinte = Array.from({ length: N }, (_, k) => gioca(f.id, k * 977 + 5, undefined, n)).filter((b) => b.esito === 'vittoria').length;
      if (vinte / N >= 0.75) a = n; else z = n;
    }
    console.log(`${f.id} ${a}`);
    continue;
  }
  const riga = [undefined, 'inerte' as const].map((m) => {
    const p = Array.from({ length: N }, (_, k) => gioca(f.id, k * 977 + 50021, m));
    const media = (g: (b: Battaglia) => number) => (p.reduce((s, b) => s + g(b), 0) / N).toFixed(0);
    return `${m ?? 'legati'}: vinte ${p.filter((b) => b.esito === 'vittoria').length}/${N} stallo ${p.filter((b) => !b.esito).length} t ${media((b) => b.t)}s romani ${media((b) => b.comandi.romani.vivi)} nemici ${media((b) => b.comandi.nemici.vivi)} porta ${media((b) => Math.max(0, b.porta.hp))}`;
  });
  console.log(f.nome.padEnd(11), riga.join(' | '));
}
