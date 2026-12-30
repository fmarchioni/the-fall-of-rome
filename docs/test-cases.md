# Casi di test calcolati dal listato

Ogni caso è calcolato a mano dalle routine originali (righe `Lnnnn` di FALROME) con le correzioni e le regole decise in [original-game-analysis.md §7.1](original-game-analysis.md).

**Stato (Milestone 2):** tutti i casi sono automatizzati in `tests/`, con lo stesso identificativo nel nome del test (`TC-xx`): §A in `data.test.ts`, §B in `economy.test.ts` (TC-B10 anche in `engine.test.ts`), §C in `movement.test.ts`, §D in `combat.test.ts`, §E in `victory.test.ts` (TC-E5 in `engine.test.ts`), §F1 e §F3 in `engine.test.ts`. TC-F2 è coperto da `modernPlan.test.ts`.

## Convenzioni

- **RNG controllato**: nei test il generatore casuale è una coda di valori `r ∈ [0,1)` consumati nell'ordine di §5.9 dell'analisi. Ogni caso indica la coda usata.
- `INT` = floor (come il BASIC C64, anche sui negativi).
- Formula delle perdite romane (L3900 + R-29), ricavata dalla routine:
  `perdite = min(unità, max(1, floor(RA/2)))`, ordine mob → stat → cav → aux;
  `residuo = max(0, RA − 2 × perdite)`.
  Il residuo può essere ≥ 2 solo se le unità romane finiscono.
- Perdite degli eserciti per un residuo `RA` (L4100): `min(eserciti, floor(RA/2))` se RA ≥ 2, altrimenti 0; il residuo diminuisce di 2 per esercito.
- RND consumati: esercito con 1 sola unità → **nessun** RND (forza = 1). Contrattacco tribale → sempre **2** RND (forza e logoramento), anche se la forza è 0.

---

## A. Stato iniziale

**TC-A1 — Province romane turno 1** (fonte: L91, L9100; CONFERMATO da screenshot)

| Provincia | Entrata/denaro t.1 | Mob | Stat |
|---|---|---|---|
| Italia, Gallia, Asia, Thracia | 25 | 8 | 0 |
| Hispania, Pontus, Macedonia, Aegyptus | 20 | 6 | 0 |
| Illyria, Africa, Dacia, Orientis | 15 | 5 | 0 |
| Britannia | 10 | 3 | 0 |

Le province 13–25 non sono romane.

**TC-A2 — Nemici iniziali**: Scoti 50 in Hibernia, Picti 50 in Caledonia, Berberi 50 in Phazania, Saxones 100 in Frisia, Allemani 150 in Helvetia, Vandali 300 in Germania, Burgundii 150 in Moravia, Visigothi 200 in Moesia, Ostragothi 200 in Bosporus, Hunni 300 in Sarmatia, Arabi 50 in Arabia; Armenii 5 eserciti in Armenia, Persii 15 eserciti in Persia; tutto il denaro a 0.

**TC-A3 — Grafo**: 26 nodi, adiacenze simmetriche, nessuna auto-adiacenza, prefissi di 3 lettere univoci. Pesi di migrazione per slot k = (13−2k)/49 (somma 49/49).

## B. Fase entrate

**TC-B1 — Italia, turno 1, nessuna azione**
IX = INT(25 × 8/8) = 25 → mantenimento mobili 24 → IX = 1. Nessuna offerta di legione (1<5), cavalleria (1<4) o ausiliari (1<3). Trasferimento offerto (IX≥1 e confinanti romani). Risparmio = **1**.

**TC-B2 — Risparmi di tutte le province dopo il turno 1 senza azioni** = entrata mod 3:
Italia 1, Gallia 1, Britannia 1, Hispania 2, Illyria 0, Africa 0, Pontus 2, Asia 1, Thracia 1, Macedonia 2, Dacia 0, Orientis 0, Aegyptus 2.
Schermata status del turno 2: questi valori nella colonna MONEY.

**TC-B3 — Italia, turno 1: converte 8 legioni**
Controllo: 8×2 = 16 ≤ 25 ✓. mob 0, stat 8, IX = 25−8 = 17. Mantenimento statiche: 17−8 = 9. Mobili: 0. Legione nuova (9≥5) → Y → IX 4, mob 1. Cavalleria: mob>2 falso. Ausiliari: mob>1 falso. Risparmio **4**. Stato: mob 1, stat 8.

**TC-B4 — Conversione rifiutata**
(a) mob 8, IX 10, chiede 6 → 12 > 10 → "THERE IS NOT ENOUGH MONEY FOR THAT."
(b) Britannia mob 3, IX 10, chiede 4 → 4 > 3 → "NOT ENOUGH MOBILE LEGIONS AVAILABLE."

**TC-B5 — Scioglimento per mantenimento**
(a) mob 8, stat 0, IX 20, nessuna conversione → 24 > 20 → mob = INT(20/3) = **6**, IX = 2. Evento a registro: "2 legioni mobili sciolte".
(b) mob 4, stat 5, IX 3 → statiche: 3−5 = −2 → stat = **3**, IX 0 → mobili: 12 > 0 → mob = **0**. (Le statiche hanno la precedenza: tutte le mobili si sciolgono.)

**TC-B6 — Reclutamento con limiti cav/aux**
Dopo il mantenimento: mob 6, IX 20. Legione: Y → IX 15, mob 7.
Cavalleria: limite 7/3 = 2,33 → max **2**; chiede 3 → "ONLY 1 CAVALRY TO 3 MOBILE LEGIONS."; chiede 2 → IX 7, cav 2.
Ausiliari: limite 7/2 = 3,5 → max 3; chiede 3 → 9 > 7 → "NOT ENOUGH MONEY"; chiede 2 → IX 1, aux 2.

**TC-B7 — Entrata con tribù ed eserciti**
Provincia romana, I=15, 23 tribù, mob 4, stat 2, 2 eserciti persiani (denaro 0), risparmio romano 0.
Romani: IX = INT((15 − 23/5) × 6/8) = INT(10,4 × 0,75) = INT(7,8) = **7**.
Persiani: IX = INT(10,4 × 2/8) + 0 = INT(2,6) = 2 → mantengono 1 esercito (−2) → IX 0, il secondo esercito si scioglie → **1 esercito, denaro 0**.

**TC-B8 — Entrata negativa (troppe tribù)**
Provincia romana conquistata: Germania I=10, 300 Vandali, mob 3 → (10 − 60) × 1 = −50 → IX = 0 (L1460) + risparmio.

**TC-B9 — IA eserciti, turno 1**
Armenia: IX = 20 → mantiene 5 (IX 10) → recluta 3 (IX 1) → **8 eserciti, denaro 1**.
Persia: IX = 30 → mantiene 15 → **15 eserciti, denaro 0**.

**TC-B10 — Trasferimento di denaro**
Turno 1, Italia IX 1 dopo il mantenimento: trasferisce 1 a GAL. Gallia termina la sua fase con risparmio 1; all'inizio del movimento riceve +1 → **R(Gallia,0) = 2**. Turno 2: IX(Gallia) = 25 (entrata) + 2.
Trasferimento a HIB → "THAT PROVINCE IS NOT ROMAN!". Destinazione PER (non confinante) → "DESTINATION TOO FAR".

**TC-B11 — Crescita tribù** (coda RNG: r)
Vandali 300: r=0 → INT(300 × 95/100) = 285; r=0,5 → 315; r=0,999 → INT(300 × 114,98/100) = 344.

**TC-B12 — B-08 (debito degli eserciti), corretto**
Sarmatia (non romana) con 300 Hunni e 2 eserciti persiani, denaro 0.
Originale con B-02 corretto: IX = INT((10 − 60) × 2/2) = −50 → nessun mantenimento → 0 eserciti, **denaro −50** (debito che si trascina).
Remake (FIX B-08): la quota di entrata è limitata a ≥ 0 come per i Romani → IX = 0 → 0 eserciti, **denaro 0**.

## C. Movimento e migrazioni

**TC-C1 — Movimento base**
Italia mob 8: muove 3 mob in GAL. Dopo: Italia mob 5; Gallia mob 8 (invariata) fino all'inizio del combattimento, poi 11.
Muovere 9 → "YOU DO NOT HAVE THAT MANY MOBILE LEGIONS". Statiche: mai proposte.

**TC-C2 — Conquista**
Gallia muove 2 mob in FRI (Frisia, non romana). All'inizio del combattimento Frisia ha mob 2 → è romana. Nel turno successivo produce entrata: INT((10 − Saxones/5) × …) (probabilmente 0 con ~100 Saxones).

**TC-C3 — Migrazione tribù** (coda RNG: 0,1, 0,9)
Germania non romana, Vandali 300: sposta INT((300−30)/2) = **135**. CI = INT(0,1×7) = 0, DI = INT(0,9×7) = 6 → min 0 → slot 0 = Helvetia. Risultato: Germania 165 Vandali; Helvetia 150 Allemani + 135 Vandali.
Helvetia (indice 17) è già stata elaborata prima di Germania (18): quei Vandali **non** migrano di nuovo nello stesso turno.

**TC-C4 — Nessuna migrazione**: Scoti 29 in Hibernia → nessuna (soglia 30). Tribù in una provincia romana → nessuna migrazione. Nessun RND consumato.

**TC-C5 — Migrazione eserciti** (coda RNG: 0,2, 0,5 per Persia)
Persia 15: CI=1, DI=3 → min 1 → slot 1 = Orientis. Dopo: Persia 14, Orientis 1 esercito persiano.
Armenia 8 (coda 0,0, 0,0): slot 0 = Pontus.
Una provincia romana con eserciti non li fa migrare; con 1 solo esercito nessuna migrazione.

## D. Combattimento

**TC-D1 — Attacco romano contro tribù, poi contrattacco devastante**
Germania: mob 6, cav 2, aux 3, stat 0; Vandali 300; nessun esercito.
Coda RNG: 0,37 (attacco), 0,5 (forza tribale), 0,5 (logoramento).
- Forza = (6 + 4 + 3) × 5 = 65 → 65 × 0,37 = 24,05 → Vandali 275,95.
- Contrattacco tribale: TT = 275,95 → RA = 0,5 × INT(137,975) = 68,5 → perdite min(11, 34) = **11** (tutte) → residuo 68,5 − 22 = 46,5.
- Nessun esercito. TL = INT(46,5 / (0,5×7+8)) = INT(4,04) = 4.
- Tribù: INT(275,95 × (275,95−4)/275,95) = INT(271,95) = **271**. La provincia non è più romana.

**TC-D2 — Britannia contro pochi Scoti (logoramento)**
mob 3, Scoti 10. Coda: 0,4, 0,3, 0,5.
Attacco 15 × 0,4 = 6 → Scoti 4. Tribale: RA = 0,3 × INT(2) = 0,6 → perdite max(1, 0) = **1** (R-29) → mob 2, residuo 0. TL = INT(0/11,5) = 0. Scoti 4.

**TC-D3 — Assalto persiano (R-28)**
Orientis mob 5, 1 esercito persiano. Coda: 0,05.
Attacco: 25 × 0,05 = 1,25 → INT(1,25/2) = 0 eserciti eliminati.
Ondate persiane: forza = 1 (un solo esercito, nessun RND) → 1 perdita per ondata → 5 ondate → **mob 0**. Ondata 6 (colpo finale): nessuna unità romana → forza 1 → residuo a TL (nessun effetto). Orientis non è più romana.
Probabilità nel turno 1: un esercito persiano entra in Orientis con p = 33/49; sopravvive all'attacco se r < 0,08 → rischio di perdere Orientis ≈ **5,4%**.

**TC-D4 — Assalto persiano con statiche**
Provincia mob 2, stat 3, Persiani 4 eserciti. Coda: 0 (attacco romano), 0,9, 0,9, 0,9.
Attacco: forza 10 × 0 = 0 → nessuna perdita persiana.
Ondata 1: RA = 0,9 × 4 = 3,6 → perdite max(1, 1) = 1 → mob 1; residuo 1,6 (<2: nessun effetto sugli Armeni); TL += 1,6.
Ondata 2 (all'inizio c'erano mobili, assorbita dalle mobili): RA 3,6 → mob 0; residuo 1,6.
Ondata 3 = colpo finale (inizia senza mobili): RA 3,6 → perdite 1 → **stat 2**; fine assalto.
Stato: mob 0, stat 2 (la provincia resta romana). Senza tribù, TL non ha effetti.

**TC-D5 — Contrattacco armeno singolo e residuo sull'altro impero**
Provincia: stat 1, nessuna mobile; Armeni 10, Persiani 3. Coda: 0,9 (Armeni), 0,0 (Persiani).
Armeni: RA = 9 → perdite min(1, 4) = 1 → stat 0; residuo 9 − 2 = 7 → Persiani perdono min(3, 3) = 3 → residuo 1 → TL += 1.
Persiani: 0 eserciti → non attaccano.
(Originale: stesso risultato. Con FIX B-01b il residuo va sempre all'altro impero.)

**TC-D6 — FIX B-01d (niente crash)**
Provincia: mob 1, Persiani 10. Coda: 0 (attacco romano), 0,9.
Ondata: RA 9 → perdite 1 (tutte le unità) → residuo 7 → Armeni assenti → TL += 7. Fine. (Originale: `?BAD SUBSCRIPT ERROR`.)

**TC-D7 — FIX B-04 (tribù negative)**
Provincia non romana: 3 Scoti, Persiani 10. Coda: 0,9 (Persiani), 0,5, 0,5.
Persiani: RA 9 → nessun romano → TL += 9.
Tribù: RA = 0,5 × INT(1,5) = 0,5 → TL += INT(0,5/11,5) = 0 → fattore (3−9)/3 = −2.
Originale: Scoti = −6. Remake: **0**.

**TC-D8 — FIX tribù frazionarie**
mob 1, Scoti 2. Coda: 0,3 (attacco).
Attacco 5 × 0,3 = 1,5 → Scoti 0,5 → TT = 0,5 < 1 → nessun contrattacco tribale.
Originale: Scoti 0,5 (la provincia resta "contesa"). Remake: troncamento finale → **0**.

**TC-D9 — R-29, caso limite corretto**
Provincia: mob 0, stat 0, cav 1 (arrivata col movimento), 1 esercito armeno. Coda: 0,1.
Attacco: forza 10 × 0,1 = 1 → INT(0,5) = 0 eserciti eliminati. Contrattacco: RA = 1 (un solo esercito) → originale: **nessuna perdita** (salto di categoria con RA<2); remake (R-29): **cav 0**.

**TC-D10 — Nessun nemico**: provincia con forze ma senza nemici → schermata "NONE", nessun RND consumato.

## E. Fine partita

**TC-E1** — Tutte le 13 province iniziali romane e libere: 250 → **STRATEGIC VICTORY**.
**TC-E2** — Persa Britannia (10), Gallia contesa (25/2 = 12,5), il resto libero: 250 − 10 − 12,5 = 227,5 → **STRATEGIC VICTORY**.
**TC-E3** — Soglie: 99 → STRATEGIC DEFEAT; 99,5 → PARTIAL DEFEAT; 119,5 → HISTORIC RESULT; 139,5 → PARTIAL SUCCESS; 159,5 → STRATEGIC VICTORY; 100 → PARTIAL DEFEAT; 160 → STRATEGIC VICTORY.
**TC-E4** — Provincia con sole tribù e cavalleria (nessuna legione) → non romana → 0.
**TC-E5** — Fine anticipata: dopo il combattimento nessuna provincia ha mob+stat+cav+aux > 0 → partita finita, valutazione immediata (punteggio 0 → STRATEGIC DEFEAT).
**TC-E6** — Una provincia conquistata (es. Frisia) e libera da nemici vale 10.

## F. Determinismo e separazione

**TC-F1** — Stessa seed + stesse decisioni → stato finale identico (serializzazione JSON uguale).
**TC-F2** — Modalità battaglia classica e animata → stesso stato dopo ogni combattimento. La presentazione non modifica lo stato (riceve solo il `BattleReport`); `modernPlan.test.ts` verifica su tutte le battaglie di tre partite che il copione animato parta dai numeri "prima", finisca esattamente sui numeri "dopo" del motore, non resusciti figure e mostri ogni riga del testo classico una volta.
**TC-F3** — Salvataggio/caricamento a metà fase → la partita prosegue con lo stesso stato e la stessa sequenza RNG.
