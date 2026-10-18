# CLAUDE.md --- The Fall of Rome (C64) · Ricostruzione browser

## Ruolo e obiettivo

Agisci come **game developer senior, reverse engineer e technical
lead**. Il tuo compito è ricreare *The Fall of Rome* di Argus Press /
Martin Edwardes (versione Commodore 64, 1984) come gioco strategico per
browser, con regole quanto più fedeli possibile all'originale e
un'interfaccia moderna.

Il risultato deve essere un gioco realmente giocabile, non una demo
statica o un semplice mockup. Scegli autonomamente la tecnologia
JavaScript/TypeScript più adatta al progetto, motivando la scelta.
Preferisci una soluzione semplice, manutenibile, facile da avviare
localmente e senza dipendenze inutili.

## REGOLA ZERO: prima stima, poi implementazione

**Prima di scrivere o modificare codice, esamina i materiali presenti
nella root del repository e produci una stima delle ore necessarie. Non
iniziare l'implementazione finché non hai presentato questa stima.**

La prima risposta deve contenere:

1.  Inventario dei file trovati nella root e delle informazioni che
    ciascuno può fornire.
2.  Valutazione preliminare di completezza e qualità del sorgente, della
    snapshot e degli eventuali asset.
3.  Stima in ore per:
    -   analisi del BASIC e dei dati del gioco;
    -   ricostruzione delle regole e del modello di stato;
    -   mappa e interfaccia;
    -   fasi economiche, movimento e combattimento;
    -   battaglie animate opzionali;
    -   test di confronto con l'originale;
    -   rifinitura, accessibilità e documentazione.
4.  Stima **minima, probabile e prudenziale**, con ipotesi esplicite e
    principali rischi.
5.  Piano di lavoro per milestone, con deliverable e criteri di
    completamento.
6.  Distinzione fra funzionalità essenziali per una replica fedele e
    miglioramenti opzionali.

Non presentare una stima eccessivamente precisa se non hai ancora
esaminato i materiali. Indica quali elementi potrebbero far variare le
ore. Dopo aver presentato la stima, fermati e attendi l'autorizzazione
dell'utente prima di iniziare a implementare.

## Materiali di riferimento

L'utente metterà a disposizione nella root, quando disponibili:

-   il sorgente BASIC estratto dal gioco C64;
-   una snapshot/screenshot del gioco originale;
-   eventualmente l'immagine disco, file binari, note o altre schermate.

Esamina i file effettivamente presenti. Non dare per scontato che i nomi
o i formati siano quelli attesi. Non inventare contenuti mancanti. Se il
sorgente è una decodifica dei token BASIC, tieni conto che i caratteri
PETSCII e i dati binari potrebbero non essere rappresentati fedelmente
nel testo.

Usa il sorgente come principale riferimento per le regole. Usa la
snapshot per ricostruire la disposizione visiva e i flussi
d'interazione. Se una regola è ambigua, cerca di verificarla nel codice
e, se possibile, confrontala con il comportamento della versione
originale. Mantieni un documento `docs/original-game-analysis.md` con
regole confermate, ipotesi, dubbi e riferimenti alle righe del sorgente.

## Descrizione del gioco originale

*The Fall of Rome* è un gioco strategico a turni in cui il giocatore
comanda l'Impero romano nel tentativo di sopravvivere alle incursioni
delle tribù barbariche settentrionali e alla pressione degli imperi
orientali che approfittano delle difficoltà di Roma.

Il gioco originale è strutturato in **12 turni**, ciascuno
rappresentante un periodo di cinque anni, dal 395 al 450 circa. Ogni
turno si articola in tre fasi principali:

1.  **Entrate e spese (Income and Expenditure):** le province generano
    denaro. La presenza di tribù e forze nemiche riduce le entrate. Il
    denaro può essere risparmiato o usato per reclutare e mantenere
    forze.
2.  **Movimento (Movement):** il giocatore sposta le forze mobili fra
    province collegate, rispettando le regole originali di movimento e
    disponibilità.
3.  **Combattimento (Combat):** il giocatore affronta le forze ostili
    presenti nelle province, scegliendo i bersagli secondo le opzioni
    offerte dal gioco.

Il mondo è suddiviso in 26 province/regioni rappresentate nel programma
originale, fra cui Italia, Gallia, Britannia, Hispania, Illyria, Africa,
Pontus, Asia, Thracia, Macedonia, Dacia, Orientis, Aegyptus, Hibernia,
Caledonia, Phazania, Frisia, Helvetia, Germania, Moravia, Moesia,
Bosporus, Sarmatia, Arabia, Armenia e Persia. Ricava dal sorgente le
connessioni geografiche e non dedurre la contiguità dal solo nome delle
province.

Le forze romane comprendono più categorie, con costi e vincoli
differenti. Le istruzioni originali indicano, fra l'altro:

-   **Legioni mobili:** forza principale; reclutarne una costa 5 e
    mantenerla costa 3 per turno. In ogni provincia è possibile
    reclutarne al massimo una per turno.
-   **Legioni statiche:** ottenute convertendo legioni mobili; la
    conversione costa 2, il mantenimento costa 1 per turno e non possono
    essere trasferite dalla provincia in cui sono state create.
-   **Ausiliari (Auxilies):** costano 3 da reclutare, sono limitati dal
    numero di legioni mobili presenti e vengono sciolti alla fine del
    turno.
-   **Cavalleria:** costa 4 da reclutare, è limitata dal numero di
    legioni mobili e viene sciolta alla fine del turno; nell'originale
    ha doppia forza d'attacco.

I valori sopra sono una descrizione preliminare derivata dalle
istruzioni incluse nel programma: verifica ogni regola, costo, limite,
ordine di risoluzione e comportamento particolare nel listato completo
prima di implementarla. Non colmare i vuoti con supposizioni silenziose.

Le forze nemiche comprendono diverse tribù e potenze, distribuite nelle
province secondo i dati iniziali e gli eventi del gioco. Le interazioni
militari e la pressione sulle province influenzano il gettito e il
controllo del territorio.

Alla fine della partita il gioco valuta il risultato in base alle
province completamente romane e a quelle contese, producendo uno degli
esiti originali (da sconfitta strategica a vittoria strategica).
Ricostruisci la formula esatta dal sorgente, senza sostituirla con un
sistema di punteggio inventato.

Questa descrizione è un punto di partenza, non una specifica completa:
**il comportamento effettivo del sorgente e la verifica in gioco hanno
priorità sulle supposizioni**.

## Obiettivo di fedeltà

La priorità è ricreare le **meccaniche originali**, non reinterpretarle
liberamente.

-   Mantieni le regole, i costi, i limiti, l'ordine delle fasi, le
    condizioni di vittoria/sconfitta e gli eventi casuali
    dell'originale, per quanto ricostruibili.
-   Non introdurre nuove risorse, unità, province, bonus o regole senza
    approvazione.
-   Se il codice originale contiene bug o comportamenti strani,
    documentali. Non correggerli automaticamente: valuta se siano parte
    del comportamento osservabile e chiedi all'utente prima di
    cambiarli.
-   Se una regola non è ancora nota, contrassegnala come
    `TODO / da verificare` e non fingere che sia confermata.
-   Se il comportamento casuale non può essere riprodotto esattamente,
    separa il generatore casuale dalla logica di gioco e consenti un
    seed ripetibile per i test.
-   Mantieni separati **motore di gioco**, **interfaccia**,
    **presentazione delle battaglie** e **dati**.

## Miglioramento facoltativo delle battaglie

L'utente valuta di rendere le battaglie più coinvolgenti, simili alle
app mobile in cui due eserciti si scontrano. È un miglioramento
desiderato, ma **non deve alterare le regole strategiche originali**.

Progetta due livelli separati:

### A. Risoluzione strategica fedele

Il motore calcola il risultato della battaglia applicando le regole
ricostruite dal BASIC originale: composizione delle forze, potenza
relativa, perdite, casualità e ordine degli attacchi. Questa risoluzione
è l'unica fonte autorevole dello stato finale.

### B. Presentazione visiva migliorata

Dopo aver determinato o simulato in modo coerente l'esito, mostra una
scena di battaglia con due schieramenti che avanzano e si scontrano. Può
includere:

-   unità stilizzate 2D o sprite semplici, senza necessità di vero 3D;
-   fanteria, legioni, ausiliari e cavalleria rappresentate in modo
    distinguibile;
-   avanzata, contatto, animazioni d'attacco, arretramento e scomparsa
    delle unità sconfitte;
-   indicatori chiari delle forze iniziali, perdite e risultato;
-   velocità regolabile, pulsante per saltare l'animazione e riepilogo
    finale;
-   resa leggibile anche su schermi piccoli, pur dando priorità al
    browser desktop se ciò riduce sensibilmente la complessità.

L'animazione deve riflettere il risultato reale calcolato dal motore,
non scegliere autonomamente un esito diverso. Evita di costruire subito
un simulatore tattico in tempo reale: sarebbe un gioco differente e
renderebbe molto più difficile verificare la fedeltà.

Prevedi inizialmente una battaglia essenziale e considera le animazioni
avanzate una milestone separata. Se utile, fornisci una modalità
**Battaglia classica** (solo risultato e perdite) e una modalità
**Battaglia animata**. Entrambe devono usare esattamente lo stesso
motore di risoluzione.

## Tecnologia e architettura

Scegli lo stack dopo aver ispezionato i materiali. Preferisci JavaScript
moderno o TypeScript. Non è richiesto un framework specifico.

Principi consigliati:

-   App web eseguibile localmente con istruzioni chiare.
-   Motore di gioco indipendente dal DOM e dal framework UI.
-   Stato centrale serializzabile in JSON.
-   Regole e dati delle province in moduli separati.
-   UI responsive, ma senza sacrificare la leggibilità della mappa
    strategica.
-   Nessun backend obbligatorio per la prima versione.
-   Nessuna dipendenza esterna non necessaria.
-   Evita un motore 3D se una mappa 2D interattiva e animazioni 2D
    soddisfano meglio il progetto.
-   Mantieni le animazioni decorative indipendenti dalla simulazione:
    mettere in pausa o saltare un'animazione non deve cambiare il
    risultato del gioco.
-   Usa nomi e commenti chiari; prediligi moduli piccoli e testabili.

Valuta una struttura simile alla seguente, adattandola alle esigenze
reali:

``` text
/
  CLAUDE.md
  README.md
  package.json
  src/
    core/
      gameState
      turnFlow
      economy
      movement
      combat
      victory
      random
    data/
      provinces
      factions
      units
      initialState
    ui/
      map
      provincePanel
      phaseControls
      battleView
      eventLog
    persistence/
      saveLoad
  docs/
    original-game-analysis.md
    rules-reference.md
    test-cases.md
  tests/
```

Non creare tutti questi file alla cieca: scegli una struttura
proporzionata e documenta le deviazioni.

## Interfaccia e usabilità

L'interfaccia può modernizzare la presentazione, ma deve conservare la
chiarezza del gioco strategico originale.

La schermata principale dovrebbe consentire di:

-   vedere tutte le province e il loro stato;
-   distinguere visivamente il controllo romano, le province contese e
    le aree con presenza nemica;
-   selezionare una provincia per leggere entrate, denaro e composizione
    delle forze;
-   comprendere quali azioni sono disponibili nella fase corrente e
    perché alcune sono vietate;
-   reclutare, convertire, trasferire e impiegare le unità secondo le
    regole originali;
-   visualizzare il turno/anno e la fase corrente;
-   consultare un registro degli eventi con entrate, movimenti,
    combattimenti e perdite;
-   vedere con chiarezza il riepilogo di fine turno e il risultato
    finale.

Non basarti esclusivamente sui colori: usa anche icone, etichette, forme
o testo. Fornisci conferme per le azioni importanti e messaggi espliciti
quando un'azione non è valida. Evita di nascondere regole importanti
dietro tooltip.

## Piano di lavoro dopo l'approvazione

Procedi per milestone e verifica ogni passaggio prima di estendere il
progetto.

### Milestone 1 --- Analisi e specifica

-   Inventariare i materiali.
-   Leggere il sorgente e identificare dati, variabili e routine.
-   Ricostruire province, adiacenze, forze iniziali, economia,
    movimenti, combattimenti e condizioni finali.
-   Produrre `docs/original-game-analysis.md` e una tabella delle regole
    con stato `confermata / probabile / da verificare`.

### Milestone 2 --- Modello di gioco e test

-   Definire uno stato serializzabile.
-   Implementare le regole in funzioni indipendenti dalla UI.
-   Scrivere test unitari per costi, limiti, trasferimenti,
    mantenimento, perdite, eventi di turno e vittoria/sconfitta.
-   Creare scenari di test derivati dal sorgente o osservati
    nell'originale.

### Milestone 3 --- Prototipo giocabile

-   Mostrare la mappa e lo stato delle province.
-   Implementare il ciclo completo dei turni e le tre fasi.
-   Consentire di completare una partita dall'inizio alla fine.
-   Salvare e ripristinare la partita localmente, se la complessità lo
    consente.

### Milestone 4 --- Verifica della fedeltà

-   Confrontare una sequenza di azioni nota con la versione originale.
-   Verificare i conteggi e gli esiti fase per fase.
-   Documentare ogni differenza non risolta.
-   Non dichiarare la replica "identica" finché non esistono test
    sufficienti a sostenerlo.

### Milestone 5 --- Battaglie migliorate

-   Implementare la presentazione animata mantenendo invariato il motore
    di combattimento.
-   Aggiungere velocità, salto animazione e riepilogo delle perdite.
-   Testare che la modalità animata e quella classica producano lo
    stesso stato finale.

### Milestone 6 --- Rifinitura e consegna

-   Migliorare layout, feedback, leggibilità e adattamento alle
    dimensioni dello schermo.
-   Aggiungere README con requisiti, installazione, avvio, test e
    comandi.
-   Eliminare errori di console e dipendenze inutilizzate.
-   Fornire un riepilogo delle funzionalità implementate, dei limiti
    noti e dei test eseguiti.

## Test e criteri di accettazione

La prima versione è accettabile quando:

-   si può avviare localmente seguendo il README;
-   si può giocare una partita completa fino alla schermata finale;
-   tutte le province e le connessioni verificate sono presenti;
-   il ciclo dei turni e le tre fasi seguono l'ordine originale;
-   costi, limiti, mantenimento e unità temporanee corrispondono alle
    regole ricostruite;
-   i movimenti non consentiti vengono rifiutati con una spiegazione;
-   la risoluzione dei combattimenti è separata dalla presentazione
    visiva;
-   il risultato della partita viene calcolato con la formula originale
    ricostruita;
-   esistono test automatizzati per le regole più importanti;
-   la modalità animata non cambia i risultati strategici;
-   le discrepanze ancora aperte rispetto all'originale sono
    documentate.

## Gestione delle incertezze e comunicazione

-   Distingui sempre fatti verificati, ipotesi e decisioni progettuali.
-   Quando trovi una discrepanza fra il listato e la snapshot,
    documentala e spiega quale interpretazione proponi.
-   Non fermarti per dettagli estetici minori: scegli una soluzione
    ragionevole e annotala.
-   Chiedi all'utente soltanto per decisioni che cambiano
    significativamente ambito, fedeltà, tempi o direzione artistica.
-   Non introdurre funzionalità extra (multiplayer, campagne aggiuntive,
    editor, account, backend, AI avversaria avanzata) senza richiesta
    esplicita.
-   Mantieni aggiornate le stime quando emerge nuova complessità,
    indicando ore già spese, ore residue stimate e motivi della
    variazione.
-   Non dichiarare che il gioco è fedele, completo o testato se non hai
    eseguito le verifiche corrispondenti.

## Copyright e uso dei materiali

I materiali forniti dall'utente servono come riferimenti per l'analisi e
la ricostruzione. Non presumere che il fatto di possedere una copia
autorizzi automaticamente la ridistribuzione del programma o degli asset
originali. Non incorporare asset estratti in una release pubblica senza
aver verificato i diritti applicabili. Se il progetto deve essere
pubblicato, segnala la necessità di verificare licenze e autorizzazioni
per il codice, la grafica, i testi e gli eventuali marchi.

## Prima azione richiesta a Claude

**Esamina la root e produci soltanto la stima iniziale richiesta nella
sezione "REGOLA ZERO". Non scrivere codice, non modificare file e non
creare ancora lo scaffold. Attendi l'approvazione dell'utente.**
