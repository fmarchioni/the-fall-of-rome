# The Fall of Rome — ricostruzione browser

Ricostruzione del gioco strategico *The Fall of Rome* (Argus Press / Martin Edwardes, Commodore 64, 1984), con regole ricavate dal listato BASIC originale.

**Stato:** Milestone 2 completata, cioè il motore di gioco con i suoi test. L'interfaccia browser arriverà con la Milestone 3.

## Requisiti

- Node.js 20 o superiore (sviluppato con Node 24)

## Comandi

```sh
npm install          # installa le dipendenze di sviluppo (TypeScript, Vitest)
npm test             # esegue tutti i test
npm run typecheck    # controllo dei tipi TypeScript
npm run simulate     # gioca 300 partite automatiche per strategia e stampa statistiche
```

## Struttura

```text
src/
  data/        dati del gioco originale: province, adiacenze, nemici
  core/        motore, indipendente dal DOM
    state.ts     stato serializzabile in JSON
    engine.ts    flusso del turno (provincia per provincia, ordine originale)
    economy.ts   fase entrate e spese, economia degli eserciti nemici, crescita tribù
    movement.ts  movimento, migrazioni di tribù ed eserciti
    combat.ts    combattimento (unica fonte autorevole dei risultati di battaglia)
    victory.ts   valutazione finale
    random.ts    generatore casuale con seed, salvato nello stato
    events.ts    eventi per il registro e per la presentazione delle battaglie
tests/         test Vitest, uno per ogni caso di docs/test-cases.md
tools/         simulazione Monte-Carlo
docs/
  original-game-analysis.md  analisi del listato: regole, bug, decisioni
  rules-reference.md         regole per il giocatore
  test-cases.md              casi calcolati a mano dal listato
```

## Uso del motore

```ts
import { newGame, pendingDecision, submitIncome, submitMovement, submitCombatTarget } from './src/core/engine';

let { state, events } = newGame(1234);   // seed ripetibile
pendingDecision(state);                  // { kind: 'income', province: 0 }  → Italia
const r = submitIncome(state, { convert: 2, recruitLegion: false, cavalry: 0, auxilia: 0, transfers: [] });
if (r.ok) state = r.state;               // le funzioni sono pure: lo stato precedente resta invariato
else console.log(r.error);               // es. "THERE IS NOT ENOUGH MONEY FOR THAT."
```

## Copyright

Nome, testi e meccaniche appartengono ai rispettivi titolari dei diritti. Questo progetto non include asset originali: la mappa sarà ridisegnata. Prima di una pubblicazione occorre verificare licenze e autorizzazioni.
