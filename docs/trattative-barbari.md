# Trattare coi barbari: il messaggero, i tributi, i patti

Questo documento spiega come in *Alto Medioevo* (un altro progetto dello stesso autore, in `C:\progetti\alto-medioevo`) gli invasori possono essere fermati senza combattere, e come portare la stessa idea in *The Fall of Rome* (395-450 d.C.). Le battaglie animate qui sono già ricostruite; il passo nuovo è dare al giocatore la scelta fra **combattere e trattare**, perché una battaglia lunga deve essere una decisione, non un obbligo.

Vale la REGOLA ZERO del CLAUDE.md: prima di scrivere codice leggi questo documento, guarda come è fatto il gioco oggi e presenta una stima e un piano. Le scelte di equilibrio (quanto costa un tributo, quanto dura una tregua) sono dell'utente: proponi numeri, non deciderli.

---

## 0. Vincoli

- **L'originale resta intatto.** Nel gioco del 1984 non si tratta e non si può rinunciare all'attacco. Le trattative vanno in una modalità o opzione separata. Con l'opzione spenta, il gioco deve restare identico, numeri casuali compresi.
- **Stessi numeri casuali con e senza battaglia.** In Alto Medioevo la scelta "pugna o riscatto" consuma due numeri casuali in tutti e due i casi, anche quando la battaglia si combatte sul campo animato. Se i test di confronto con l'originale seguono la sequenza casuale, una trattativa non deve spostarla. Altrimenti, conta i numeri a parte.
- **Il risultato lo decide il motore.** Come per le battaglie, la scena del messaggero è solo una scena: il costo e gli effetti li calcola il motore delle regole, e la grafica li mette in scena.
- **I bot (o il computer) devono saper scegliere.** Ogni scelta nuova ha bisogno di una regola per chi gioca in automatico.

---

## 1. Come funziona in Alto Medioevo

### 1.1 Chi arriva e quando

- Ogni anno c'è una probabilità d'attacco. La fazione si sceglie con **pesi geografici** per città: Torino vede soprattutto Franchi, Palermo Saraceni e Bizantini.
- **Chi arriva si sa dall'inizio dell'anno**, con un numero di soldati **approssimato**: ±20%, arrotondato a 50 (a 10 sotto i 200). Il valore resta fisso dentro l'anno, perché ricaricare la pagina non deve cambiarlo. Così il giocatore ha tempo per prepararsi: reclutare, comprare la leva forzata, mettere da parte l'oro del tributo.
  - Prima l'avviso arrivava solo con le torri di guardia. Nei primi anni l'esercito compariva "di sorpresa sotto casa", e l'utente non lo voleva.

### 1.2 Le scelte: ogni fazione ha il suo menu

Le scelte non sono uguali per tutti, ed è questo che dà carattere ai popoli. Ogni fazione offre 3 o 4 scelte: una porta alla battaglia, le altre si pagano in modi diversi.

| fazione | scelte | cosa costa, cosa lascia |
|---|---|---|
| Franchi | combattere · tributo · matrimonio | il matrimonio costa una dote (20% del tesoro), migliora il palazzo e lascia un patto di 8 anni: niente più attacchi franchi |
| Ungari | affrontare · chiudersi nelle mura · lasciarli passare | le mura costano il 40% del grano e 3 anni di campi devastati; il passaggio costa grano (dal 25% in su, a seconda del grado) e un po' di servi |
| Longobardi | combattere · tributo · farsi vassallo | il vassallaggio dura 8 anni: niente attacchi longobardi, meno attacchi in generale, ma una tassa sul raccolto |
| Bizantini | rifiutare · protettorato · corrompere il governatore | il protettorato dà commercio più ricco e quasi nessun attacco, in cambio di un tributo annuo; la corruzione costa il 25% del tesoro e vale 4 anni di tregua |
| Saraceni | difendere · riscatto · lasciar saccheggiare · accordi | il saccheggio costa un mercato o un opificio; gli accordi rendono i mercati più ricchi ma portano più incursioni, e a volte nascondono **clausole** che girano parte della rendita ai loro mercanti |

Più due scelte rare:
- davanti al **grande esercito**: resistere o sottomettersi, cioè per 3 anni metà delle rendite all'invasore;
- la **leva dei Franchi**: dare gli uomini o la guerra.

### 1.3 I patti e le tregue

Ogni scelta lascia un **patto** con una scadenza, che cambia gli anni successivi:

| patto | durata | effetto |
|---|---|---|
| respinti (vittoria) | 6 anni | la fazione non torna |
| tributari (pagato) | 3 anni | non torna |
| sazi (sconfitta o saccheggio) | 3 anni | non torna: se n'è andata col bottino |
| corrotti | 4 anni | non torna |
| matrimonio, vassallo, protettorato, accordi | 8 anni | effetti economici, vedi tabella sopra |

Ogni fazione ha anche un **favore** verso il signore, da 0 a 100: 25 vuol dire conosciuto, 50 amico, 75 alleato. Si guadagna e si perde con le scelte e con le imprese, e col tempo si dimentica.

### 1.4 Furbizie e trappole

Sono le cose che rendono la scelta interessante:
- **Il gabbo:** i Saraceni accettano il riscatto in grano. Se però i sacchi sono quasi vuoti, se ne accorgono a casa: niente tregua, e tornano di sicuro.
- **Le clausole nascoste** degli accordi coi Saraceni (vedi sopra).
- **La ritorsione:** gli Ungari respinti a mani vuote bruciano i campi davanti alla porta prima di andarsene.
- **La resa in battaglia:** a battaglia in corso il difensore può arrendersi. La fazione vuole quello che aveva chiesto prima, più il 20%. Si sottrae quello che ha già caricato sui carri, e si aggiunge un servo per ogni suo soldato caduto, come risarcimento.

### 1.5 Le regole di equilibrio imparate

Queste sono le lezioni che valgono anche per The Fall of Rome:

1. **Pagare non deve convenire sempre, né mai.** Una simulazione gioca centinaia di partite intere sugli stessi semi, una volta "paga sempre" e una volta "combatti sempre". L'obiettivo è che le due arrivino a una ricchezza finale circa uguale. Di volta in volta deve convenire una o l'altra, a seconda della forza in campo.
2. **La richiesta e il danno della sconfitta devono crescere insieme.** All'inizio il tributo era una percentuale del tesoro, mentre il danno della sconfitta era fisso. A fine partita pagare costava da 4 a 10 volte più che perdere. Ora anche il saccheggio porta via una percentuale del tesoro.
3. **Un popolo più forte chiede di più, ma battuto lascia più bottino.** Richieste e bottino si moltiplicano per la stessa forza della fazione.
4. **Pagare non deve attirare altri attacchi.** In una versione vecchia chi pagava diventava un bersaglio più pesante: i popoli tornavano più spesso, e non pagare diventava l'unica scelta sensata. Durante la tregua il peso della fazione è zero.
5. **Il prezzo si vede prima di scegliere.** Ogni bottone mostra il costo in numeri ("1.240 scudi", "il 25% del grano") e la probabilità di vincere, se si combatte.
6. **Dadi e campo animato danno le stesse probabilità.** La trattativa si sceglie sapendo quanto vale la battaglia, in tutti e due i modi.

---

## 2. La scenetta del messaggero

È la parte che dà vita alla trattativa. In Alto Medioevo succede tutto sul campo di battaglia, prima che la battaglia cominci.

1. **L'arrivo.** L'esercito nemico entra a passo di marcia da 9 caselle più lontano, sulla musica del suo popolo (ogni fazione ha un suo tema). Finché la scena è aperta non suona nient'altro: niente voci, niente "pronti!".
2. **Il messaggero.** Un cavaliere precede l'esercito al passo, poi trotta da solo verso la città. **La porta si apre per lui**: la grata sale e la porta si richiude dietro di lui. Si ferma nella piazza davanti al palazzo; se le mura alte lo coprirebbero, si ferma fra due cerchie, dove si vede.
3. **Il signore esce.** Il signore del giocatore esce dal palazzo e si ferma a una casella dal messaggero, di fronte a lui. In una prima versione era il re nemico a fare da messaggero, e l'utente l'ha corretta: il nemico manda un cavaliere, e il padrone di casa lo riceve di persona.
4. **La vignetta.** Solo ora si apre il riquadro della trattativa:
   - lo stemma e un dipinto del popolo;
   - la richiesta, con i numeri;
   - un bottone per ogni scelta, col costo scritto sotto in piccolo;
   - le regole dettagliate in un riquadro "Regole" chiuso, da aprire se si vuole;
   - il consigliere, che dice cosa farebbe lui.
5. **Se si paga:**
   - sul messaggero brillano le monete, come quando si porta via un bottino;
   - lui torna al galoppo dal suo esercito, e la porta si apre e si richiude;
   - l'esercito si volta e se ne va a passo di marcia;
   - il signore rientra nel palazzo e il campo si chiude.
6. **Se si combatte:** il messaggero torna fra i suoi, e la battaglia comincia quando li raggiunge. Solo allora la voce dice "Soldati, pronti ai miei ordini!".

**Dove trovarla nel codice** (in sola lettura, per ispirazione):
- `src/battaglia/campo.ts`:
  - `avvio()` e `muoviArrivo()` per la marcia d'arrivo;
  - `mandaMessaggero()` per il cavaliere e il suo punto di sosta;
  - `cancelli()` per la porta che si apre al passaggio;
  - `schierati()` per l'apertura della vignetta quando tutti sono in posizione.
- `src/battaglia/edifici-aoe.ts`, `portaAperta()`: la porta di AoE aperta o chiusa. La grata sale e viene ritagliata dal varco.
- `src/ui/fazioni.ts`: i testi delle scelte coi costi (`optionText`) e le schede dei popoli (`INFO`).
- `src/domain/fazioni.ts`: le scelte, i costi, i patti e la resa (`FACTION_OPTIONS`, `resolveFaction`, `condizioniResa`).
- `src/domain/bots.ts`: come sceglie il computer.

### 2.1 Come adattarla al forte romano

- **Chi riceve.** Non c'è un signore, ma il comandante della provincia (il *dux* o il *comes*, o il *magister militum* in Italia). Riceve il messaggero alla *porta praetoria* del castrum, oppure davanti al *praetorium*.
- **Gli sprite di AoE I** (`Content\Assets\SLP`, da controllare con la galleria `tools/aoe/galleria.ts`):
  - il messaggero barbaro: `u_all_scout_trotA` / `idleA`, oppure `u_all_horse_archer` per gli Unni;
  - il comandante romano: AoE I non ha un'unità "comandante". Va bene `u_all_heavy_cavalry` a cavallo, oppure un fante del casting delle legioni (vedi `battaglie-aoe.md`), distinto dagli altri col colore o con una scala un po' più grande;
  - un'ambasceria romana o un vescovo: `u_all_priest_walkA` / `idleA`. Va bene per una scelta "manda il vescovo" e per la scena storica di papa Leone davanti ad Attila (che però è del 452, appena fuori dalla partita).
- **Le monete:** riusa l'effetto del bottino, se c'è già. Altrimenti bastano poche particelle dorate.
- **La porta:** se la battaglia ha già la porta del forte, fai salire la grata o apri i battenti al passaggio del messaggero. In Alto Medioevo è stato l'effetto più apprezzato, al punto che l'utente ha chiesto di tenerlo da parte per riusarlo.

---

## 3. Le scelte strategiche adattate al 395-450

In The Fall of Rome i nemici non sono un esercito che arriva una volta: sono **tribù che restano nella provincia**, crescono e la logorano a ogni contrattacco. E ci sono **due imperi** con eserciti veri (Armeni e Persiani). Quindi le trattative non servono solo a evitare *una* battaglia: servono a decidere **che cosa fare di un popolo che sta già dentro i confini**. È la stessa domanda che si fece Roma in quegli anni.

### 3.1 Il menu generico

Ogni scelta va legata a una regola che il gioco ha già: tribù per provincia, entrata, risparmio della provincia, tipi di legione, contrattacco, migrazione.

| scelta | cosa costa | cosa ottiene | appiglio storico |
|---|---|---|---|
| **Combattere** | la battaglia | come oggi | — |
| **Tributo in oro** | una parte del risparmio della provincia (o dell'erario), per la forza del popolo, con un minimo | per 1 turno (5 anni) quel popolo non contrattacca in quella provincia: niente logoramento | i tributi agli Unni di Teodosio II |
| **Foedus** (stanziarli come federati) | un terzo dell'entrata della provincia, ogni turno (la *hospitalitas*) | le tribù restano, ma non contrattaccano e non migrano; danno **ausiliari gratis** ogni turno; ogni turno c'è un rischio di rivolta, che cresce se non si paga o se crescono troppo | Visigoti in Aquitania (418), Burgundi a Worms (413) |
| **Lasciarli passare** | un po' di entrata, e la provincia vicina | le tribù si spostano subito in una provincia confinante scelta da te: il problema va al vicino (barbaro, persiano, o anche romano) | la "regola" del gioco originale: le ondate si trattengono a vicenda |
| **Assoldarli contro un altro popolo** | oro | nella provincia vicina il popolo pagato colpisce un altro popolo, come la forza che avanza nel contrattacco | Ezio e gli Unni contro i Burgundi (436-437) |
| **Ostaggi o matrimonio** | un ostaggio di rango, o una principessa | un patto lungo (2-3 turni) con quel popolo, che si rompe se lo attacchi tu | Ezio ostaggio degli Unni; Galla Placidia sposa Ataulfo (414) |
| **Lasciar saccheggiare** | il risparmio della provincia e metà dell'entrata di quel turno | se ne vanno "sazi": un turno senza contrattacco, ma il popolo resta forte | il sacco di Roma (410) |
| **Abbandonare la provincia** | la provincia | ritiri legioni e denaro; le tribù restano lì e fanno da cuscinetto | Onorio e la Britannia (410) |

### 3.2 Le scelte dei popoli

Come in Alto Medioevo, ogni popolo dovrebbe offrire **3 o 4 scelte sue**, non tutto il menu. Questa è una proposta da discutere con l'utente:

- **Visigothi** (Alarico, Ataulfo, Vallia). Vogliono terre e grano, e un titolo romano per il re.
  - Combattere · **foedus** con stanziamento · tributo in oro · matrimonio.
  - Il riscatto di Roma del 408 (5.000 libbre d'oro, 30.000 d'argento, 3.000 di pepe) può fare da evento "la richiesta enorme".
- **Hunni** (Rua, Bleda, Attila).
  - Combattere · **tributo annuo** · assoldarli contro un altro popolo · ostaggi.
  - Il tributo annuo è un patto che si rinnova ogni turno e **cresce** a ogni rinnovo: storicamente 350 libbre d'oro, poi 700 (435), poi 2.100 (447). Se un turno non lo paghi, arrivano con la ritorsione: più forti e con danni extra.
  - La scelta più forte del periodo: gli Unni come mercenari contro gli altri popoli. Mettono in campo molti uomini, ma ogni turno di ingaggio li rende più forti.
- **Ostragothi.** In questi anni sono sotto gli Unni.
  - Combattere · tributo · **staccarli dagli Unni** con doni: per un turno non si uniscono agli attacchi unni.
- **Vandali** (Genserico).
  - Combattere · foedus · **cedere una provincia**.
  - Il foedus coi Vandali ha un **tradimento nascosto**, come le clausole saracene: ogni turno c'è una probabilità che rompano il patto e prendano la provincia vicina (il patto del 435 e Cartagine nel 439).
- **Burgundii, Allemani.**
  - Combattere · foedus sul Reno · tributo.
  - Coi Burgundi il foedus può finire male se arrivano gli Unni (436).
- **Saxones, Picti, Scoti** (Britannia).
  - Combattere · **assoldare i Sassoni** contro Picti e Scoti, con rischio di rivolta crescente (Vortigern, circa 449) · abbandonare la provincia.
- **Berberi, Arabi.**
  - Combattere · doni ai capi (un tributo piccolo e lungo) · federati di frontiera.
- **Armenii e Persii** (imperi, non tribù: altre scelte).
  - Combattere · **pace con contributo annuo** · tregua di un turno · spartizione: cedi una provincia contesa in cambio di pace lunga.
  - Storicamente: la spartizione dell'Armenia del 387, le paci del 422 e del 440, le richieste persiane di contribuire alla difesa delle Porte Caspie.
  - L'assalto persiano a ondate rende la pace molto preziosa per le legioni mobili.

### 3.3 Quando compare la scena

Le trattative possono entrare nel turno in due momenti, da decidere con l'utente:
1. **Nella fase di combattimento, prima di attaccare.** Il giocatore sceglie un nemico e, invece di attaccarlo, apre la trattativa. Nella modalità nuova questo sostituisce il "non puoi rinunciare all'attacco".
2. **Prima del contrattacco.** Un popolo grande manda il messaggero a chiedere: "paga o colpiamo". È il caso più simile ad Alto Medioevo, e quello dove la scena del messaggero rende meglio.

I patti con pagamento ricorrente (tributo agli Unni, hospitalitas del foedus) si pagano nella fase delle entrate, con una riga nel registro. Nella stessa fase, a ogni turno, si tirano i rischi: rivolta dei federati, tradimento dei Vandali.

### 3.4 Il punteggio

Va deciso con l'utente quanto vale una provincia romana con federati dentro. Oggi una provincia con tribù è "contesa" e vale metà. Proposte:
- con federati vale **tre quarti**: la scelta conta, ma non è gratis;
- oppure resta contesa, e il foedus vale solo per il logoramento evitato.

---

## 4. Come procedere

1. **Leggi** le regole attuali (`docs/rules-reference.md`) e il codice delle battaglie in `src/battaglia`. Poi, se servono, i file di Alto Medioevo indicati al punto 2.
2. **Presenta all'utente** stima e piano, con le domande aperte:
   - in quale momento entra la scena (3.3);
   - il menu di ogni popolo (3.2);
   - quanto vale una provincia federata (3.4);
   - durata delle tregue e costi di partenza.
3. **Prima il motore, poi la scena.** Il primo passo sono le scelte e i patti nel motore delle regole (`src/core`), con i test e le scelte del computer. Il secondo è la vignetta della trattativa nella vista a mappa, senza animazioni. Il terzo è la scena del messaggero sul campo animato.
4. **Taratura.** Scrivi una simulazione che giochi molte partite intere sugli stessi semi con politiche fisse ("combatti sempre", "paga sempre", "foedus quando conviene"), e confronta il punteggio finale. L'obiettivo è il punto 1.5: nessuna politica deve vincere sempre.
5. **Racconta le scelte d'equilibrio** all'utente con i numeri, prima di fissarle.

---

## 5. Cosa è stato fatto (tappe 1-3)

Solo nella modalità Comandante. Classica e moderna non cambiano, numeri casuali compresi: le trattative hanno un
generatore a parte (`envoyRng`).

| File | Cosa fa |
|---|---|
| `src/core/pacts.ts` | patti in vigore: chi combatte, pagamenti, ausiliari, rischio di rivolta |
| `src/core/diplomacy.ts` | menu dei popoli, prezzi, firma, pagamenti, rivolte, consigliere (anche per il computer) |
| `src/ui/treaties.ts` | testi e pulsanti; la trattativa sta nella scheda prima della battaglia |
| `tests/trattative.test.ts` | regole |

| Scelta | Prezzo | Effetto | Chi |
|---|---|---|---|
| Tributo | 1 ogni 8 tribù, 3 per esercito, minimo 3 | pace qui, questo turno e il prossimo | tutti tranne gli Unni |
| Foedus | 1/3 dell'entrata a ogni turno | pace, 1 ausiliario ogni 20 tribù (max 3), rivolta 5% (Vandali 15%) | non Unni, Ostrogoti, imperi |
| Lasciateli passare | triplo del tributo | tutte le tribù in una provincia confinante a scelta | non Unni, Visigoti, imperi |
| Matrimonio | doppio del tributo, una volta | pace ovunque per 3 turni | Visigoti |
| Tributo a ogni turno | come il tributo, +50% a ogni rinnovo | pace qui; se non paghi tornano +25% | Unni |
| Assoldateli | come il tributo | colpiscono un altro popolo (1/3 del loro numero), poi +10% | Unni |
| Pace con contributo | 3 per esercito a ogni turno, fisso | pace ovunque | Persiani |

Si paga col risparmio della provincia. Provincia con soli federati: tre quarti del punteggio.

### Taratura

`tools/aoe/campagna.ts`, stessa strategia automatica senza spostamenti, battaglie pescate da circa 1000 già giocate
(`campione.ts`). Medie su 100 partite (semi 201-250 e 301-350):

| Politica | Sempre | Solo se in svantaggio |
|---|---|---|
| Combattere (legati) | 68 | |
| Tributo | 55 | 84 |
| Foedus | 45 | 84 |
| Lasciarli passare | | 104 |
| Consigliere (misto) | | 85 |

Il passaggio era il più conveniente: l'utente l'ha portato al triplo del tributo (numeri sotto, in "Abbandonare la provincia").

Il passaggio a metà del tributo, prima ipotesi, dominava tutto (117 punti): per questo costa il doppio.

### La scena del messaggero (tappa 4)

`src/battaglia/messaggero.ts`. Dal 2026-12-26 la battaglia comincia direttamente qui: i due eserciti di fronte, e **a destra il
pannello con le scelte**, che si può usare subito mentre i messaggeri arrivano. Un cavaliere per popolo (al massimo 3; arciere a
cavallo per gli Unni) passa la porta che si apre e si richiude, e il comandante in porpora lo riceve in piazza.
Dal 2026-12-26 in cima al pannello c'è lo stemma della provincia (`public/stemmi/<provincia>.png`; se manca, la sagoma della mappa),
poi "Combattere", un riquadro per popolo (soldato, unità, accordi, denari che avanzano) e le altre scelte. **Fatto un accordo**, quel
popolo se ne va e sparisce dal pannello, con un breve avviso; gli altri messaggeri restano in città e si continua con loro,
senza ripetere l'incontro.
Il patto si firma al clic, prima dell'animazione: ricaricare la pagina non lo annulla. Con il tributo cadono le monete;
l'esercito se ne va sempre dal campo. "Combattere" apre subito la battaglia.

**Per adesso si offre solo il semplice**, come ha chiesto l'utente: "Pagate il dazio" (`tribute`, `annual`) e "Cedete terre" (`foedus`;
coi Persiani "Cedete la provincia", `partition`). Matrimonio, passaggio, ingaggi e saccheggio restano nel motore e nei test: per
riaverli basta aggiungerli a `ON_FIELD` in `src/ui/treaties.ts`. Per questo il consigliere non compare più nel pannello.

### Corrompere il generale

Richiesto dall'utente il 2026-12-26 (non è nell'originale). Nel pannello si vedono solo gli accordi che la provincia può pagare;
"Cedete terre" sparisce se entrata e risparmio non bastano per un altro terzo, oltre ai patti già in corso (`canPayFoedus`).
Chi non arriva al prezzo del dazio può offrire al generale 1 denaro (riesce 2 volte su 6) o 2 denari (4 su 6). Se riesce, quel
popolo non combatte lì per questo turno soltanto; se fallisce, il denaro è perso e per quel turno non tratta più. Il caso viene da
`envoyRng`, quindi ricaricare non cambia l'esito. Motore: `bribesFor`, `bribe`, `submitBribe`. Partite di prova: `tools/aoe/partite.ts`.

### Abbandonare la provincia

Al posto della battaglia, se una provincia confinante è romana, con conferma. Legioni mobili, cavalleria, ausiliari e denaro
viaggiano fino alla fine dei combattimenti (nessuno combatte due volte nello stesso turno); le legioni statiche, che per
regola non si spostano, si sciolgono; le tribù restano. Se il rifugio cade nel frattempo, chi arriva lo tiene. Il consigliere
lo propone quando non si può trattare e il rapporto di forze è sotto 0,7. Motore: `abandon` in `diplomacy.ts`,
`submitAbandon` in `engine.ts`.

Medie su 100 partite nuove (semi 401-500), con il passaggio al triplo: combattere sempre 72; combattere ma abbandonare
quando si è spacciati 73; trattando solo se più deboli: tributo 88, foedus 89, passaggio 99, consigliere (misto, abbandono
compreso) 88. La tabella sopra è di prima, col passaggio al doppio.

### Sassoni assoldati, saccheggio, spartizione

| Scelta | Prezzo | Effetto | Chi |
|---|---|---|---|
| Assoldateli | un tributo, uguale a ogni turno | pace qui; subito e a ogni turno eliminano Picti o Scoti (qui, se no in una confinante) per 1/3 del loro numero, poi crescono del 10%; rivolta 5% e +10 a ogni turno | Sassoni, se ci sono Picti o Scoti a portata |
| Lasciateli saccheggiare | tutto il risparmio e metà della prossima entrata | pace qui per questo turno e il prossimo | Visigoti, Vandali, Ostrogoti |
| Spartizione | la provincia, come abbandonarla | pace ovunque per 5 turni | Persiani |

Valori di partenza, da confermare con l'utente. Medie sui semi 401-500, trattando solo se più deboli e provando prima la
novità, poi il foedus (che da solo fa 89): Sassoni 91 (scelta rara: 17 ingaggi in 100 partite), saccheggio 82, spartizione 87.

**Non ancora fatto:** ostaggi, Ostrogoti staccati dagli Unni.