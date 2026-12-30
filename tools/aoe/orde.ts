// Scrive orde-barbariche.md: tutte le orde che nel gioco entrano nelle province romane, dalle partite di partite.ts:
//   npx vite-node tools/aoe/orde.ts <file con le righe di partite.ts>
import { readFileSync, writeFileSync } from 'node:fs';
import { INITIAL_ARMIES, INITIAL_TRIBES, TRIBES } from '../../src/data/foes';
import { HISTORY, type People } from '../../src/data/history';
import { PROVINCES } from '../../src/data/provinces';

type Orda = [anno: number, provincia: string, popolo: string, quante: number];
const partite = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => (JSON.parse(l) as { orde: Orda[] }).orde), n = partite.length;
const nome = (s: string) => s[0] + s.slice(1).toLowerCase(), it = (x: number, d = 0) => x.toFixed(d).replace('.', ',');
const somma = (l: Orda[]) => l.reduce((a, o) => a + o[3], 0);
/** Somma per partita delle orde uguali per chiave: chiave -> una quantità per partita in cui compare. */
function raggruppa(chiave: (o: Orda) => string): Map<string, number[]> {
  const m = new Map<string, number[]>();
  for (const orde of partite) {
    const una = new Map<string, number>();
    for (const o of orde) una.set(chiave(o), (una.get(chiave(o)) ?? 0) + o[3]);
    for (const [k, v] of una) m.set(k, [...(m.get(k) ?? []), v]);
  }
  return m;
}
const media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const popoli = [...TRIBES, 'ARMENII', 'PERSII'] as string[], anni = Array.from({ length: 12 }, (_, i) => 395 + 5 * i);
const eserciti = (p: string) => p === 'ARMENII' || p === 'PERSII';
const inizio = (p: string) => { const t = INITIAL_TRIBES.find((x) => TRIBES[x.tribe] === p), a = INITIAL_ARMIES.find((x) => x.empire.toUpperCase() === p); return { dove: nome(PROVINCES[(t ?? a)!.province].name), quanti: HISTORY.start[p as People] }; };

const righePopoli = popoli.map((p) => {
  const l = partite.flat().filter((o) => o[2] === p), { dove, quanti } = inizio(p);
  const mete = [...new Set(l.map((o) => o[1]))].map((m) => [m, somma(l.filter((o) => o[1] === m))] as const).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([m, q]) => `${nome(m)} ${Math.round((100 * q) / somma(l))}%`).filter((x) => !x.endsWith(' 0%'));
  return `| ${nome(p)} | ${dove} | ${quanti}${eserciti(p) ? ' eserciti' : ''} | ${it(l.length / n, 1)} | ${l.length ? it(somma(l) / l.length, eserciti(p) ? 1 : 0) : '–'} | ${l.length ? Math.max(...l.map((o) => o[3])) : '–'} | ${it(somma(l) / n)} | ${mete.join(', ') || '–'} |`;
});
const voci = raggruppa((o) => `${o[0]}|${o[1]}|${o[2]}`);
const elenco = anni.map((a) => {
  const l = [...voci].map(([k, v]) => ({ k: k.split('|'), v })).filter((x) => Number(x.k[0]) === a).sort((x, y) => y.v.length * media(y.v) - x.v.length * media(x.v));
  return `### ${a} d.C.\n\n| Popolo | Provincia assalita | Tribù in media | Partite in cui accade |\n|---|---|---:|---:|\n${l.map((x) => `| ${nome(x.k[2])} | ${nome(x.k[1])} | ${it(media(x.v), eserciti(x.k[2]) ? 1 : 0)}${eserciti(x.k[2]) ? ' eserciti' : ''} | ${Math.round((100 * x.v.length) / n)}% |`).join('\n')}`;
});
const totale = anni.map((a) => `| ${a} | ${it(partite.flat().filter((o) => o[0] === a && !eserciti(o[2])).length / n, 1)} | ${it(somma(partite.flat().filter((o) => o[0] === a && !eserciti(o[2]))) / n)} |`);

writeFileSync('orde-barbariche.md', `# Orde barbariche contro le province romane, 395-450 d.C.

Elenco di tutte le orde che assaltano l'impero nel gioco *The Fall of Rome*, tarato sulle fonti storiche.

## Come leggere i numeri

- I dati sono la **media di ${n} partite** giocate dal computer. Quantità e razzie minori sono in parte casuali, quindi ogni partita è diversa: la colonna "Partite in cui accade" dice quanto spesso si vede quell'assalto.
- Il gioco va dal 395 al 450 in **12 turni di 5 anni**. "410" vuol dire dal 410 al 414.
- L'unità di misura è la **tribù**, ereditata dal gioco del 1984: qui vale 100 guerrieri. Armeni e Persiani si contano in **eserciti**.
- Sono contate solo le orde che **entrano in una provincia ancora romana**, non gli spostamenti fra terre già perdute.
- I nomi delle province sono quelli del gioco: *Dacia* è la diocesi a sud del Danubio, *Orientis* la Siria con la Palestina, *Illyria* l'Illirico occidentale.
- Ogni popolo cresce in media del 5% a turno.

## I popoli

| Popolo | Parte da | Forza nel 395 | Orde a partita | Tribù per orda (media) | Orda più grande | Tribù totali a partita | Dove va |
|---|---|---:|---:|---:|---:|---:|---|
${righePopoli.join('\n')}

Le tribù totali possono superare la forza iniziale, perché i popoli crescono e chi non viene distrutto può assalire più volte.

## Pressione totale per turno

| Anno | Orde | Tribù |
|---|---:|---:|
${totale.join('\n')}

## Elenco completo, anno per anno

Più orde dello stesso popolo nella stessa provincia e nello stesso turno sono sommate.

${elenco.join('\n\n')}

## Campagne storiche

Gli assalti seguono il calendario di src/data/history.ts, ricavato da risposta-gemini-orde.md. Una tribù vale 100 guerrieri. Delle grandi orde
entra in battaglia solo una quota, diversa per provincia: i numeri qui sopra sono quelli in battaglia.
`);
