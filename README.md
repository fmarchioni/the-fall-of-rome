# The Fall of Rome — ricostruzione browser

Ricostruzione del gioco strategico *The Fall of Rome* (Argus Press / Martin Edwardes, Commodore 64, 1984), con regole ricavate dal listato BASIC originale.

**Stato:** Milestone 3 completata, cioè un prototipo giocabile nel browser dall'inizio alla fine: mappa, tre fasi, battaglia classica, registro, salvataggio automatico.

## Requisiti

- Node.js 20 o superiore (sviluppato con Node 24)
- Un browser moderno (sviluppato e verificato su Chrome)

## Avvio rapido

```sh
npm install
npm run dev          # apri http://localhost:5173
```

Su Windows basta un doppio clic su **`avvia-gioco.bat`**: installa le dipendenze se mancano, avvia il server su http://localhost:5180 e apre il gioco nel browser. Per fermare il server chiudi la sua finestra. I salvataggi del browser sono separati per porta: le partite fatte sulla 5173 non compaiono sulla 5180.

## Comandi

```sh
npm run dev          # server di sviluppo Vite
npm run build        # typecheck + build di produzione in dist/
npm run preview      # serve la build di produzione
npm test             # esegue tutti i test
npm run typecheck    # controllo dei tipi TypeScript
npm run simulate     # gioca 300 partite automatiche per strategia e stampa statistiche
npm run sprites      # prepara gli sprite delle battaglie (anche dentro npm run build)
npx vite-node tools/build-map.ts "Screenshot 2026-10-18 100817.png"   # rigenera la mappa
```

## Zip distribuibile (giocare su un'altra macchina)

Esegui **`crea-zip.cmd`** con doppio clic, oppure `.\crea-zip.ps1` da PowerShell. Lo script:

1. controlla che Node.js sia installato (serve solo sulla macchina che crea lo zip);
2. installa le dipendenze se mancano;
3. esegue i test e si ferma se qualcuno fallisce;
4. crea **`fall-of-rome.html`** con dentro codice, stile e mappa, più la cartella `fonts` con il font originale non modificato e la sua licenza (`npm run build:standalone`). La licenza di Style non consente di convertire il font, per esempio in base64;
5. produce `release\fall-of-rome-<versione>-<data>.zip` con il gioco, la cartella `fonts` e `LEGGIMI.txt`.

Sull'altra macchina basta estrarre lo zip e aprire `fall-of-rome.html` con doppio clic, senza installare nulla e senza internet. Verificato con Chrome aprendo il file da disco (`file://`).

## Come si gioca

- **Pagina iniziale**: a sinistra la mappa, a destra le impostazioni: modalità di gioco, "Test battaglie" (apre `battaglia.html`) e "Nuova partita". Sotto ci sono i 5 slot delle partite salvate, con data e anno raggiunto: un clic riprende la partita. Comandante, che è la modalità predefinita, e "Test battaglie" compaiono solo se c'è `aoe-locale/`.
- Entrate e movimento si giocano sulla mappa, per tutte le province insieme. Il pannello a destra elenca gli ordini dati, gli avvisi e il pulsante di conferma.
- **Entrate**: ogni provincia romana mostra le pedine delle truppe e una moneta col denaro ancora libero, già tolto il mantenimento. Un clic sulla provincia apre la scheda con + e −. Nel 395 le legioni sono proposte tutte statiche: − sotto le statiche ne rende mobile una, + torna indietro. Nei turni dopo niente cambia da solo, e le statiche dei turni passati non tornano mobili, come nell'originale. La scheda elenca sempre statiche, mobili (+ ne recluta una), ausiliari e cavalleria: quello che non si può comprare è disabilitato, con il motivo. Il motore riceve le decisioni una provincia alla volta, come prima: le regole non cambiano (`src/ui/incomePlan.ts`). Le scelte non confermate non vengono salvate. Per mandare denaro, trascina la moneta in una provincia romana confinante, oppure clicca la moneta e poi la provincia, e scegli la somma. Un clic sulla moneta in viaggio cambia o annulla l'invio.
- **Movimento**: come a Risiko. Trascina i soldati sulla mappa da qualunque provincia a una confinante (contorno tratteggiato), oppure clicca il soldato e poi la provincia, e scegli quanti spostarne. Un clic sui soldati in marcia cambia o annulla l'ordine; `Esc` lascia la presa. Il pannello elenca gli ordini e "Conferma e fine movimenti" chiude la fase per tutte le province. Il motore riceve gli ordini una provincia alla volta, come prima: le regole non cambiano (`src/ui/movePlan.ts`, `src/ui/mapSoldiers.ts`). Le pedine vengono da `assets/pedine/romani.jpeg` (`npm run pedine`, vedi `docs/prompt-pedine.md`). La mappa dipinta e le sagome delle province vengono da `assets/mappa/` (`npm run mappa`, vedi `docs/prompt-mappa.md`): il gioco colora ogni provincia secondo chi la tiene. In più rispetto all'originale, tutti gli ordini si danno prima di vedere le migrazioni delle tribù. Gli ordini non confermati non vengono salvati.
- **Generali** (modalità Comandante): dopo "Nuova partita" si scelgono con le frecce 2 dei 13 generali, uno per provincia romana. Le battaglie nelle loro province (★ sulla mappa) le guida il giocatore, con il 10% di forza in più (`LED_STRENGTH`): se una provincia cade, sceglie un altro generale tra quelli che tengono ancora la loro; tutte le altre le combattono i legati. Le scelte sono le stesse del campo (guerra, trattative, abbandono) ma nel pannello a destra, al posto del senatore. In guerra la battaglia si gioca subito con lo stesso motore e le perdite si vedono in 15 secondi, con una barra per esercito e una per tipo di unità, che lampeggiano quando l'esercito sta per andare in rotta ("Salta" va alla fine; il risultato non cambia). Le partite salvate prima continuano con tutte le battaglie da guidare. Nomi in `src/data/generals.ts`, ritratti da `assets/generali/` (`npm run generali`).
- **Auto** (in alto, prima di "Province romane"): gioca da solo entrate e movimento di tutte le province rimaste nel turno e si ferma alla prima trattativa o battaglia. Nel primo turno converte in statiche metà delle mobili e spende il resto in ausiliari. Nei turni dopo compra una legione mobile dove l'entrata basta a mantenerla, e lascia il resto come risparmio, che serve per le trattative. Se il denaro non basta al mantenimento converte in statiche invece di sciogliere. Non muove e non trasferisce (`src/ui/autoTurn.ts`). Parte solo premendo il pulsante, e conserva le scelte già fatte sulle province. In modalità comandante tiene prima da parte circa 4 denari per provincia, per le trattative.
- **Marcia dei nemici**: in tutte le modalità, prima di ogni battaglia le pedine dei nemici camminano sulla mappa fino alla provincia romana e la caricano (`src/ui/invasions.ts`). È solo presentazione: il motore li ha già spostati.
- **Combattimento**: ogni battaglia con forze romane occupa tutto lo schermo, come nell'originale (la mappa sparisce). In cima c'è la sagoma della provincia, con lo stemma SPQR se è romana, poi le forze in campo e, se c'è più di un nemico, la scelta del bersaglio. I passaggi della battaglia compaiono uno alla volta: un clic, o "Mostra tutto", li mostra subito.
- **Gioco classico o moderno**: si sceglie all'inizio di ogni nuova partita e resta fisso, salvato con la partita (l'intestazione lo indica). Nel **classico** le battaglie sono testuali. Nel **moderno** i due eserciti si scontrano su un campo animato. Ogni fase (attacco romano, contrattacchi, ondate persiane) comincia con un lancio di pila, frecce e lance, poi c'è la carica e la mischia: una parte dei caduti cade sotto il lancio, il resto nella mischia. Velocità 1×/2×/4× e "Mostra tutto" per saltare. Sotto il campo compaiono gli stessi testi e la stessa tabella "Esito" del classico. Regole e risultati sono identici: entrambe le modalità leggono lo stesso resoconto del motore. La scala è la stessa per i due eserciti e dipende dal più grande: 3 o 2 figure per unità nelle battaglie piccole ("1 unità = 3 figure"), una figura ogni N unità in quelle grandi ("1 figura = N unità"), fino a 48 figure per lato. Lo sfondo cambia con la regione (`src/ui/battle/landscapes.ts`): deserto in Africa, Egitto, Fezzan e Arabia; altopiano arido in Oriente e Persia; macchia mediterranea nel sud; prati nell’Europa nord-occidentale; brughiera con pini in Caledonia e Ibernia; steppa nell’Europa orientale; montagne innevate in Elvezia e Armenia.
- La partita si salva automaticamente nel browser (localStorage), in uno dei 5 slot. "Nuova partita" usa il primo slot libero; se sono tutti pieni cancella, senza chiedere, la partita giocata meno di recente.
- **Il senatore** (in alto a destra) spiega cosa fare in ogni fase e fa proposte con Sì/No (`src/ui/advice.ts`). Entrate: nel primo turno metà delle statiche mobili; poi evitare scioglimenti, reclutare, ausiliari dove ci sono nemici, mandare il denaro fermo. Movimento: fino a 3 rinforzi alle province minacciate. Ogni consiglio accettato si può annullare con un pulsante, o cambiare a mano sulla mappa. In modalità Comandante lascia da parte il denaro per le trattative. Un clic sul fumetto mostra subito tutto il testo. L'immagine si rigenera con `npm run senatori` da `assets/senatori/`.

### Quick mode (per testare le battaglie)

Apri **http://localhost:5173/?quickmode=true**. Il gioco gioca da solo le fasi di entrate e movimento. In ogni provincia converte in statiche metà delle legioni mobili (arrotondando per eccesso), nei limiti del denaro. Poi spende il denaro rimasto in truppe extra (legione, cavalleria, ausiliari), scegliendo la combinazione che lascia meno denaro inutilizzato. Non trasferisce e non muove. Il combattimento resta manuale, quindi si passa subito da una battaglia all'altra. L'intestazione mostra "QUICK MODE". Le regole non cambiano: il quick mode invia al motore normali decisioni (`src/ui/quickMode.ts`). La partita in quick mode ha un salvataggio separato e non tocca quella normale.

### Sprite delle battaglie animate

I personaggi disegnati stanno in `assets/sprites/<unità>/<posa>.png`, con figura intera, rivolta a destra, su sfondo verde pieno (#00FF00). Le pose sono `idle`, `walk1`, `walk2`, `attack` (oppure `shoot`) e `dead`; una posa mancante usa `idle`. I file devono essere PNG: un JPG va prima convertito (gli originali stanno in `assets/sprites/_originali/`, che lo script ignora come ogni cartella che inizia con `_`). `npm run sprites` (eseguito anche da `npm run build`) toglie il verde, elimina i puntini rimasti sullo sfondo, ritaglia, trova la linea dei piedi e scrive `public/sprites/` e `src/ui/battle/spriteManifest.ts`. Le unità senza sprite usano le figure disegnate nel codice. Un file facoltativo `sprite.json` nella cartella dell'unità indica `"facing": "left"` (disegni rivolti a sinistra, che lo script specchia) e `"tint": true`: in quel caso le zone grigie compatte (tunica, scudo, veste) diventano una maschera che il gioco ricolora per ogni tribù o impero; `"tintMaxLight"` (predefinito 0.7) esclude i grigi più chiari, per esempio un elmo d'argento. Con `"scale"` si regola la grandezza di un'unità rispetto alle altre. Ci sono `legionary` (legioni mobili e statiche), `auxiliary` (ausiliari), `barbarian` (tutte le tribù, `fight1` per la mischia e `fight2` per il lancio), `roman-chivalry` (cavalleria, `attack1` carica con la lancia e `attack2` tira con l'arco) e `persian-chivalry` (Persiani in viola, Armeni in arancio, stesse pose); l'abbinamento è in `src/ui/battle/sprites.ts`.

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
  ui/          interfaccia browser (DOM + SVG, nessun framework)
    main.ts          controller: stato corrente, finestre, registro
    mapView.ts       mappa SVG generata dalla griglia di pixel
    decisionPanel.ts pannelli entrate / movimento / combattimento
    incomePlan.ts entrate decise sulla mappa per tutte le province
    battle/          schermata di battaglia (legge solo il BattleReport del motore)
      battleScreen.ts  schermata intera, scelta del bersaglio, modalità
      classicBattle.ts battaglia classica (testi)
      modernPlan.ts    copione della battaglia animata, senza DOM (testato)
      modernBattle.ts  battaglia animata su canvas
    eventLog.ts      testi del registro eventi
    text.ts          testi italiani
  persistence/ salvataggio locale
tests/         test Vitest, uno per ogni caso di docs/test-cases.md
tools/         simulazione Monte-Carlo, generatore della mappa (build-map.ts, png.ts)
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

Nome, testi e meccaniche appartengono ai rispettivi titolari dei diritti. **La griglia della mappa (`src/data/mapGrid.ts`) è ricavata dallo screenshot della bitmap originale** (forme delle province ricostruite pixel per pixel). Va bene per uso personale; prima di qualsiasi pubblicazione serve verificare i diritti, oppure sostituirla con una mappa disegnata da zero. Lo stesso vale per il listato e gli screenshot nella root, che non vanno ridistribuiti. `battle.png` è uno screenshot di *Stick War Legacy* usato solo come riferimento di stile: le figure del gioco sono disegnate da zero nel codice e non ne copiano la grafica.

### Font

L'interfaccia usa **C64 Pro Mono** di Style (https://style64.org/c64-truetype), incluso senza modifiche in `public/fonts/` insieme alla sua licenza (`C64_TrueType-license.txt`). La licenza permette di incorporarlo nelle pagine web con `@font-face` e di includerlo in software distribuito **gratuitamente**. Non permette di venderlo né di offrirlo come download diretto. Un uso commerciale richiede una licenza da Style. Il font non ha lettere accentate: à, ù, → e simili usano un font monospazio di sistema ingrandito.

## Musica

I brani stanno in `musica/` e gli elenchi in `musica/musica.js`: `campagna`, `guerra` (marce e battaglie dei legati)
e `battaglia` (quelle guidate dal giocatore; in `attesa` i secondi che suonano mentre si decide, poi silenzio: il combattimento parte da lì), più volumi e
secondi di dissolvenza. Per aggiungere un brano copia l'mp3 nella cartella e scrivi il nome nell'elenco. Vale per il server di sviluppo e per `dist-personale/` (lì modifica `dist-personale/musica/`, oppure rilancia
`npm run build:personale`). Lo standalone da distribuire e lo zip restano senza musica: i diritti non sono verificati.

Esperimento, solo in `battaglia.html`: la voce `prova` di `musica.js` dà un brano che si ripete mentre si compone l'esercito e uno in
battaglia, coi secondi di dissolvenza (`esce`, `entra`). Prima di cominciare i nemici battono le armi sugli scudi (`avvio`); Spazio salta. Due secondi dopo il primo ordine d'attacco, o dopo aver mandato un reparto incontro ai nemici (`ritardoPicco`), o all'urto se arrivano prima i nemici, entra `picco`, che sale poco per volta (`crescePicco`) mentre i rumori calano un po' (`suoniPicco`) fino alla fine dello scontro; dopo, quando la cavalleria urta il nemico la musica
sale ancora per qualche secondo (`spinta`, `spintaDura`). Il gioco vero non la usa.

## Introduzione e finale

- `intro.html` (`src/intro/`): il Commodore 64, il video e le due pagine di racconto. `?ritmo=3` la accelera.
- `theend.html` (`src/theend/`): il finale, un minuto e quaranta montato sulla musica. `?da=60` parte dal secondo 60, `?ritmo=2` va al doppio.
  I testi sono in `racconto.ts`, i tempi nelle prime righe di `main.ts`, video e musica in `finale/`.
  Per ora mostra una partita media di taratura, `esempio.json`, che si rifà con
  `STATO=src/theend/esempio.json npx vite-node tools/aoe/partite.ts 1 corrompi 8`.

## Suoni delle battaglie

I suoni della modalità Comandante stanno in `sounds/`: `marcia.mp3` (fanti in movimento), `cavalli.mp3` (cavalleria in
movimento), `sword.mp3`, `sword2.mp3` e `thud.mp3` (colpi di spada, alternati), `arrow.mp3` (frecce scoccate), `horn.mp3` (i nemici vanno all'attacco), `scream.mp3` (chi cade: ogni volta tono, durata e volume diversi) e `shout.mp3` (urla: volume medio prima del contatto, massimo nel pieno della
mischia). `urlo_barbari.mp3` e `urlo_barbari2.mp3` (e le versioni allungate `*_lungo`, `*_lunghissimo`) sono i barbari che si lanciano: quattro voci insieme, diverse per tono, durata e volume, finché non vengono fermati. Per cambiarne uno basta sostituire il file con lo stesso nome; i volumi sono in cima a `src/battaglia/suoni.ts`.
Le voci del generale (`tenete_la_linea`, `allargate_la_linea`, `testuggine`, `cavalleria_all_attacco`, `lancieri_all_attacco`, `aprite_le_porte_annientateli`,
`soldati_avanzate`, `breccia_entrate`, `rientrate_in_citta`)
partono quando lampeggia l'ordine corrispondente; `stanno_cedendo` quando il morale dei nemici crolla, `roma_ha_vinto` quando compare il riquadro della vittoria. Quale voce per
quale ordine lo decide `voceDi` in `suoni.ts`.
Come la musica, restano fuori dallo standalone e dallo zip: i diritti non sono verificati.

## Limiti noti

- Su schermi stretti (telefono) la mappa resta leggibile ma piccola: la priorità è il browser desktop.
- Confini approssimati, perché nello screenshot sono troppo deboli: Thracia/Macedonia e Frisia/Helvetia. Sulla mappa Aegyptus e Arabia si toccano ma non sono adiacenti nel gioco (le destinazioni legali sono sempre evidenziate).
- La battaglia animata è un primo prototipo (Milestone 5 in corso): figure disegnate nel codice, nessuna scelta tattica.

## Modalità Comandante e pagina di prova

Terza modalità di gioco, accanto a classica e moderna: le battaglie della campagna le combatti tu, in tempo reale, e
l'esito dipende dagli ordini, non dalle regole originali (che restano intatte nelle altre due). Compare nella scelta
iniziale solo se c'è `aoe-locale/`. Con le legioni statiche si difende una città murata da arieti e onagri,
nelle terre dei barbari si assale un fortino di legno con le catapulte, altrimenti si combatte in campo aperto. Prima di ogni battaglia, dal pannello a destra, si può trattare coi popoli
presenti (`docs/trattative-barbari.md`, sezione 5). `battaglia.html` è la pagina per provare una battaglia sola. Usa gli sprite di Age of Empires DE installato in locale
(uso personale, da non distribuire). Dettagli in `docs/battaglie-aoe.md`, sezione 9.

Ordini: **1-4** (o un clic sui propri) sceglie il reparto, un **clic** su un nemico lo attacca, sul terreno ci va, su porta e mura ci tirano le
catapulte; **Q W E** le formazioni, **T** la testuggine, **Esc** deseleziona, **Spazio** pausa.

Visuale: **rotellina** per avvicinarsi al punto sotto il mouse o allontanarsi, **trascinare** per spostarsi, la rotellina
indietro per tornare alla veduta d'insieme. Funziona anche in pausa e durante le trattative.

```
npm run aoe:atlanti       # una volta: estrae gli sprite in aoe-locale/
npm run build:personale   # crea dist-personale/fall-of-rome.html (gioco) e battaglia.html, da aprire con un doppio clic
npm run soldati           # ridisegna i soldati originali (Romani e barbari) in soldati-originali/, qualche minuto
npx vite-node tools/crollo-porta.ts <fotogrammi>   # la porta di città che crolla, dal video in assets/porta/ (fotogrammi PNG a 24 al secondo)
npm run fortezza          # ridisegna mura, torri e macchine d'assedio romane in fortezza-romana/, meno di un minuto
npm run dev               # oppure: /battaglia.html dal server di sviluppo
```
