# The Fall of Rome — Regole del gioco

Riferimento per il giocatore, ricostruito dal programma originale (C64, 1984). Per i dettagli tecnici e le righe del sorgente vedi [original-game-analysis.md](original-game-analysis.md).

## Obiettivo

Comandi l'Impero romano dal 395 al 450 d.C. Le tribù barbariche del nord e gli imperi d'oriente (Armeni e Persiani) premono sui confini. Alla fine della partita conta quante province sono ancora romane e quanto sono libere da nemici.

In modalità **Comandante** (il gioco 2027) la partita arriva al 476 e si giudica in un altro modo: vedi [La caduta dell'Occidente](#la-caduta-delloccidente-solo-comandante-r-36).

## Il turno

La partita dura **12 turni** di cinque anni ciascuno (17 in modalità Comandante). Ogni turno ha tre fasi, giocate **una provincia alla volta**, in ordine fisso (Italia, Gallia, Britannia, … Persia):

1. **Entrate e spese**: incassi, paghi il mantenimento, recluti, trasferisci denaro.
2. **Movimento**: sposti le forze mobili verso le province confinanti.
3. **Combattimento**: in ogni provincia con forze d'attacco romane, attacchi **un** nemico; poi i nemici contrattaccano.

Una provincia è **romana** finché contiene almeno una legione (mobile o statica). Cavalleria e ausiliari da soli non bastano a tenerla.

## Le forze romane

| Unità | Reclutamento | Mantenimento | Limiti | Attacco | Note |
|---|---|---|---|---|---|
| Legione mobile | 5 | 3 per turno | massimo **1** nuova per provincia per turno | 5 | Forza principale; si muove |
| Legione statica | 4 (nuova), oppure 2 per convertire una mobile | 1 per turno | massimo **1** nuova per provincia per turno; non si muove mai | 0 (non attacca) | Difende e tiene la provincia a basso costo |
| Cavalleria | 4 | — | 1 ogni 3 legioni mobili; offerta solo con almeno 3 mobili | **10** (doppia) | Sciolta all'inizio del turno successivo |
| Ausiliari | 3 | — | 1 ogni 2 legioni mobili; offerti solo con almeno 2 mobili | 5 | Sciolti all'inizio del turno successivo |

All'inizio ogni provincia romana ha legioni mobili pari a un terzo della sua entrata (per esempio Italia: entrata 25, quindi 8 legioni).

## Fase entrate e spese

In ogni provincia romana, in questo ordine:

1. **Entrata.** Si parte dall'entrata della provincia e si tolgono **1 ogni 5 tribù** presenti. Se nella provincia ci sono eserciti armeni o persiani, l'entrata residua viene **divisa** tra le tue legioni e i loro eserciti in proporzione al numero. Al risultato si aggiunge il denaro risparmiato.
2. **Conversione** (facoltativa) di legioni mobili in statiche: nel gioco è il − delle legioni mobili; il + le riporta mobili nello stesso turno.
3. **Mantenimento automatico**: prima le statiche (1 ciascuna), poi le mobili (3 ciascuna). **Se il denaro non basta, le legioni in eccesso vengono sciolte** (prima le statiche non pagate, poi le mobili). Gli scioglimenti compaiono nel registro.
4. **Nuova legione mobile** (se hai almeno 5): sì/no, massimo una.
   **Nuova legione statica** (se restano almeno 4): sì/no, massimo una. Non toglie legioni mobili (regola R-30, aggiunta rispetto all'originale).
5. **Cavalleria** e **ausiliari**, nei limiti indicati sopra.
6. **Trasferimento di denaro** verso una provincia confinante **romana**. Il denaro arriva subito, ma potrà essere speso solo **dal turno successivo**.
7. Il denaro non speso resta come **risparmio** nella provincia. **Se la provincia cade, il risparmio è perso.**

Nel primo turno il mantenimento assorbe quasi tutta l'entrata: per reclutare devi prima convertire alcune legioni in statiche, molto più economiche da mantenere.

## Fase movimento

- Puoi spostare legioni mobili, cavalleria e ausiliari verso **una provincia confinante**, anche nemica. Entrare con legioni in una provincia barbarica la rende romana. In modalità Comandante i barbari ti aspettano chiusi in un fortino (R-31).
- Le legioni statiche non si muovono.
- Le forze arrivano a destinazione all'inizio della fase di combattimento: **non puoi spostare due volte** le stesse forze nello stesso turno.
- Dopo che hai gestito una provincia, i barbari di quella provincia possono migrare (vedi *Nemici*).

## Fase combattimento

**Intercettare in campo aperto** (solo Comandante, R-32). Se all'inizio della fase movimento una provincia romana non ha nemici in guerra, chi ci arriva in quel turno può essere affrontato fuori dal forte:

- scegli quante mobili, cavalleria e ausiliari mandare; le statiche restano nel forte e, se non ce ne sono, resta una mobile;
- prima puoi trattare, con le stesse proposte che avresti nel forte;
- fuori trovi tanti nemici quanti ne avresti sotto le mura, ma senza mura: servono circa 1,5 volte le loro forze per vincere una volta su due;
- se vinci la provincia resta libera; se perdi o cala la notte resta romana ma contesa;
- dopo una sconfitta i nemici possono attaccare il forte nello stesso turno: se hanno ancora il 50% delle forze lo fanno una volta su due, col 80% quattro su cinque, e così via. Dopo un pareggio si fermano;
- finché la provincia è contesa puoi solo difenderla. I popoli in pace con te non la rendono contesa.

**Riparazioni** (solo Comandante, R-35). Se i nemici sfondano il portone della città e la provincia resta romana, la sua **prossima entrata cala di 1 denaro**. Se l’entrata è già zero non si paga niente.

**Nuove conquiste** (solo Comandante, R-33). Sette terre dei barbari si possono prendere davvero:

| Terra | Difficoltà | Nel forte restano | Entrata | Finché la tieni ferma | Contro |
|---|---|---|---|---|---|
| Bosporus | 1 | 7 tribù | 10 | Ostrogoti, Unni | Thracia, Pontus, Asia |
| Helvetia | 2 | 11 tribù | 10 | Alemanni, Burgundi, Vandali | Gallia, Illyria |
| Armenia | 3 | 5 eserciti | 20 | Persiani, Armeni | Orientis, Pontus |
| Moesia | 3 | 15 tribù | 10 | Visigoti, Unni | Thracia, Macedonia, Dacia |
| Caledonia | 3 | 5 tribù | 4 | Picti | Britannia |
| Frisia | 3 | 11 tribù | 5 | Sassoni | Britannia, Gallia |
| Hibernia | 3 | 5 tribù | 4 | Scoti | Britannia |

- Quando arrivi, il resto del popolo si ritira oltre confine: da lì continua a razziare e ogni tanto prova a riprendersi la terra. Se la perdi, torna a casa.
- Le orde già dentro l'impero non passano di lì: la terra ferma solo chi arriva da fuori.
- Le nuove terre non aggiungono anni alla caduta dell'impero: aiutano perché proteggono le province dietro.
- Le altre sei terre (Moravia, Arabia, Phazania, Persia, Germania, Sarmatia) le difende tutto il popolo.

In ogni provincia in cui hai legioni mobili, cavalleria o ausiliari:

1. Vedi l'elenco dei nemici presenti e scegli **quale attaccare** (uno solo; se c'è un solo nemico l'attacco è automatico). Non puoi rinunciare all'attacco.
2. **Forza d'attacco** = (mobili + 2 × cavalleria + ausiliari) × 5, moltiplicata per un fattore casuale tra 0 e 1.
   - Contro una tribù: elimina tante tribù quanti sono i punti.
   - Contro un impero: elimina 1 esercito ogni 2 punti.
3. **Contrattacco**: subito dopo, *in ogni provincia dove hai truppe* (anche solo statiche, e anche se non hai attaccato), i nemici rimasti colpiscono, prima gli Armeni, poi i Persiani, infine le tribù:
   - ogni **2 punti** di forza nemica eliminano **1** tua unità, nell'ordine: mobili → statiche → cavalleria → ausiliari;
   - forza di un impero: casuale fino al numero dei suoi eserciti; forza delle tribù: casuale fino a **metà** del loro numero;
   - la forza che avanza dopo aver colpito i Romani si scarica sull'altro impero e sulle tribù: i nemici si indeboliscono anche tra loro.

### Regole speciali (importanti)

- **Logoramento.** Ogni contrattacco nemico ti costa **almeno un'unità**, per quanto debole sia. Anche poche tribù in una provincia la logorano turno dopo turno.
- **Assalto persiano.** Se dopo il tuo attacco restano **eserciti persiani** in una provincia in cui hai legioni mobili, i Persiani contrattaccano a ondate **finché non hanno eliminato tutte le tue legioni mobili** (o finché non sono stati distrutti), poi infliggono un ultimo colpo al resto del presidio (statiche, cavalleria, ausiliari). Quando ci sono Persiani, il tuo attacco deve distruggerli tutti, altrimenti le legioni mobili della provincia sono perdute.

## Nemici

- **Tribù barbariche** (Scoti, Picti, Berberi, Saxones, Allemani, Vandali, Burgundii, Visigothi, Ostragothi, Hunni, Arabi):
  - crescono ogni turno, a caso tra −5% e +15%;
  - dalle province **non romane** ogni popolo con almeno 30 tribù manda **metà dell'eccedenza oltre 30** in una provincia confinante scelta a caso (alcune direzioni sono molto più probabili di altre). Dalle province romane non migrano.
- **Imperi orientali** (Armenii, Persii):
  - i loro eserciti si finanziano con l'entrata delle province che occupano: costano 2 da mantenere e 3 da reclutare, senza limiti;
  - da ogni provincia non romana in cui hanno almeno 2 eserciti, ogni turno **un** esercito avanza verso una provincia confinante.

*Consiglio originale del gioco:* i Romani non riuscirono a proteggere l'Occidente dalle incursioni barbariche, ma scoprirono che le ondate successive venivano trattenute da quelle arrivate prima. Il gioco riflette questo fatto.

## Fine della partita

La partita termina dopo il 12° turno (450 d.C.), o prima se non ti resta nessuna forza. Si calcola un punteggio:

- provincia romana **senza nemici**: vale la sua entrata intera;
- provincia romana **contesa** (con tribù o eserciti nemici): vale metà entrata;
- provincia non romana: 0.

| Punteggio (,5 arrotondato per eccesso) | Esito |
|---|---|
| meno di 100 | Sconfitta strategica |
| 100 – 119 | Sconfitta parziale |
| 120 – 139 | Risultato storico |
| 140 – 159 | Successo parziale |
| 160 o più | Vittoria strategica |

All'inizio le 13 province romane valgono 250 punti.

### Condottieri e momenti storici (solo Comandante)

Prima di una battaglia il pannello dice chi guida il popolo appena arrivato e, in dodici momenti chiave (`src/data/episodes.ts`), che cosa accadde davvero. Se si può intercettare, la domanda nomina il luogo storico ("Vuoi intercettare gli Unni ai Campi Catalaunici?"). È solo presentazione: non cambia forze né regole. Compare soltanto se quel popolo è arrivato in quel turno (`arrivals` nello stato).

Il nome del generale di ogni provincia cambia negli anni (`src/data/generals.ts`): in Italia Stilicone, Costanzo, Felice, Ezio, Ricimero e Oreste. Cambia solo il nome: il ritratto, la scelta del giocatore e il 10% di forza restano. Dove non si conosce nessuno il più vicino resta in carica più a lungo; in Britannia, dopo il 411, i nomi sono della tradizione.

### Il finale (solo Comandante)

Finita la partita si passa a `theend.html?partita=<slot>`, poi al risultato (`?risultato=<slot>`). Il finale non è nella versione distribuita: lì si va subito al risultato.

- **Bilancio** (`src/theend/bilancio.ts`): al massimo due imprese e due rovesci, scelti per peso. Una provincia perduta entro cinque anni dalla data vera conta "come nella storia". Una vittoria non conta se la provincia cade entro dieci anni.
- **Memoria della partita** (`annals` nello stato, `src/core/annals.ts`): anno di perdita e di riconquista delle province, vittorie contro capi noti o contro le previsioni. Non cambia nessuna regola.
- **Filmato d'apertura**, primi 31,25 secondi: `finale/inizio-meglio.mp4` se è andata meglio; il risultato "simile" usa tutto `finale_clip.mp4`. Se è andata peggio si passa a una pagina diversa, `theend2.html`, montata sulle scene di `inizio-peggio.mp4`. "Peggio" se l'Italia cade prima del 465 o per una sconfitta strategica o parziale, "meglio" per i successi e la vittoria, "simile" per il risultato storico. Se il file manca resta `finale_clip.mp4`.

### La caduta dell'Occidente (solo Comandante, R-36)

- La partita dura **17 turni**: dopo il 450 si continua fino al 475, che si gioca come **476**.
- **Se a fine turno in Italia non c'è nessuna legione**, mobile o statica, cade l'impero d'Occidente e la partita finisce in quell'anno. I rinforzi che arrivano nello stesso turno contano. Un'Italia saccheggiata o contesa, ma con almeno una legione, resiste.
- Se l'Italia è romana nel 476, si stima quanto dura ancora l'Occidente. A 476 si aggiungono gli anni delle province tenute:

| | Italia | Africa | Gallia | Hispania | Illyria | Britannia |
|---|---:|---:|---:|---:|---:|---:|
| Libera da nemici | 12 | 55 | 35 | 25 | 20 | 5 |
| Contesa | 4 | 20 | 12 | 10 | 8 | 2 |

- Terre conquistate, se libere: Helvetia +10, Frisia +5, Caledonia +2, Hibernia +2.
- Province d'Oriente **perdute**: Thracia −45, Aegyptus −35, Asia −30, Orientis −25, Pontus −15, Macedonia −15, Dacia −10. Se contese, la metà (per difetto). Il risultato non scende sotto il 477.
- Esito: fino al 450 sconfitta strategica; 451–465 sconfitta parziale; 466–486 risultato storico; 487–526 successo parziale; dal 527 vittoria strategica.

- **Terre a Odoacre:** nel 476 si può cedergli un terzo dell'Italia. La partita non finisce con una caduta, ma l'Occidente dura solo fino al **480**, qualunque cosa resti.

### Il mondo che reagisce (solo Comandante, R-37)

Fonte: `docs/the-fall-of-rome-2027-gemini.md`, sezioni 1, 2 e 6. Dati in `src/data/whatif.ts` e `src/data/talks.ts`. Chi gioca come i Romani veri ritrova il calendario vero (c'è un test).

- **Assalti "e se":** se tieni una provincia che nella storia era già perduta (Britannia, Africa, Hispania, Gallia, Illyria), continuano ad attaccarla. Conquistare Frisia, Caledonia o Hibernia ferma chi parte da lì. Se la Britannia è perduta, Sassoni, Pitti e Scoti vi si stabiliscono come prima.
- **Effetti domino**, valutati prima degli assalti, con i rinforzi già arrivati. "Libera" = romana e senza stranieri:

| Se… | Allora |
|---|---|
| Africa libera | Niente Vandali in Italia; nel 460 vanno in Hispania (16 tribù) |
| Africa libera e più di 7 legioni in Italia, nel 476 | Odoacre ha 10 tribù invece di 28 |
| Visigoti battuti in Italia **in campo aperto** sia nel 400 sia nel 405 | Niente Visigoti in Gallia e Hispania dal 410; nel 430 i Vandali in Africa sono 68 invece di 54 |
| Unni battuti in Illyria e Dacia (440), Thracia e Macedonia (445) | Attila non viene in Occidente; gli Ostrogoti entrano in Illyria già nel 450 (16) |
| Gallia libera nel 450 | Attila ha 22 tribù invece di 17 |
| Gallia e Hispania libere dal 455 | I Visigoti non passano i Pirenei; nel 455 premono sulla Gallia (16) |
| Nel 405 meno di 3 legioni in Gallia / 2 in Britannia / 3 in Italia | Vandali 24 / Sassoni 26 / Alarico 18 |
| Nel 455 meno di 3 legioni in Italia | Alemanni 18 invece di 8 |
| Thracia perduta nel 470 | Gli Ostrogoti passano in Asia (20) |

Un avviso "La storia cambia" lo racconta la prima volta. Gli effetti delle conquiste in Helvetia, Moesia e Bosporus sono già nella regola R-33.

- **Trattative dal 455:** Vidimiro (470) si può mandare in Gallia pagando; Ostrogoti in Illyria con un tributo annuo, in Thracia con una carica dal 470; mercato sul Danubio per gli Unni dal 460; i Franchi (Saxones in Gallia) accettano una carica dal 440; grano ai Vandali se l'Africa resiste. In Britannia i Sassoni federati si ribellano più facilmente se le legioni sono meno di 3. Con Genserico in Italia resta solo la corruzione, con poca speranza.

**La storia che hai scritto** (R-34): alla fine una mappa mostra le terre romane e il gioco racconta quanto dura ogni parte dell'Occidente e dell'Oriente. Le legioni raccolte in poche province le fanno durare di più. Non cambia l'esito.
