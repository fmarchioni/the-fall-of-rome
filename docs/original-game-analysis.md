# The Fall of Rome (C64, Argus Press 1984) — Analisi del gioco originale

Stato: **Milestone 1, sprint 1** (2026-10-18). Documento vivo: aggiornare a ogni scoperta.

Legenda stato regole:

- **CONFERMATA** — letta nel listato *e* riscontrata in uno screenshot o nel testo delle istruzioni originali.
- **PROBABILE** — letta chiaramente nel listato, non verificabile in gioco (non disponiamo di D64/emulatore).
- **DA VERIFICARE** — lettura ambigua, possibile artefatto di decodifica o comportamento anomalo.

Riferimenti: `Lnnnn` = riga del programma **FALROME**; `R1:nnnn` = riga del programma **ROME-1**.

---

## 1. Materiali

| File | Contenuto | Uso |
|---|---|---|
| `Fall_of_Rome_extracted_BASIC_listings.txt` | Detokenizzazione di ROME-1 (intro/istruzioni) e FALROME (gioco). Codici PETSCII come `[XX]`. | Fonte primaria delle regole |
| `Screenshot 2026-10-18 100817.png` | Mappa bitmap, anno 395 | Confini delle province, layout split-screen |
| `Screenshot 2026-10-18 101501.png` | Istruzioni (movimento/combattimento/entrate) | Conferma testo R1:210–238 |
| `Screenshot 2026-10-18 101532.png` | Hints on strategy | Conferma testo R1:500–525 |
| `Screenshot 2026-10-18 101555.png` | Stato province romane, turno 1 | **Conferma dati iniziali** (vedi §3.4) |
| (sessione precedente) screenshot fase entrate Italia | `PROVINCE: ITALIA MONEY= 25`, `MOB.LEG= 8`, prompt conversione | Conferma ordine prompt e formula entrate turno 1 |

Mancano: binario `EUROPA` (bitmap della mappa, caricato da R1:22), immagine D64, schermate di movimento/combattimento/fine partita.
Conseguenza: la fedeltà è verificabile solo analiticamente (listato → test), non per confronto con un'esecuzione reale.

### 1.1 Struttura dei programmi

- **ROME-1**: titolo, istruzioni (R1:154–332), hints (R1:500–525), poi `LOAD "FALROME",8:RUN 5` (R1:900). Nessuna logica di gioco.
- **FALROME**: tutto il gioco. Routine assembler a 828 (L1000–1080) = raster interrupt per lo split-screen bitmap (mappa) / testo (righe 18–24).

### 1.2 Nota tecnica fondamentale: nomi di variabile a 2 caratteri

Il BASIC V2 del C64 distingue le variabili **solo per i primi due caratteri**. Quindi nel listato:

- `COLI` ≡ `CO`, `CHI` ≡ `CH`.

Questo risolve un apparente errore: L1910 imposta `CO=1` e chiama L2500 che legge `COLI` → è la stessa variabile.
Verificato che nessun'altra coppia di variabili di logica di gioco collide (`GI`≠`G`, `II`≠`I`, `IX`≠`I`, `TT`/`TL`/`TR`/`TB` distinte, `FF`≠`FF$`, array e scalari hanno spazi di nomi separati: `R()`≠`R`, `S()`≠`SS()`).

### 1.3 Artefatti di decodifica (ininfluenti sulle regole)

- R1:1 e R1:19000 (`DEF PROCASPLOG O`), R1:18185, nomi programma con byte spuri `ROME-1����`: residui/garbage.
- `L20020` incrementa `TB` (variabile del loop di L4300): nessun conflitto reale perché L4300 non chiama L20020 dentro il loop.

---

## 2. Modello di stato (variabili originali)

| Variabile | Significato | Note |
|---|---|---|
| `YR` | Anno, 395→450 passo 5 (12 turni) | Turno = `(YR-390)/5` (L4320) |
| `P$(0..25)` | Nomi province | L9000–9015 |
| `X(c,0..1)` | Colonna/riga del marker sulla mappa (griglia testo 40×18) | L9020–9030 |
| `N(c,0..6)` | 7 slot di adiacenza, **1-based**, con ripetizioni (pesano le migrazioni casuali) | L9060–9085 |
| `I(c)` | Entrata base della provincia | L9100–9110 |
| `F$(0..12)` | Nomi nemici: 0–10 tribù, 11 ARMENII, 12 PERSII | L9040–9050 |
| `T(c,0..10)` | Numero di tribù di ciascun popolo nella provincia (può diventare **frazionario**, §5.6) | |
| `R(c,0)` | Denaro risparmiato dai Romani nella provincia | azzerato se la provincia non è romana |
| `R(c,1)` | Legioni mobili | |
| `R(c,2)` | Legioni statiche | |
| `R(c,3)` | Cavalleria | azzerata a inizio fase entrate |
| `R(c,4)` | Ausiliari | azzerati a inizio fase entrate |
| `A(c,0)` / `A(c,1)` | Denaro / eserciti **armeni** nella provincia | |
| `A(c,2)` / `A(c,3)` | Denaro / eserciti **persiani** nella provincia | |
| `S(c,0..2)` | Buffer: trasferimenti di denaro (fase entrate), poi forze in movimento (mob/cav/aux), poi migrazioni eserciti (arm/pers) | riutilizzato in 3 contesti |
| `SS(1..15,0..1)` | Dati per il SID (jingle) | solo audio |

**Provincia romana** (L2250): `R = (mobili + statiche) > 0`. Cavalleria e ausiliari da soli **non** rendono romana una provincia.

---

## 3. Dati del gioco

### 3.1 Province, entrate, coordinate, adiacenze

Indici 0-based. Le probabilità di migrazione derivano da `DI = min(U1,U2)` con U uniformi su 0..6 (L3030, L3170) → peso dello slot k = (13−2k)/49; le ripetizioni negli slot si sommano.

| # | Provincia | Entrata | Marker (col,riga) | Adiacenti (peso migrazione /49) |
|---|---|---|---|---|
| 0 | ITALIA | 25 | 16,8 | Macedonia 20, Gallia 15, Africa 13, Illyria 1 |
| 1 | GALLIA | 25 | 11,7 | Hispania 24, Italia 9, Illyria 7, Britannia 5, Helvetia 3, Frisia 1 |
| 2 | BRITANNIA | 10 | 9,4 | Gallia 40, Frisia 5, Caledonia 3, Hibernia 1 |
| 3 | HISPANIA | 20 | 9,12 | Africa 25, Gallia 24 |
| 4 | ILLYRIA | 15 | 18,6 | Italia 13, Gallia 11, Macedonia 9, Dacia 7, Helvetia 5, Moravia 3, Moesia 1 |
| 5 | AFRICA | 15 | 16,14 | Hispania 20, Italia 13, Aegyptus 12, Phazania 4 |
| 6 | PONTUS | 20 | 28,5 | Asia 24, Orientis 12, Thracia 12, Armenia 1 |
| 7 | ASIA | 25 | 27,8 | Orientis 20, Pontus 13, Macedonia 12, Thracia 4 |
| 8 | THRACIA | 25 | 24,6 | Macedonia 24, Pontus 9, Asia 7, Dacia 5, Moesia 3, Bosporus 1 |
| 9 | MACEDONIA | 20 | 22,8 | Italia 24, Asia 12, Illyria 9, Thracia 3, Dacia 1 |
| 10 | DACIA | 15 | 21,6 | Macedonia 24, Illyria 16, Thracia 8, Moesia 1 |
| 11 | ORIENTIS | 15 | 32,8 | Aegyptus 16, Asia 13, Pontus 11, Persia 5, Armenia 3, Arabia 1 |
| 12 | AEGYPTUS | 20 | 28,15 | Africa 33, Orientis 16 |
| 13 | HIBERNIA | 10 | 6,3 | Britannia 40, Caledonia 9 |
| 14 | CALEDONIA | 10 | 7,1 | Britannia 40, Hibernia 9 |
| 15 | PHAZANIA | 10 | 15,16 | Africa 49 |
| 16 | FRISIA | 10 | 13,3 | Gallia 24, Britannia 21, Helvetia 3, Germania 1 |
| 17 | HELVETIA | 10 | 15,4 | Gallia 24, Illyria 16, Frisia 5, Moravia 3, Germania 1 |
| 18 | GERMANIA | 10 | 19,1 | Helvetia 24, Frisia 9, Moravia 7, Moesia 5, Bosporus 3, Sarmatia 1 |
| 19 | MORAVIA | 10 | 18,3 | Illyria 33, Helvetia 12, Moesia 3, Germania 1 |
| 20 | MOESIA | 10 | 21,4 | Illyria 24, Thracia 9, Dacia 7, Moravia 5, Bosporus 3, Germania 1 |
| 21 | BOSPORUS | 10 | 24,1 | Moesia 32, Thracia 13, Germania 3, Sarmatia 1 |
| 22 | SARMATIA | 10 | 29,1 | Germania 24, Bosporus 21, Persia 3, Armenia 1 |
| 23 | ARABIA | 10 | 35,10 | Orientis 40, Persia 9 |
| 24 | ARMENIA | 20 | 32,2 | Pontus 24, Orientis 21, Persia 3, Sarmatia 1 |
| 25 | PERSIA | 30 | 34,4 | Orientis 33, Armenia 12, Arabia 3, Sarmatia 1 |

Verifiche automatiche eseguite (script di estrazione): il grafo è **simmetrico** (nessun collegamento A→B senza B→A), nessuna auto-adiacenza. I primi 3 caratteri dei nomi sono univoci (necessario per l'input L2400).
Osservazioni: esistono collegamenti marittimi (Italia–Africa, Italia–Macedonia, Hispania–Africa, Asia–Macedonia, Africa–Aegyptus); i nomi "Germania", "Moesia" ecc. **non** corrispondono alla geografia storica ma alla disposizione della mappa del gioco (es. Germania a nord di Moravia/Moesia, confinante con Sarmatia). Usare sempre questa tabella, non la geografia reale.

### 3.2 Nemici iniziali

| Provincia | Nemico | Quantità | Fonte |
|---|---|---|---|
| Hibernia | SCOTI | 50 tribù | L86, L9200 (`T(13+C,C)`) |
| Caledonia | PICTI | 50 | |
| Phazania | BERBERI | 50 | |
| Frisia | SAXONES | 100 | |
| Helvetia | ALLEMANI | 150 | |
| Germania | VANDALI | 300 | |
| Moravia | BURGUNDII | 150 | |
| Moesia | VISIGOTHI | 200 | |
| Bosporus | OSTRAGOTHI | 200 | |
| Sarmatia | HUNNI | 300 | |
| Arabia | ARABI | 50 | |
| Armenia | ARMENII | 5 eserciti | L92 `A(24,1)=5` |
| Persia | PERSII | 15 eserciti | L92 `A(25,3)=15` |

Denaro nemico iniziale: 0.

### 3.3 Forze romane iniziali

L91: per le province 0–12, `R(c,1) = INT(I(c)/3)` legioni mobili; nient'altro (statiche, cav, aux, denaro = 0).

### 3.4 Verifica con lo screenshot "Status of Roman provinces, turn 1" — CONFERMATA

| Provincia | Money | Mob | Stat | Calcolo |
|---|---|---|---|---|
| Italia, Gallia, Asia, Thracia | 25 | 8 | 0 | INT(25/3)=8 ✓ |
| Hispania, Pontus, Macedonia, Aegyptus | 20 | 6 | 0 | ✓ |
| Illyria, Africa, Dacia, Orientis | 15 | 5 | 0 | ✓ |
| Britannia | 10 | 3 | 0 | ✓ |

Nel turno 1 la colonna MONEY mostra `I(c)` (L4345 `IF YR=395 THEN XI=I(II)`); nei turni successivi mostra il **risparmio** `R(c,0)`, non l'entrata prevista.

---

## 4. Flusso di un turno (L200–L300)

```
per YR = 395, 400, …, 450:
  1. Schermata "STATUS OF ROMAN PROVINCES" (L4300) — 2 pagine
  2. Mappa + "THE YEAR IS nnnn" (L1900)
  3. FASE ENTRATE: per L = 0..25 → L1400   (include IA eserciti e crescita tribù della provincia L)
  4. "MOVEMENT PHASE"; i trasferimenti di denaro S(c,0) confluiscono in R(c,0) (L230)
  5. FASE MOVIMENTO: per L = 0..25 → L2700 (include migrazione tribù dalla provincia L)
  6. "COMBAT PHASE" → L3100: arrivano le forze in movimento, poi migrano gli eserciti nemici
  7. FASE COMBATTIMENTO: per L = 0..25 → L3500 (schermata testo)
  8. Se nessuna provincia ha mob+stat+cav+aux > 0 → fine anticipata (L270)
Fine → valutazione (L410–L570), "TO PLAY AGAIN PRESS ANY KEY" → RUN
```

**Importante per la UI:** le fasi sono sequenziali per provincia e mescolano decisioni del giocatore ed eventi casuali (crescita/migrazione) nell'ordine 0..25. Nel movimento il giocatore vede in ogni provincia lo stato *dopo* le migrazioni delle province con indice minore. La UI moderna deve preservare questo ordine.

---

## 5. Regole dettagliate

### 5.1 Fase entrate — provincia romana (L1400–L1690)

Ordine esatto:

1. `R(L,3)=R(L,4)=0` — cavalleria e ausiliari sciolti (L1420). Avviene per tutte le province.
2. Se la provincia non è romana: `R(L,0)=0` (**il risparmio va perso**) e si salta all'IA nemica (L1430).
3. Entrata (L1450–L1465):
   ```
   TT = somma tribù nella provincia
   IX = INT( (I − TT/5) × (mob+stat) / (mob+stat+armeni+persiani) )
   IX = max(IX, 0) + risparmio R(L,0)
   ```
   Ogni 5 tribù tolgono 1 di entrata; la parte residua è divisa pro quota con gli eserciti nemici presenti.
   Verifica screenshot: Italia turno 1 → INT(25×8/8)=25 ✓.
4. **Conversione mobili→statiche** (solo se mob>0; L1480–L1510): input BI. Rifiutato se `BI×2 > IX` ("NOT ENOUGH MONEY") o `BI > mob`. Applicazione: `mob−=BI; stat+=BI; IX−=BI` (**costa 1**, non 2: vedi §7 Q-02).
5. **Mantenimento automatico** (L1520–L1535), senza messaggi:
   - statiche: `IX −= stat`; se IX<0 si sciolgono statiche per la differenza, IX=0;
   - mobili: se `mob×3 > IX` allora `mob = INT(IX/3)` (scioglimento silenzioso); `IX −= mob×3`.
6. **Nuova legione mobile** (L1550–L1564): solo se IX≥5, domanda Y/N, costo 5, max 1. Non paga mantenimento in questo turno.
7. **Cavalleria** (L1570): offerta solo se IX≥4 e mob>2. Input B; rifiutato se `B×4 > IX` o `B > mob/3`. `R(L,3)=B`.
8. **Ausiliari** (L1580): offerti solo se IX≥3 e mob>1. Rifiutato se `B×3 > IX` o `B > mob/2`. `R(L,4)=B`.
   (I limiti cav/aux sono indipendenti e calcolati sulle mobili *dopo* l'eventuale reclutamento del punto 6.)
9. **Trasferimento di denaro** (L1590–L1650): solo se IX≥1 e almeno un adiacente è romano. Ciclo: importo B (B<1 → fine), destinazione adiacente (3 lettere), deve essere romana ("THAT PROVINCE IS NOT ROMAN!"). `S(dest,0)+=B`. Il denaro arriva in `R(dest,0)` all'inizio della fase movimento → **utilizzabile solo dal turno successivo**.
10. Risparmio: `R(L,0)=IX` (L1660).
11. IA eserciti nemici della provincia (L2100) e crescita tribù (L2200), vedi §5.2.

Esempio derivato (turno 1, Italia, nessuna azione): 25 − 8×3 = **1** di risparmio. Il mantenimento assorbe quasi tutta l'entrata iniziale: nel turno 1 non si può reclutare senza convertire legioni.

### 5.2 IA nemica in fase entrate (per ogni provincia L, dopo la parte romana)

**Eserciti (L2100–L2190)**, per Armeni (A1, denaro A0) e Persiani (A3, denaro A2):

```
se eserciti < 1: denaro_impero(L) = IX   ← anomalia, vedi B-03
altrimenti:
  IX = INT( (I − TT/5) × eserciti / (mob+stat+A1+A3) ) + denaro_impero(L)
  mantiene gli eserciti esistenti a 2 l'uno finché IX ≥ 2
  ne recluta di nuovi a 3 l'uno finché IX ≥ 3 (nessun limite)
  denaro_impero(L) = IX
```

Esempi: Persia 15 eserciti, entrata 30 → 30 → mantiene 15, stabile. Armenia 5 eserciti, entrata 20 → mantiene 5 (10), recluta 3 (9), resta 1 → 8 eserciti.

**Crescita tribù (L2200–L2220)**: per ogni popolo presente (T≥1): `T = INT(T × (RND×20+95)/100)` → fattore 0,95–1,15. Avviene in **tutte** le province, romane incluse.

### 5.3 Fase movimento (L2700–L2820, L3000)

Per ogni provincia L in ordine 0..25:

- Se non ha mobili/cav/aux → solo migrazione tribù (L3000).
- Altrimenti chiede quante **mobili**, poi **cavalleria**, poi **ausiliari** muovere (le statiche non si muovono mai), poi la destinazione (adiacente, 3 lettere, **qualsiasi proprietario**: si può entrare in province barbariche e conquistarle). Rifiuto se la quantità supera il disponibile ("YOU DO NOT HAVE THAT MANY …") o se la destinazione non è adiacente ("DESTINATION TOO FAR", poi si richiedono le quantità).
- Le forze vanno nel buffer S e arrivano solo all'inizio della fase combattimento → **niente movimenti a catena** nello stesso turno.
- Il ciclo si ripete finché il giocatore risponde 0/0/0 o non restano forze mobili; poi migrazione tribù da L.

**Migrazione tribù (L3000)**: per ogni popolo nella provincia L: se L **non è romana** e T≥30, sposta `INT((T−30)/2)` tribù verso uno slot di adiacenza casuale (peso (13−2k)/49). Dalle province romane le tribù non migrano mai. Le tribù arrivate in una provincia con indice maggiore possono migrare ancora nello stesso turno.

### 5.4 Inizio fase combattimento (L3100–L3210)

1. Le forze in movimento si aggiungono alla destinazione.
2. **Migrazione eserciti**: per ogni provincia non romana (stato dopo i movimenti) e per ciascun impero con ≥2 eserciti, **1** esercito si sposta su uno slot adiacente casuale (stesso peso). Applicato in blocco.

### 5.5 Combattimento (L3500–L3820), per ogni provincia L in ordine 0..25

1. **Forza d'attacco romana**: `RA = (mob + 2×cav + aux) × 5`. Le statiche non attaccano (ma assorbono perdite).
2. Se RA≥1: schermata "COMBAT PHASE" con le forze romane e l'elenco dei nemici ("FOE / NUMBERS REPORTED"). Se nessun nemico: "NONE" e **fine della provincia** (anche la parte 3–5 viene saltata, ininfluente perché non ci sono nemici). Se un solo nemico l'attacco è automatico ("ATTACKING"), altrimenti "WHICH WILL YOU ATTACK" (prefisso del nome; vedi Q-05). Non è possibile rinunciare all'attacco.
3. **Attacco romano**: `RA = RND × RA` (non intero).
   - contro una tribù: `T −= RA` (minimo 0) → **valore frazionario**;
   - contro un impero: `perdite = INT(RA/2)` eserciti.
4. **Contrattacco eserciti** (anche se i Romani non hanno attaccato), prima Armeni poi Persiani:
   - `RA = eserciti`; se >1, `RA = RND × eserciti`;
   - se ci sono Romani (mob/stat/cav/aux): routine perdite L3900 (sotto);
   - il residuo colpisce gli eserciti **dell'altro impero** nella provincia (1 esercito ogni 2 punti, L4100);
   - il residuo finale si somma alle perdite tribali `TL` (1:1).
   (Comportamento alterato da B-01 quando le legioni mobili si esauriscono.)
5. **Contrattacco tribù** (se tribù totali TT≥1): `RA = RND × INT(TT/2)`; perdite romane (L3900); residuo contro eserciti armeni poi persiani (L4100); `TL += INT(residuo / (RND×7+8))`; poi ogni popolo è scalato `T = INT(T × (TT−TL)/TT)`.
6. Se c'è stato attacco romano: schermata "RESULTS OF COMBAT" (stesso layout del punto 2, più "<FOE> HAVE BEEN WIPED OUT." se il bersaglio è scomparso).

**Routine perdite romane (L3900)**: ogni perdita costa 2 punti di attacco nemico. Ordine di eliminazione: mobili → statiche → cavalleria → ausiliari. Particolarità: la **prima** perdita viene inflitta anche con RA<2 (anche RA≈0), purché la categoria raggiunta abbia unità (vedi Q-06). Il residuo negativo è portato a 0.

Scala dei valori: 1 legione mobile = 5 punti di attacco; 1 cavalleria = 10; 1 esercito nemico = 2 punti di "vita" e ≤1 punto d'attacco; 1 tribù = 1 punto di vita e ½ punto d'attacco massimo.

### 5.6 Valori frazionari

Le tribù possono restare frazionarie dopo l'attacco romano se `TT<1` (lo scaling INT al punto 5 non viene eseguito). Verranno troncate nella crescita del turno successivo (`INT`). Una provincia con 0,4 tribù risulta **contesa** nella valutazione finale. Il C64 usa float a 5 byte (≈9 cifre); il nuovo motore userà double: possibili differenze solo in casi limite di arrotondamento → documentate, non riproducibili senza l'originale.

### 5.7 Fine partita (L270, L410–L570) — formula ricostruita

- Fine anticipata se tutte le province hanno mob+stat+cav+aux = 0.
- Per ogni provincia **romana** (mob+stat>0):
  - nessuna tribù e nessun esercito → "completamente romana": `RA += I(c)`;
  - altrimenti "contesa": `RA += I(c)/2`.
- Province non romane: 0.

| RA | Esito |
|---|---|
| < 100 | STRATEGIC DEFEAT |
| 100–119 | PARTIAL DEFEAT |
| 120–139 | HISTORIC RESULT |
| 140–159 | PARTIAL SUCCESS |
| ≥ 160 | STRATEGIC VICTORY |

Con valori x,5 le condizioni sovrapposte fanno vincere l'ultima assegnazione: 99,5 → PARTIAL DEFEAT, 119,5 → HISTORIC RESULT, 139,5 → PARTIAL SUCCESS, 159,5 → STRATEGIC VICTORY (cioè ,5 arrotonda per eccesso).
Riferimenti: le 13 province iniziali valgono 250 (tutte complete); il massimo teorico, conquistando tutto, è 410.

### 5.8 Input

- Routine L25000: accetta solo 0–9 e A–Z, massimo ~21 caratteri, DEL per correggere.
- Numeri: `VAL(RIGHT$(input,2))` → **contano solo le ultime 2 cifre** ("123" = 23; "1A" = 0). Massimo 99 per singolo input.
- Province: primi 3 caratteri. Nemici: prefisso di lunghezza qualsiasi.
- Domande Y/N (nuova legione): solo tasti Y o N.

### 5.9 Consumo del generatore casuale (ordine)

Utile per test deterministici con seed:

1. Entrate, provincia L: 1 RND per ogni popolo presente (crescita).
2. Movimento, provincia L non romana: 2 RND per ogni popolo con T≥30 (migrazione).
3. Inizio combattimento: 2 RND per ogni impero con ≥2 eserciti in provincia non romana.
4. Combattimento, provincia L: 1 RND attacco romano (se avviene); 1 RND per impero presente con >1 esercito; se ci sono tribù: 1 RND attacco + 1 RND attrito.

L'originale usa `RND(1)` senza reinizializzazione: la sequenza dipende solo dal numero di chiamate. Senza emulatore non la riprodurremo bit-a-bit; il motore userà un PRNG con seed.

---

## 6. Tabella delle regole

| ID | Regola | Fonte | Stato |
|---|---|---|---|
| R-01 | 12 turni, 395–450 passo 5; tre fasi entrate→movimento→combattimento | L200, R1:154–175 | CONFERMATA |
| R-02 | 26 province, nomi e indici | L9000–9015 | CONFERMATA (screenshot status) |
| R-03 | Entrate base | L9100–9110 | CONFERMATA (province 0–12); PROBABILE (13–25) |
| R-04 | Legioni mobili iniziali = INT(entrata/3) | L91 | CONFERMATA |
| R-05 | Adiacenze (tabella §3.1), simmetriche | L9060–9085 | PROBABILE |
| R-06 | Nemici iniziali (§3.2) | L86, L92, L9200 | PROBABILE |
| R-07 | Provincia romana ⇔ mob+stat > 0 | L2250 | PROBABILE |
| R-08 | Formula entrate con riduzione TT/5 e quota eserciti | L1455 | CONFERMATA (Italia t.1) per il caso senza nemici |
| R-09 | Risparmio perso se la provincia non è romana | L1430 | PROBABILE |
| R-10 | Ordine prompt: conversione → (mantenimento) → legione → cav → aux → denaro | L1475–L1650 | CONFERMATA (primo prompt) / PROBABILE (resto) |
| R-11 | Conversione: richiede 2×n, ne spende 1×n + mantenimento statiche nello stesso turno | L1490–L1520 | PROBABILE (Q-02) |
| R-12 | Mantenimento statiche 1, mobili 3, scioglimento automatico silenzioso | L1520–L1535 | PROBABILE |
| R-13 | Max 1 legione mobile per provincia per turno, costo 5 | L1550–L1564 | CONFERMATA (istruzioni) |
| R-14 | Cavalleria: costo 4, offerta se mob>2, max mob/3 | L1570, L2000–L2050 | CONFERMATA (istruzioni) |
| R-15 | Ausiliari: costo 3, offerti se mob>1, max mob/2 | L1580 | CONFERMATA (istruzioni) |
| R-16 | Cav/aux sciolti all'inizio della fase entrate successiva | L1420 | CONFERMATA (istruzioni "end of each turn": equivalente) |
| R-17 | Trasferimento denaro solo verso adiacente romana, disponibile il turno dopo | L1590–L1650, L230 | PROBABILE |
| R-18 | IA eserciti: mantenimento 2, reclutamento 3, quota dell'entrata | L2100–L2190 | PROBABILE |
| R-19 | Crescita tribù ×(0,95–1,15) ogni turno | L2214 | PROBABILE |
| R-20 | Movimento: mob/cav/aux verso adiacente qualsiasi; statiche immobili; arrivo a inizio combattimento | L2700–L2820, L3100 | CONFERMATA (istruzioni) / PROBABILE (dettagli) |
| R-21 | Migrazione tribù: solo da non romane, T≥30, sposta INT((T−30)/2) | L3000–L3050 | PROBABILE |
| R-22 | Migrazione eserciti: 1 per impero da non romane con ≥2 | L3150–L3200 | PROBABILE |
| R-23 | Attacco romano (mob+2cav+aux)×5×RND contro **un** nemico per provincia | L3500–L3675 | CONFERMATA (istruzioni) / PROBABILE (formula) |
| R-24 | Contrattacco eserciti e tribù, perdite romane 1 ogni 2 punti, ordine mob→stat→cav→aux | L3680–L3790, L3900 | PROBABILE |
| R-25 | Valutazione finale e soglie (§5.7) | L420–L570 | PROBABILE |
| R-26 | Fine anticipata senza forze romane | L270 | PROBABILE |
| R-27 | Input numerico: ultime 2 cifre | L1482, L2020, L2920 | PROBABILE |

---

## 7. Bug, anomalie e dubbi

Politica iniziale: riprodurre, documentare, chiedere all'utente prima di correggere. **Le decisioni prese sono in §7.1.**

| ID | Descrizione | Righe | Impatto | Proposta |
|---|---|---|---|---|
| **B-01** | Nel contrattacco degli eserciti (`FOR II=1 TO 3 STEP 2`), la routine perdite L3900 **riusa la variabile di ciclo `II`** e la lascia a 1 se restano legioni mobili, altrimenti a 2..5. Effetti:<br>• **Persiani con legioni mobili superstiti** (caso comune): dopo L3900 `II=1` → `Z=3` (il residuo colpisce i Persiani stessi, di solito 0) → `NEXT` riporta `II` a 3 → **i Persiani attaccano di nuovo**, in ciclo, finché le legioni mobili della provincia sono **tutte** eliminate (ogni giro ne uccide almeno una, Q-06) o i Persiani sono a 0. In pratica, un solo esercito persiano sopravvissuto all'attacco romano annienta tutte le mobili della provincia.<br>• Armeni: se restano mobili, comportamento previsto (Z=3, poi turno dei Persiani).<br>• II=2 → `Z=2`: il residuo riduce il **denaro persiano**; il ciclo termina (**i Persiani non contrattaccano** se erano gli Armeni ad attaccare).<br>• II=3 → `Z=1`: colpisce gli Armeni; il ciclo termina.<br>• II=4 → `Z=0`: riduce il **denaro armeno**; il ciclo termina.<br>• II=5 (tutte le unità romane eliminate con residuo ≥2) → `A(L,-1)` → **?BAD SUBSCRIPT ERROR: il gioco originale si interrompe**. Possibile soprattutto con il ciclo persiano su presidi piccoli. | L3680–L3720, L3900, L4100 | **Alto** (fronte orientale: i Persiani migrano in Orientis già dal turno 1 con probabilità alta) | DA VERIFICARE nell'originale se possibile. Proposta: riprodurre tutti i casi tranne il crash; per il caso II=5 serve una decisione — **domanda D-1** |
| B-02 | Fase entrate di province **non romane**: `TT` non viene ricalcolato (si salta L1450) → l'IA degli eserciti usa le tribù della provincia elaborata in precedenza. | L1430→L2130 | Medio (reddito eserciti) | Riprodurre (deterministico) |
| B-03 | Se un impero non ha eserciti nella provincia, il suo denaro lì viene sovrascritto con `IX` (denaro romano residuo o valore stantio). Se poi vi migrano eserciti, ereditano quel denaro. | L2120→L2190 | Basso-medio | Riprodurre |
| B-04 | `TL` può superare `TT` (residuo degli eserciti alto vs poche tribù) → fattore negativo → **tribù negative**. | L3710, L3780–L3790 | Basso (raro) | Riprodurre + test; segnalare in UI se accade |
| B-05 | Evidenziazione destinazioni: usa `GI` invece di `G`, `J=N(L,0)` senza −1, valore `R` stantio. | L2430–L2450 | Solo grafico | Ignorare (la UI moderna evidenzia correttamente) |
| B-06 | Schermata status: la provincia 13 (Hibernia) è inclusa in entrambe le pagine; se romana appare due volte. | L4305–L4365 | Solo grafico | Ignorare |
| B-07 | L3000 chiama `GOSUB 2250` due volte. | L3000 | Nessuno | — |
| Q-01 | Soglie finali con valori x,5: vince l'ultima condizione (§5.7). | L530–L570 | Basso | Riprodurre |
| Q-02 | Conversione: controllo su 2×n, ma spesa di 1×n; il secondo punto è il mantenimento delle statiche nello stesso turno. Totale coerente con le istruzioni ("2 to convert") **ma** la legione convertita non paga i 3 del mantenimento mobile. | L1490–L1520 | Medio (economia) | Riprodurre |
| Q-03 | Il mantenimento scioglie unità senza alcun messaggio. | L1520–L1535 | UX | Mantenere la regola, **mostrare** lo scioglimento nel log (miglioramento di presentazione) |
| Q-04 | "Input ultime 2 cifre": nella UI moderna con campi numerici non serve; i limiti reali (≤ disponibile/denaro) restano. Il massimo 99 è irrilevante in pratica. | L25000 | Basso | Non riprodurre l'artefatto di input (decisione di UI, da confermare) |
| Q-05 | Bersaglio del combattimento: un input vuoto corrisponde al prefisso di ogni nome → viene scelto l'**ultimo** nemico in elenco. | L3570–L3620 | Basso | La UI offrirà una scelta esplicita |
| Q-06 | Ogni contrattacco elimina almeno 1 unità romana anche con forza ≈0 (salvo il caso in cui la categoria successiva sia vuota). | L3900–L3960 | Medio (logoramento costante) | Riprodurre |
| Q-07 | Screenshot anno 395: è visibile un solo marker (Italia), mentre L1910 marca tutte le province romane. In modalità bitmap il "carattere" stampato nella zona mappa cambia i colori della cella 8×8, quindi la resa dipende dal codice schermo. Probabile effetto di cattura o di palette. | L1900–L1920, L2500 | Solo grafico | La UI moderna mostrerà tutte le province romane; da verificare se possibile |

### 7.1 Decisioni sulle anomalie (utente, 2026-10-18)

Criterio stabilito dall'utente: **un malfunzionamento va corretto; se però contribuisce alla difficoltà del gioco, diventa una regola esplicita** e viene presentato come tale al giocatore. La parte del contrattacco è considerata difficoltà propria del gioco.

| ID | Classificazione | Comportamento adottato nel remake |
|---|---|---|
| B-01a — attacco persiano ripetuto | **Difficoltà → regola R-28 "Assalto persiano"** | Se dopo l'attacco romano restano eserciti persiani in una provincia con legioni mobili, i Persiani contrattaccano a ondate: ogni ondata ha forza `RND × eserciti` (1 se c'è un solo esercito) e infligge le perdite normali (R-24, R-29). Le ondate continuano finché le legioni mobili sono **tutte** eliminate o i Persiani sono a 0, più **un colpo finale** sul resto del presidio. Formalmente, come nell'originale: un'ondata si ripete se è iniziata con legioni mobili presenti e la sua forza è stata assorbita dalle mobili (cioè non è "traboccata" su altre categorie con forza residua ≥ 2). Se l'ondata che elimina l'ultima mobile ha ancora forza ≥ 2, la forza prosegue su statiche → cavalleria → ausiliari e l'assalto termina. Altrimenti parte un'ultima ondata completa, che colpisce le altre unità (con la perdita minima R-29) e chiude l'assalto. Se non restano unità romane, l'ultima ondata scarica la sua forza sull'altro impero e sulle tribù. Conseguenza strategica, da spiegare al giocatore: **un esercito persiano non distrutto annienta le legioni mobili della provincia.** |
| B-01b — residuo che colpisce il denaro (Z=0, Z=2) | Malfunzionamento → **corretto** | Il residuo di un contrattacco colpisce sempre gli eserciti **dell'altro impero** (intento di L3710: `Z = 4 − II` con il valore originale del ciclo), poi passa alle perdite tribali. |
| B-01c — Persiani che saltano il contrattacco dopo gli Armeni | Malfunzionamento (favorisce il giocatore in modo casuale) → **corretto** | Armeni e Persiani contrattaccano sempre entrambi, in quest'ordine. Gli Armeni attaccano una volta sola; i Persiani seguono R-28 (se non restano mobili, attaccano una sola volta). |
| B-01d — crash `?BAD SUBSCRIPT` | Malfunzionamento → **corretto** | Presidio eliminato con forza residua: il residuo va all'altro impero e poi alle tribù, come negli altri casi. |
| Q-06 — almeno 1 perdita per contrattacco | **Difficoltà → regola R-29 "Logoramento"** | Ogni contrattacco nemico (esercito o tribù) contro una provincia con unità romane elimina almeno 1 unità, anche se la sua forza è < 2. Correzione dell'incoerenza originale: la perdita minima colpisce sempre la prima categoria non vuota nell'ordine mob → stat → cav → aux (nell'originale, in un caso particolare, veniva saltata). |
| B-02 — `TT` stantio per gli eserciti in province non romane | Malfunzionamento → **corretto** | Il reddito degli eserciti usa sempre le tribù della provincia stessa. |
| B-03 — denaro dell'impero sovrascritto dove non ha eserciti | Malfunzionamento → **corretto** | Dove un impero non ha eserciti, il suo denaro in quella provincia non cambia. |
| B-04 — tribù negative | Malfunzionamento → **corretto** | Le perdite tribali sono limitate al totale presente (minimo 0 per popolo). |
| §5.6 — tribù frazionarie residue (< 1 in totale) | Malfunzionamento → **corretto** | Il combattimento usa i valori frazionari durante la risoluzione (fedeltà dei calcoli), ma a fine combattimento **ogni popolo viene sempre troncato a intero** (anche quando TT<1). Niente province "contese" da 0,4 tribù. |
| B-08 — debito degli eserciti (quota di entrata negativa non portata a 0, a differenza dei Romani L1460) | Malfunzionamento → **corretto** | La quota di entrata degli eserciti è limitata a ≥ 0 prima di aggiungere il denaro. Necessario insieme a FIX B-02: con le tribù corrette, gli eserciti in terre barbariche altrimenti accumulerebbero debiti senza fine. |
| B-05, B-06, B-07, Q-07 | Grafici / ininfluenti | Non pertinenti: interfaccia nuova. |
| Q-01 — soglie con punteggio x,5 | Non è un malfunzionamento | Regola esplicita: il punteggio finale si arrotonda per eccesso a ,5, con le soglie 100/120/140/160 (risultato identico all'originale). |
| Q-02 — costo di conversione | Coerente con le istruzioni | Invariato: richiede 2×n, spende n + mantenimento statiche nello stesso turno; la legione convertita non paga più i 3 da mobile. |
| Q-03 — scioglimenti silenziosi | Regola invariata | Gli scioglimenti per mancanza di fondi restano automatici, ma vengono **mostrati** nel riepilogo e nel registro eventi. |
| Q-04 — input ultime 2 cifre | Artefatto della tastiera → **eliminato** | Campi numerici con limiti reali (disponibilità, denaro, rapporti cav/aux). |
| Q-05 — input vuoto sceglie l'ultimo nemico | Artefatto → **eliminato** | Scelta esplicita del bersaglio; con un solo nemico l'attacco resta automatico. |

Implementazione: ogni correzione resterà isolata in una funzione con commento `// FIX B-xx` o `// RULE R-xx`. Così ogni scelta è tracciabile e, se in futuro servisse, reversibile singolarmente.

Nuove voci della tabella regole:

| ID | Regola | Fonte | Stato |
|---|---|---|---|
| R-28 | Assalto persiano (vedi sopra) | Derivata da B-01 (L3680–L3720, L3900) | DECISIONE DI DESIGN (comportamento originale emergente, formalizzato) |
| R-30 | Ogni provincia può reclutare anche una legione statica per turno (4 monete), senza toglierla alle mobili. La conversione da mobile a statica (2 monete, L2410 circa) resta come comando a parte. Nell'originale le statiche nascono solo per conversione | Richiesta dell'utente, 30 dicembre 2026 | DECISIONE DI DESIGN (tutte le modalità) |
| R-31 | Modalità Comandante: chi entra da fuori in una provincia non romana trova i nemici chiusi in un fortino, finché non li vince o non ha lì una legione statica (`besieging` in src/core/state.ts) | Richiesta dell'utente, 30 dicembre 2026 | DECISIONE DI DESIGN |
| R-32 | Modalità Comandante: chi sta per entrare in una provincia romana senza nemici in guerra può essere affrontato in campo aperto (`src/core/intercept.ts`). Escono solo mobili, cavalleria e ausiliari; resta di guardia almeno una legione. Una sconfitta o un pareggio non fanno perdere la provincia, ma i nemici entrano: da allora ci si può solo difendere. Dopo una sconfitta (non un pareggio) i nemici attaccano il forte nello stesso turno con probabilità pari alla parte delle loro forze ancora in piedi. Nell'originale non esiste | Richiesta dell'utente, 30 dicembre 2026 | DECISIONE DI DESIGN |
| R-33 | Partite storiche: Bosporus, Helvetia, Armenia, Moesia, Caledonia, Frisia e Hibernia si possono conquistare (`src/data/conquests.ts`, `src/core/conquest.ts`). All'arrivo delle legioni il popolo lascia una guarnigione e si ritira oltre confine; finché Roma tiene la terra, le orde che vengono da lì la colpiscono al posto delle province dietro; chi è stato cacciato prova a tornare. Le tre terre del nord rendono 4-5 invece di 10 | Richiesta dell'utente, 30 dicembre 2026, da `docs/nuove-conquiste.md` | DECISIONE DI DESIGN |
| R-34 | Fine partita, "La storia che hai scritto" (`src/core/scenario.ts`): solo racconto, non cambia punteggio, anno ed esito. `theend.html` ne fa un filmato: dentro ogni pezzo le province cadono dalla più debole alla più forte, ognuna con la sua quota di anni (`fallsOf`), e Costantinopoli per ultima. Le province occidentali confinanti formano un pezzo; ognuna porta gli anni di `durata-impero.md` (Italia 26: da sola, con le legioni consuete, cade nel 476), metà se contesa, per il rapporto fra le sue legioni e quelle consuete (una ogni 2 di entrata), da 0,5 a 2. L’Oriente arriva al 1453 se restano Thracia e Asia, altrimenti si stima allo stesso modo. Il peso delle legioni è una scelta di progetto, non viene dai documenti. | decisione di progetto | decisione di progetto |
| R-35 | Modalità Comandante: se i nemici sfondano il portone di una città romana e la provincia resta romana, la sua prossima entrata cala di 1 denaro (`REPAIRS` in `src/core/economy.ts`, `ProvinceState.repairs`), mai sotto zero. Una volta per portone, non per i tratti di mura né per il fortino dei barbari. | decisione di progetto, chiesta dall’utente | decisione di progetto |
| R-36 | Partite storiche (solo Comandante) fino al 476: 17 turni, l’ultimo (475) mostrato come 476 (`lastYear`, `shownYear` in `src/core/state.ts`). Se a fine turno l’Italia non ha legioni cade l’Occidente e la partita finisce (`italyLost`). La data dopo il 476 viene da `fallOfWest` (`src/core/victory.ts`), coi pesi di `docs/the-fall-of-rome-2027-gemini.md`, sezione 4a. Classico e moderno restano a 12 turni. Le partite storiche già finite nel 450 conservano il loro risultato; quelle in corso proseguono fino al 476. | decisione dell’utente | decisione dell’utente |
| R-29 | Logoramento: ogni contrattacco elimina almeno 1 unità romana | Derivata da L3900–L3960 | DECISIONE DI DESIGN |

---

## 8. Indicazioni per l'implementazione (derivate dall'analisi)

- **Motore a passi**: il turno è una sequenza di "prompt" provincia per provincia. Il motore dovrebbe esporre una macchina a stati (prossima decisione richiesta + azioni valide), così che UI e test guidino la partita con le stesse chiamate e l'ordine casuale resti quello originale.
- **Separare** risoluzione del combattimento (deterministica dato il PRNG) da presentazione: il risultato di L3500 produce un "battle report" (forze iniziali, bersaglio, danni, perdite per categoria) che le modalità classica e animata consumano.
- **Log eventi** con: entrate, scioglimenti per mantenimento (Q-03), reclutamenti, trasferimenti, migrazioni visibili, combattimenti e perdite.
- **Mappa**: ridisegnata in SVG originale, sulla base dei confini visibili nello screenshot e delle coordinate marker; non incorporare la bitmap originale.

## 8bis. Motore implementato (Milestone 2) e scelte progettuali

- **Flusso a cursore** (`src/core/engine.ts`): lo stato contiene fase e provincia corrente. Le funzioni `submitIncome`, `submitMovement` e `submitCombatTarget` applicano una decisione e poi eseguono in automatico tutti i passi senza input (province non romane, province senza forze mobili, combattimenti con un solo nemico) fino alla decisione successiva. L'ordine degli eventi casuali è quello originale.
- **Decisioni per provincia in blocco**: nell'originale i prompt di una provincia (conversione, legione, cavalleria, ausiliari, trasferimenti) sono sequenziali, ma nessun evento casuale avviene fra di essi. Il motore li riceve quindi come un unico oggetto. `evaluateIncome` restituisce i valori intermedi, così che l'interfaccia possa guidare il giocatore passo per passo. Lo stesso vale per gli ordini di movimento.
- **Eventi**: il motore produce eventi (`src/core/events.ts`) per il registro e un `BattleReport` per ogni combattimento, con forze prima e dopo, attacco romano, ondate di contrattacco e perdite. La presentazione classica e quella animata leggeranno solo questo report.
- **Combattimento anche senza Romani**: come nell'originale, la fase di combattimento si svolge in tutte le 26 province. Eserciti e tribù si danneggiano a vicenda e le tribù isolate subiscono un logoramento (fino a ~6% per turno). L'interfaccia mostrerà solo le battaglie che coinvolgono i Romani.
- **Generatore casuale**: mulberry32, con lo stato salvato in `GameState.rngState`. Salvataggio e caricamento preservano la sequenza (test TC-F3).

### Verifica statistica (`npm run simulate`, 300 partite per strategia)

| Strategia | Punteggio medio | Esiti | Province iniziali perse più spesso |
|---|---|---|---|
| Passiva (non spende, non muove, attacca il primo nemico) | 39 | 97% sconfitta strategica, 11% fine anticipata | Gallia, Britannia, Illyria, Orientis 100% |
| Presidio (converte metà delle mobili, recluta il massimo) | 58 | 96% sconfitta strategica | Gallia, Britannia, Illyria, Orientis 100%; Aegyptus 3% |

Osservazioni:
- Il motore completa 600 partite senza errori né cicli infiniti.
- L'Occidente cade sempre e l'Egitto quasi mai. Il comportamento è coerente con il consiglio originale ("i Romani trovarono quasi impossibile proteggere le province dell'Occidente").
- **Il gioco ricostruito è molto difficile.** Una tribù vale 1 punto di vita e fino a ½ punto d'attacco; una legione infligge in media 2,5 danni per turno ma muore ogni 2 punti subiti. Per esempio, 60 tribù in una provincia eliminano in media circa 7 unità romane per turno. Questo deriva direttamente dalle righe L3500–L3790, non dalle correzioni.
- **DA VERIFICARE**: non avendo l'originale, non è possibile confermare che la difficoltà percepita coincida. Le strategie simulate sono volutamente ingenue: uno strumento di strategia migliore (concentrare le forze, abbandonare l'Occidente) è previsto nella verifica di fedeltà (M4).

## 8ter. Mappa ricostruita (Milestone 3)

- **Calibrazione** sullo screenshot 1029×697: 1 pixel C64 = 4×4 pixel dello screenshot. Il pixel C64 (X,Y) è centrato in (−143,5 + 4X + 2, 16,5 + 4Y + 2). Verificata su due riferimenti indipendenti: il marker dell'Italia nella cella di testo (16,8) di L9020, e la scritta "THE YEAR IS" alla colonna 12, riga 18 di L1900. La zona visibile della mappa va dalla colonna C64 40 alla 287 e dalla riga 0 alla 138.
- **Procedura** (`tools/build-map.ts`):
  1. classificazione terra/mare di ogni pixel C64;
  2. componenti connesse della terra, separate dalle linee di confine di 1 pixel;
  3. ogni marker di L9020–9030 rivendica la componente che copre di più la sua cella 8×8;
  4. le componenti con più marker vengono divise per vicinanza;
  5. le isolette senza marker vanno alla provincia più vicina;
  6. le linee di confine vengono restituite alla terra.
- **Riscontri**: 9 collegamenti del gioco non hanno contatto via terra sulla mappa (Italia–Africa, Gallia–Britannia, Britannia–Frisia, Britannia–Hibernia, Hispania–Africa, Asia–Macedonia, Hibernia–Caledonia, Germania–Sarmatia, Bosporus–Sarmatia). Sono collegamenti marittimi o attraverso terre neutre, disegnati come rotte tratteggiate. Un solo contatto sulla mappa non è un collegamento di gioco (Aegyptus–Arabia): è solo grafico. Confini deboli divisi per vicinanza: Thracia/Macedonia e Frisia/Helvetia.
- **Diritti**: la griglia deriva dalla bitmap originale (file EUROPA) → vedi README, sezione Copyright.

## 9. Prossimi passi (resto della Milestone 1)

- [x] `docs/rules-reference.md`: regole in linguaggio da giocatore (sprint 2).
- [x] `docs/test-cases.md`: 39 casi calcolati a mano (sprint 2).
- [x] Simulazione manuale del turno 1 (TC-B2, TC-B9, TC-C5, TC-D3): validata la lettura delle routine di entrate, IA, migrazione e combattimento. Emersi B-08 e il "colpo finale" di R-28.
- [x] Decisioni utente D-1…D-3 → risolte con il criterio di §7.1.
- [ ] `docs/rules-reference.md` deve spiegare in chiaro R-28 e R-29: sono regole che il giocatore deve conoscere.
