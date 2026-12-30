# The Fall of Rome — Regole del gioco

Riferimento per il giocatore, ricostruito dal programma originale (C64, 1984). Per i dettagli tecnici e le righe del sorgente vedi [original-game-analysis.md](original-game-analysis.md).

## Obiettivo

Comandi l'Impero romano dal 395 al 450 d.C. Le tribù barbariche del nord e gli imperi d'oriente (Armeni e Persiani) premono sui confini. Alla fine della partita conta quante province sono ancora romane e quanto sono libere da nemici.

## Il turno

La partita dura **12 turni** di cinque anni ciascuno. Ogni turno ha tre fasi, giocate **una provincia alla volta**, in ordine fisso (Italia, Gallia, Britannia, … Persia):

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

**La storia che hai scritto** (R-34): alla fine una mappa mostra le terre romane e il gioco racconta quanto dura ogni parte dell'Occidente e dell'Oriente. Le legioni raccolte in poche province le fanno durare di più. Non cambia l'esito.
