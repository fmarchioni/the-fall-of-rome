# Battaglie animate con la grafica di Age of Empires

Istruzioni per rifare la battaglia animata ("Battaglia animata", `src/ui/battle/modernBattle.ts`) con gli sprite di
**Age of Empires DE**, il primo AoE, presi dall'installazione locale: legionari, barbari, cavalieri, frecce e pila, morti
e cadaveri, torri e mura romane che crollano.

Questo documento raccoglie quello che si è imparato facendo la stessa cosa nel progetto *Alto Medioevo*
(`C:\progetti\alto-medioevo`, con Age of Empires II DE). Il formato dei file di AoE I è stato verificato il 2026-12-24 col
decoder già pronto in [tools/aoe/slp.ts](../tools/aoe/slp.ts).

---

> **Aggiornamento (2026-12-24).** L'utente ha scelto di *comandare* la battaglia. La demo d'assedio (sezione 9) decide da
> sé l'esito, quindi per lei non valgono i vincoli 0.1 e 5; valgono ancora per le modalità classica e moderna. La modalità Comandante della campagna è descritta in 9.3.

## 0. Prima di cominciare: i vincoli

1. **Le regole non cambiano.** `CLAUDE.md` lo dice già: il `BattleReport` di `src/core/combat.ts` è l'unica autorità
   sull'esito. La grafica nuova cambia solo come si disegna il `BattlePlan` di `modernPlan.ts`. Non deve mai decidere chi
   cade, quanti cadono o chi vince. Vedi la sezione 5, "il regista".
2. **La grafica è di Microsoft.** Si usa solo per uso personale. Il gioco però si distribuisce: c'è lo zip, lo
   standalone e `pubblica-catalogo.bat`. Gli sprite estratti da AoE **non devono finire** in `dist/`, `dist-standalone/`
   o nello zip senza una decisione esplicita dell'utente. Proposta da sottoporre all'utente:
   - gli atlanti AoE vanno in una cartella ignorata da git, per esempio `public/aoe/` aggiunta a `.gitignore`;
   - il gioco li usa solo se ci sono, altrimenti restano gli sprite disegnati di oggi;
   - lo zip e il catalogo si costruiscono senza.
3. **La pagina si apre anche da file://.** `build-sprites.ts` toglie il verde in fase di build proprio per questo: da
   file:// una pagina può disegnare immagini, ma non leggerne i pixel (canvas "tainted"). Conseguenza: i colori delle
   squadre vanno **cotti negli atlanti in fase di build**, un atlante per colore. In Alto Medioevo si ritingono a runtime
   con `getImageData`, ma lì il gioco gira sempre da un server.
4. **Prima la stima, poi il codice.** Lo chiede la regola zero di `CLAUDE.md`. Con questo documento la stima si può fare
   per bene: presentala all'utente con le scelte della sezione 4 (casting delle unità) e della sezione 6 (crolli).

---

## 1. Dove stanno i file

Radice: `C:\XboxGames\Age of Empires Definitive Edition\Content\Assets`

| Cartella | Cosa c'è |
|---|---|
| `SLP/` | ~1800 file della grafica DE: unità, edifici, effetti, proiettili, terreno, in tre risoluzioni (`_x1`, `_x2`, `_x4`) |
| `SLP/classic/` | la grafica del 1997 (`w_legion.slp`, `a_legion.slp`…). Vedi 2.6 |
| `Palettes/` | palette JASC-PAL: `01_units.pal`, `06_buildings_roman.pal`, `playercolor_<colore>.pal`; `palettes.conf` le numera |
| `Sounds/` | ~950 `.wav`: `archer_shot*`, `hoplite_attack*`, `shortswordsman_attack*`, `clubman_attack*`, `soldier_die_*`, `cavalry_attack/die*`, `elephant_*`, `building_destroyed*`, `stonethrower_attack*`, `fire_big/small*` |
| `Music/` | le musiche (licenza come sopra) |
| `../Data/playercolours.json` | gli RGB dei colori dei giocatori |

### 1.1 Come si chiamano

`<tipo>_<civiltà>_<nome>_<azione><variante>_x<scala>.slp`

- **tipo:** `u` unità, `b` edificio, `p` proiettile, `e` effetto, `n` natura, `t` terreno.
- **civiltà:** `all` per tutte le unità (in AoE I le unità sono uguali per tutte le civiltà, cambia solo il colore),
  `rom`, `gre`, `egy`, `bab`, `asi` per gli edifici.
- **azione:** `walkA`, `attackA`, `idleA`, `deathA`, `decayA`. La cavalleria non ha `walkA` ma `trotA`. Alcune unità hanno
  solo `deathB`/`deathC` (per esempio `u_all_composite_bowman_deathC`).
- **scala:** `_x1` è la grafica di base (un fante è alto ~40 px), `_x2` doppia, `_x4` quadrupla.
- **Attenzione alle maiuscole:** convivono `.SLP` e `.slp`, e c'è perfino `u_all_heavy_cavalry_attackA__x1.slp` con due
  trattini bassi. Su Windows è indifferente, ma nei manifesti e nei test scrivi i nomi come sono su disco.

### 1.2 Le unità che servono

Per vedere tutte le unità disponibili: `ls SLP | grep "^u_all_.*_x1"`.

| File (`u_all_…`) | Aspetto | Animazioni |
|---|---|---|
| `longsword` | legionario: elmo col cimiero, mantello e scudo rossi (il rosso è il colore del giocatore) | walk, attack, idle, death, decay |
| `broadsword`, `shortsword` | spadaccini più leggeri | idem |
| `hoplite`, `phalanx` | lancieri con scudo rotondo | idem |
| `axeman` | barbaro con l'ascia, tunica nel colore del giocatore | idem |
| `clubman` | barbaro con la clava, il più povero | idem |
| `bowman`, `improved_bowman`, `composite_bowman` | arcieri, dal più povero al più corazzato | idem (il composito muore con `deathC`) |
| `slinger` | frombolieri | idem |
| `cavalry`, `heavy_cavalry` | cavaliere romano col mantello rosso | `trotA` al posto di walk |
| `horse_archer` | arciere a cavallo (Unni) | |
| `camel_rider`, `scout` | cammelli e cavalleggeri (Arabi, Berberi) | |
| `chariot`, `chariot_archer`, `scythed_chariot` | carri | |
| `war_elephant`, `armored_elephant`, `elephant_archer` | elefanti (Persiani) | |
| `catapult`, `stone_thrower`, `ballista` | macchine | |

**Mancano:** nella grafica DE non c'è un `legion` né un `centurion`. Il legionario c'è solo nella grafica classica
(`SLP/classic/*_legion.slp`), che però ha un'altra palette (2.6). Il `longsword` DE ha già l'aria del legionario.

### 1.3 Edifici romani, crolli, effetti, proiettili

- **Edifici romani:** `b_rom_tower`, `b_rom_town_center`, `b_rom_temple`, `b_rom_government`, `b_rom_house`,
  `b_rom_barracks`, `b_rom_wonder`… Ognuno ha il suo `…_destruction_x1.slp`, cioè l'animazione del crollo: 60 fotogrammi
  per la torre, 120 per la caserma. L'ultimo fotogramma è il mucchio di macerie.
- **Mura:** `b_rom_wall_medium`, `b_rom_wall_fortified`, `b_rom_wall_large`: 3 fotogrammi, uno per orientamento.
  - `…_damage1` e `…_damage2` sono le mura crepate e poi semidistrutte.
  - Le mura **non hanno** un'animazione di crollo. In Alto Medioevo un tratto distrutto sprofonda in 0,9 s in una nuvola di
    polvere disegnata da noi.
- **Rovine e macerie:** `b_all_ruins`. Nella cartella classic ci sono anche `Rubble1-3`.
- **Proiettili:**
  - `p_all_arrow`, 96 fotogrammi: le direzioni di volo;
  - `p_all_spear`, 32: va bene per i pila;
  - `p_all_sling`, `p_all_catapult`, `p_all_ballista`.
- **Effetti:**
  - `e_all_blood_pool_*`: si leggono;
  - `e_all_fire*`, `e_all_arrow_fire`, `e_all_smoke_*`, `e_all_impact_*`: a 8 bit, con la palette `effects.pal` (2.5).
- **Terreno:** `t_grass_aoe1`, `t_dirt`… hanno un'altra struttura e il decoder non li legge. Tieni i paesaggi di
  `landscapes.ts`, oppure decodifica i terreni come lavoro a parte.

---

## 2. Il formato (verificato)

Il decoder è in [tools/aoe/slp.ts](../tools/aoe/slp.ts). Per guardare un file:

```
npx vite-node tools/aoe/galleria.ts u_all_longsword_walkA_x1.SLP red 5
  -> tools/aoe/out/u_all_longsword_walkA_x1.png   (una riga per direzione, un fotogramma ogni 5)
```

### 2.1 Compressione

I file iniziano con `4.2P`, seguito da un `uint32 LE` con la lunghezza decompressa e da un blocco **LZ4 grezzo** (senza la
cornice dei frame LZ4). Decompressi diventano un SLP `4.0X` (grafica DE) o `2.0N` (classic).

### 2.2 SLP 4.0X

Intestazione di 32 byte:

| offset | tipo | campo |
|---|---|---|
| 0 | char[4] | `4.0X` |
| 4 | u16 | numero di fotogrammi |
| 6 | u16 | tipo |
| 8 | u16 | direzioni: vale sempre 1, non usarlo |
| 10 | u16 | fotogrammi per direzione: anche questo non usarlo |
| 12 | u32 | id palette (0) |
| 16 | u32 | offset della tabella dei fotogrammi principali |
| 20 | u32 | offset della tabella dei fotogrammi secondari (le ombre) |

Ogni fotogramma ha 32 byte: offset dei comandi, offset del contorno, offset palette, `props`, larghezza, altezza,
`hotspot_x`, `hotspot_y`.
- L'**hotspot** è il punto d'appoggio: i piedi dell'unità, il centro della base di un edificio. Ancora lì gli sprite.
- Il **byte 2 di `props`** dice la palette dei colori: 1 unità (`01_units.pal`), 6 edifici romani, 56 rosso (il sangue).
  La tabella è `PALETTE_DI` in slp.ts.
- Se `props & 0x08000000`, il fotogramma è a 32 bit (2.5).

### 2.3 Le righe

- Il **contorno** dà, per ogni riga, 2 × u16: i pixel vuoti a sinistra e a destra (`0x8000` = riga vuota).
- La **tabella dei comandi** dà un u32 per riga.

I comandi sono quelli classici degli SLP: liste di pixel, salti, riempimenti, pixel della squadra, ombre, fine riga
(`0x0F`). Sono tutti in `rgba()`.

**I pixel della squadra** (comandi `0x06` e `0x0A`) sono indici nella palette `playercolor_<colore>.pal`. Per questo
`rgba()` restituisce anche una **maschera**: R = 255 dove c'è la squadra, G = l'indice (la luce). Con la maschera puoi
cuocere gli atlanti in un colore qualunque, non solo negli 8 dei giocatori di AoE.

### 2.4 Direzioni e fotogrammi

- **16 direzioni, da est in senso orario:** 0 est (verso destra), 4 sud (verso chi guarda), 8 ovest, 12 nord (di schiena).
  Verificato con la cavalleria. Non serve specchiare.
- **Fotogrammi per direzione** = totale / 16, e cambiano da un'animazione all'altra:
  - walk e death 60 (960 in tutto);
  - attack 90 (1440);
  - decay 4 (64): il cadavere che resta a terra.
- Non fidarti dei campi 8 e 10 dell'intestazione: calcolali.
- L'ultimo fotogramma di `deathA` è l'uomo a terra. Subito dopo si passa a `decayA`.
- Le ombre (fotogrammi secondari, `props` 0x02010010) sono a parte. Si possono ignorare o disegnare sotto le unità a mezza
  trasparenza.

### 2.5 Cosa il decoder non legge ancora

- **Gli effetti** (`props` 0x08000000) non sono a 32 bit, come si credeva: sono indici a 8 bit con gli stessi comandi degli altri,
  ma con la palette `effects.pal`. Il fuoco si legge bene (verificato: torcia, fuochi 4 e 5, frecce accese); in `e_all_fireBonfire` il fumo
  esce bianco. Fumo e impatti non sono stati provati.
- **Frecce incendiarie**: `npx vite-node tools/aoe/atlanti.ts fuoco` estrae `fiamma` (`e_all_fire5small`) e `freccia-accesa`
  (`e_all_arrow_fire`). Le tira solo chi assedia, mai in campo aperto; a terra la fiamma dura
  4-7 secondi, su mura, palizzate e torri resta accesa (ci finiscono le frecce per chi è sulle mura; quelle mancate vanno nella faccia
  esterna o nella torre vicina). È solo disegno:
  danni ed esiti non cambiano. Durata e distanza: `FUOCHI` in `src/battaglia/fuochi.ts`; quanto grandi: `FIAMMA` in `campo.ts`.
- **I terreni** `t_*`: hanno un'altra struttura.

### 2.6 La grafica classica (2.0N)

Intestazione: `2.0N`, numero di fotogrammi (u32), 24 byte di commento, poi 32 byte per fotogramma come sopra. I comandi
sono gli stessi. Le forme si leggono, ma con `01_units.pal` i colori escono sbagliati: la palette del 1997 non è fra le
`.pal` (con ogni probabilità è la risorsa 50500 di `Data/DRS/Interfac.drs`, da verificare). Serve solo se vuoi il
legionario classico.

---

## 3. Lezioni dal progetto Alto Medioevo

I file da leggere, se servono, sono in `C:\progetti\alto-medioevo`:
- `tools/assalto/aoe.mjs`: costruisce gli atlanti;
- `src/battaglia/grafica-aoe.ts`: carica e tinge gli atlanti;
- `src/battaglia/campo.ts`: disegna il campo;
- `src/battaglia/regista.ts`: un esito già deciso, recitato dagli omini.

1. **Atlanti, non file singoli.** Per ogni unità e azione c'è un PNG: una riga per direzione usata, una colonna per
   fotogramma. Il manifesto JSON dà per ogni azione la cella (`cw`, `ch`), il punto a terra nella cella (`ax`, `ay`, preso
   dall'hotspot), il numero di colonne e la `scala` (px del campo per px dell'atlante). È lo stesso schema di
   `spriteManifest.ts`, esteso.
2. **Pochi fotogrammi bastano.** Si prendono a intervalli regolari: al massimo 30 per ciclo in Alto Medioevo, qui ne
   bastano 10-15. Così gli atlanti restano piccoli, cosa che conta per lo standalone.
3. **La stessa altezza per tutti.** Misura l'altezza mediana dei fotogrammi della camminata di un fante e porta tutte le
   unità alla stessa scala. Cavalli, cammelli ed elefanti si scalano a parte: in AoE sono più grandi del vero, e accanto
   ai fanti vanno ridotti a occhio.
4. **Un po' più di luce.** Gli sprite di AoE sono più scuri di una grafica dipinta. In Alto Medioevo si moltiplicano per
   1,12.
5. **Il passo deve combaciare con lo spostamento.** Un ciclo di camminata copre una distanza fissa: in Alto Medioevo ~0,75
   tessere. Se l'omino scivola, i piedi "pattinano" e si vede subito.
6. **Colpo e danno a tempo.** Ogni animazione d'attacco ha il momento del colpo:

   | chi | durata | il colpo parte a |
   |---|---|---|
   | fante | 1 s | 0,5 |
   | arciere | 1,3 s | 0,65 |
   | macchina | 4 s | 0,4 |

   La freccia parte, o il fendente arriva, in quel momento, non all'inizio dell'animazione.
7. **Sfasare gli omini.** Ogni omino ha uno scarto casuale (seminato) nel ciclo, altrimenti tutto l'esercito si muove
   all'unisono.
8. **Ordine di disegno.** Si disegna dal più lontano al più vicino, in base alla y dei piedi: cadaveri, poi ombre, poi
   unità, poi proiettili in volo.
9. **Morire è un'animazione.** La caduta dura ~1,2 s (2,4 per le macchine). Poi il cadavere resta col `decayA`, eventualmente
   con una pozza di sangue (`e_all_blood_pool_small`). Chi sta morendo non combatte più e non è più un bersaglio.
10. **La rotta.** Chi fugge si gira (direzione opposta) e corre con la camminata accelerata. I vincitori avanzano di poco
    e si fermano in `idleA`.
11. **Suoni.** Pochi e legati agli eventi:
    - un corno all'inizio;
    - la folla che cresce col numero di colpi in mischia;
    - `archer_shot` quando parte una raffica;
    - `soldier_die_*` sulle prime morti, non su tutte;
    - `building_destroyed` sui crolli.

    In Alto Medioevo la prima morte era troppo debole, e l'utente ha chiesto un urlo più forte.

---

## 4. Il casting: chi è chi

È una proposta: falla scegliere all'utente con un foglio di prova (`galleria.ts`) per ogni candidato.

| Nel gioco | Sprite proposto | Colore |
|---|---|---|
| Legioni mobili (`mob`) | `longsword` | rosso |
| Legioni statiche (`stat`) | `broadsword` o `hoplite` | rosso |
| Cavalleria (`cav`) | `cavalry` (o `heavy_cavalry`) | rosso |
| Ausiliari (`aux`, che oggi tirano) | `composite_bowman` o `slinger` | rosso più scuro, o marrone |
| SCOTI, PICTI | `clubman` | verde, teal |
| SAXONES, ALLEMANI, BURGUNDII | `axeman` | blu, grigio, arancio |
| VANDALI, VISIGOTHI, OSTRAGOTHI | `axeman` e `shortsword` mescolati | giallo, viola, marrone |
| HUNNI | `horse_archer` | il colore della tribù |
| BERBERI | `slinger` e `scout` | |
| ARABI | `camel_rider` | |
| PERSII | `armored_elephant`, `chariot_archer`, `heavy_cavalry` | viola (come `EMPIRE_COLOURS`) |
| ARMENII | `heavy_cavalry`, `horse_archer` | arancio |

- **Colori:** le tribù sono 11 e i colori di AoE 9 (`playercolor_*`). Cuoci gli atlanti con la maschera (2.3) nei colori
  di `TRIBE_COLOURS` e `EMPIRE_COLOURS` di `modernBattle.ts`, così restano quelli che l'utente già conosce.
- **Una tribù mista** (asce e spade) si fa alternando gli sprite per omino, con un seme fisso per gruppo.

---

## 5. La regia: il report comanda, gli omini recitano

`modernPlan.ts` sa già, per ogni fase (intro, attacco romano, contrattacchi, chiusura), chi carica e quante figure cadono.
La grafica nuova lo **legge e basta**:

1. **Avvicinamento:** `walkA`/`trotA` verso il fronte. Gli arcieri e gli ausiliari si fermano a distanza e tirano
   (`attackA` col proiettile al momento del colpo).
2. **Raffica:** la quota di caduti della raffica (`VOLLEY_SHARE`) cade quando arrivano i proiettili, non quando partono.
   Scegli i caduti fra le figure dove i proiettili atterrano.
3. **Mischia:** le figure in contatto si accoppiano e alternano `attackA`. I caduti previsti dal piano si distribuiscono
   lungo la mischia, non tutti all'inizio, e si scelgono fra chi è in contatto. Nessun colpo "uccide" da sé: chi muore lo
   dice il piano.
4. **Fine fase:** i sopravvissuti tornano in fila (`idleA`) per la fase seguente. Chi ha perso la battaglia va in rotta
   (3.10).
5. **Salta e velocità** cambiano solo il tempo del disegno, come oggi.

È il modello di `regista.ts` di Alto Medioevo: *"gli omini si muovono come sempre, ma non si feriscono fra loro: chi cade lo
decide la tabella, e il regista toglie dal campo gli omini che mancano"*.

**Test:** il piano e il report non cambiano con la grafica nuova. Aggiungi un test che confronta il conto delle figure
cadute alla fine di ogni fase con `Group.figures` del piano.

### 5.1 Vista laterale o isometrica

Gli sprite di AoE sono disegnati di tre quarti, per un campo isometrico. Hai due strade:
- **Restare alla vista laterale di oggi** (`modernBattle.ts`, Romani a sinistra e nemici a destra): usa la direzione 0
  (est) per i Romani e 8 (ovest) per i nemici, e le direzioni 4 e 12 solo per chi gira. È il cambio più piccolo, e le file
  in profondità (`ROW_Y`) funzionano già.
- **Passare a un campo isometrico** come Alto Medioevo: i Romani da sud-ovest (direzione 14, nord-est) e i nemici da
  nord-est (direzione 6). È più bello con le torri e le mura, ma è un lavoro più grande.

Consiglio: comincia dalla vista laterale e decidi dopo, con l'utente, guardando le prime schermate.

---

## 6. I crolli

Il gioco originale non ha assedi, quindi i crolli sono **scenografia legata all'esito del report**, mai una regola.

- **Sfondo:** dietro la linea romana, un pezzo di provincia: una torre `b_rom_tower`, un tratto di `b_rom_wall_medium` e,
  per le province ricche, un tempio o il foro (`b_rom_temple`, `b_rom_government`).
- **Se il report dice che la provincia cade** (o che i Romani vi sono annientati), dopo la rotta:
  - la torre o il tempio crollano con il loro `…_destruction`, in ~2,6 s come in Alto Medioevo;
  - le mura passano a `damage1`, poi a `damage2`;
  - restano le rovine (`b_all_ruins`);
  - il fumo lo disegni tu con le particelle; il fuoco c'è (2.5).
- **Se i Romani tengono**, lo sfondo resta intatto. Al massimo le mura passano a `damage1` dopo un contrattacco duro.
- **Le macchine** (`catapult`, `stone_thrower`) servono solo se un giorno il gioco avrà assedi. Oggi non ci sono, e non
  vanno inventati.

Quando una provincia "cade" lo decide l'analisi del BASIC (`docs/original-game-analysis.md`). Prendilo da lì, non
inventarlo.

---

## 7. Il percorso consigliato

1. **Stima** (regola zero) e scelte con l'utente: casting (4), vista (5.1), crolli (6), distribuzione (0.2).
2. **`tools/aoe/atlanti.ts`**, sul modello di `build-sprites.ts`:
   - legge i file scelti;
   - per ogni unità e azione prende le direzioni usate e 10-15 fotogrammi per ciclo;
   - ritaglia sulla cornice comune e ancora all'hotspot;
   - cuoce un atlante per colore;
   - scrive `public/aoe/<unità>-<azione>-<colore>.png` e un manifesto `src/ui/battle/aoeManifest.ts`.

   Il manifesto deve esistere anche vuoto, così il gioco compila senza AoE.
3. **Il disegno:** in `modernBattle.ts` (o in un `aoeBattle.ts` accanto) le figure usano gli atlanti se ci sono,
   altrimenti gli sprite disegnati. Le animazioni seguono il piano, come al punto 5.
4. **Proiettili, morti e cadaveri, suoni.**
5. **Lo sfondo e i crolli.**
6. **Verifica:**
   - test sul piano (5);
   - schermate di una battaglia piccola, una grande e una con la cavalleria;
   - aprire la pagina da file:// per controllare che non si leggano pixel;
   - controllare le dimensioni dello standalone.

---

## 8. Insidie già incontrate

- **file://:** niente `getImageData` sugli atlanti. I colori si cuociono in fase di build (0.3).
- **Maiuscole** nei nomi dei file e il doppio trattino di `heavy_cavalry_attackA__x1` (1.1).
- **La cavalleria** ha `trotA`, non `walkA`.
- **I fotogrammi per direzione** cambiano fra le animazioni: calcolali sempre (2.4).
- **Lo sprite intero.** I personaggi con le armi lunghe (lance, pila) escono dalla cornice del fotogramma da fermi: la cella
  dell'atlante va calcolata sull'unione di tutti i fotogrammi usati, non sul primo.
- **L'hotspot**, non il centro dell'immagine: sennò le unità "galleggiano" quando cambiano animazione.
- **Gli effetti a 32 bit e i terreni** non si leggono ancora (2.5): non perderci tempo all'inizio.
- **La scala:** `_x1` è piccolo (un fante è alto ~40 px). Le figure di oggi sono alte ~58 px: usa `_x2` ridotto, che resta
  nitido, invece di ingrandire `_x1`.

---

## 9. La demo: assedio alla città e campo aperto (fatta)

Pagina di prova: `battaglia.html`. La stessa battaglia serve alla campagna in modalità Comandante (9.3).

| File | Cosa fa |
|---|---|
| `src/battaglia/dati.ts` | unità, fazioni, colori, attaccanti proposti |
| `src/battaglia/sim.ts` | il motore: passi fissi, seme ripetibile, niente DOM; ordini, consigli e bot |
| `src/battaglia/vista.ts` | fluidità: interpola fra i 20 passi al secondo del motore e i 60 quadri dello schermo |
| `src/battaglia/vedute.ts` | la proiezione: dal piano del motore allo schermo, per i due scenari |
| `src/battaglia/camera.ts` | inquadratura: centro automatico, zoom sul puntatore, trascinamento; niente DOM |
| `src/battaglia/campo.ts`, `suoni.ts`, `scontro.ts` | disegno, suoni, schermata con gli ordini |
| `src/battaglia/main.ts` | pagina di prova |
| `src/battaglia/campagna.ts` | ponte con la campagna: unità → soldati e ritorno |
| `tools/aoe/atlanti.ts` | `npm run aoe:atlanti`: atlanti e suoni in `aoe-locale/` |
| `tools/aoe/personale.ts` | `npm run build:personale`: `dist-personale/battaglia.html`, da file:// |
| `src/battaglia/combatConfig.ts` | tutti i valori di bilanciamento |
| `tools/aoe/bilancia.ts` | bot contro bot, per tarare i valori |
| `tools/aoe/pilota.ts` | un giocatore che segue i consigli, contro i legati e contro chi sta fermo |
| `tools/aoe/partite.ts`, `conquiste.ts` | campagne intere; con `CONQUISTA=1.5` si va anche a conquistare |

- **Fuori dalla distribuzione:** `aoe-locale/` e `dist-personale/` sono ignorate da git e non stanno in `public/`, quindi
  `dist/`, zip e catalogo non le vedono.
- **La matematica** (dal 30 dicembre 2026) è quella di Alto Medioevo; tutte le manopole stanno in `src/battaglia/combatConfig.ts`:

| Cosa | Come funziona |
|---|---|
| Formazioni | fanti in linea o in quadrato, arcieri ai lati o dietro: A (linea+lati), B (quadrato+lati), C (linea+dietro), D (quadrato+dietro). A batte D, D batte B, B batte C, C batte A: 8% di danno per punto, solo in campo aperto |
| Numero | la linea in superiorità avvolge (+15%), in inferiorità è avvolta; il quadrato para di più |
| Coesione | cala con perdite, cariche e mischie lunghe; i colpi rendono da 100% a 65%. Cambiare formazione costa 8 punti e 4 secondi |
| Morale | cala con le perdite e la pressione del numero. Sotto 25 ogni 5 secondi l'esercito può andare in rotta, tutto insieme; sotto 10 ci va |
| Cavalleria | serve un secondo di rincorsa; di fianco fa più male; un quadrato saldo la respinge |
| Mura | niente matrice e niente parate; chi sta dentro ha la `tenacia` (la manopola degli assedi) |

- **Lancieri:** le legioni statiche hanno un pulsante loro (tasto 5) e ordini separati dai fanti. Sotto il comando del giocatore possono anche uscire dalla città; coi legati restano dentro.
  Finché tengono il posto in città, appena un nemico passa il portone partono da soli contro il più forte di chi è entrato (vita × danno del tipo; fra pari, il più vicino). Un ordine del giocatore ha la precedenza.
- **Ordini:** si sceglie un reparto, poi si clicca (`attacca`, `manda`, `batti`, `schieraFanti`, `schieraArcieri`, `faiTestuggine` in sim.ts).
  Il puntatore dice che cosa farà il clic: spada = attacca, bandiera = ci va, divieto = non si può (`intento()` in scontro.ts, lo stesso del clic).
  `consiglio()` dice una cosa alla volta e fa lampeggiare il pulsante. Il bot (`mente()`) usa gli stessi ordini.
- **Dopo la rotta:** dei Romani sconfitti e ancora vivi se ne salva il 35% (`SCAMPATI` in campagna.ts).

**Le salve e la testuggine** (costanti `SALVA` e `TESTUGGINE` in sim.ts):
- Ogni 8-13 secondi, se i fanti non sono già in mischia, i tiratori nemici vengono a tiro, tendono insieme (2,3 s) e scoccano
  sui fanti; le frecce arrivano dopo altri 0,9 s, anche oltre le mura (che dimezzano il danno). Una freccia di salva vale 8 tiri normali.
- La testuggine (tasto T) ferma tutti i fanti: gli scudi si chiudono in 0,7 s, restano chiusi 4 s, poi 13 s di attesa dall'ordine.
- Passa il 15% dei tiri; il 60% mentre si chiude. Chiusa entro 1,2 s dall'arrivo è *perfetta*: nessun danno e attesa di 5 s.
- In mischia è un guaio: si colpisce al 35% e si subisce il 35% in più. Un altro ordine ai fanti la scioglie.
- Fogli `muro` e `tetto` (tools/soldati): solo nostri, usati anche con gli sprite di AoE.

**Correzioni alle sezioni precedenti**, viste sui file:
- `slinger` ha solo `attackB`, `scout` solo `attackC`, `composite_bowman` usa `deathC`.
- I fotogrammi per direzione variano anche nella stessa azione: attacco del `longsword` 60, camminata dell'`horse_archer` 90.
  `shortsword_walkA` ha 969 fotogrammi: 60 per direzione più 9 in coda.
- I `decay` provati escono a righe: slp.ts non li decodifica bene. La demo lascia a terra l'ultimo fotogramma della morte.
- `b_rom_wall_medium` fotogramma 2 è un pilastro quadrato senza verso: impilato fa un muro diritto anche nella vista laterale.

### 9.1 I tre scenari

- **`fortino`** (l'assedio): i Romani difendono una città murata; solo le legioni mobili escono (sortita), la cavalleria passa
  dalla porta nord. Vedi 9.6.
- **`conquista`**: i Romani assalgono il fortino dei barbari (palizzata, torri con arcieri, porta), con una catapulta, due da 26 soldati in su.
  La guarnigione non resta a guardare: la cavalleria (da 4 in su) esce contro le catapulte se vicino non ci sono abbastanza
  guardie, e se la breccia è aperta da 25 secondi, nessuno entra e i barbari sono almeno 1,5 volte più forti, escono tutti
  (`USCITA` in `sim.ts`); se il vantaggio svanisce, rientrano.
  Stesso piano dell'assedio a parti invertite. I disegni sono nostri: `tools/soldati/palizzata.ts`, fogli `legno-*` in `fortezza-romana/`.
- **`campo`**: due schieramenti senza ripari. Tutti i fanti avanzano o ripiegano a comando, gli ausiliari li seguono, la
  cavalleria sta sulle ali e in carica gira lungo il bordo prima di piegare sul bersaglio.

Ogni fazione ha un numero di attaccanti proposto per scenario, tarato con `bilancia.ts` (`cerca`) perché chi segue i
consigli vinca circa 3 volte su 4.

### 9.2 La fluidità

Lo sfarfallio veniva da posizioni aggiornate a 20 Hz, da cicli di soli 12 fotogrammi e da cambi continui di direzione
nella calca. Ora: 30 fotogrammi per camminata e attacco, 24 per la morte, 20 da fermi; posizioni interpolate e smorzate;
si volta solo per una svolta vera; cammina solo chi si sposta davvero. `vista.ts` legge lo stato e non lo cambia (c'è un test).

### 9.3 La campagna in modalità Comandante

- **Motore:** con `GameState.commander` il motore si ferma a ogni provincia dove ci sono Romani e nemici
  (decisione `battle`) e riceve l'esito da `submitBattle`. Senza, tutto resta come prima, numeri casuali compresi.
- **Chi combatte:** tutti i nemici della provincia insieme, ognuno col suo colore. Non si sceglie il bersaglio.
- **Dove:** la città murata se ci sono legioni statiche, il fortino dei barbari se i Romani vi entrano da fuori (R-31), altrimenti campo aperto. Terreno secondo la regione.
- **Scala:** fino a 6 soldati per unità, meno se non ci stanno (circa 44 Romani, 110 nemici). Alla pari: 2,25 tribù,
  1,1 eserciti armeni o 0,75 persiani per unità romana.
- **Esito:** ogni forza cala in proporzione ai suoi caduti. Chi vince libera la provincia; se i Romani perdono, i nemici
  restano. Dopo 240 secondi cala la notte e restano tutti i superstiti.
- **Legati:** la battaglia si può affidare al bot, prima o durante.
- **Generali:** il giocatore guida solo le battaglie delle due province scelte all'inizio (`SaveData.generals`). Le altre le risolve
  `battagliaDeiLegati`, stesso campo e stesso seme, senza schermata (nei test). In partita il giocatore sceglie nel pannello a destra (`legateBattle.ts`) e può trattare.
- **Differenze dall'originale:** niente scelta del bersaglio, niente ondate persiane, i nemici non si colpiscono fra loro,
  anche le statiche combattono, una vittoria elimina tutti i nemici della provincia.
- **Taratura** (`tools/aoe/campagna.ts`, 6 partite, stessa strategia automatica senza movimenti): legati 83 punti,
  nessun ordine 67. Il combattimento originale fa 51 di media su 100 partite. Campione piccolo: indicativo.

### 9.4 I luoghi: un campo per provincia

`src/battaglia/luoghi.ts` ha una voce per ognuna delle 26 province: terreno, chiazze, strada, piante, cespugli e sassi,
edifici sullo sfondo, pretorio del forte. Per cambiare un campo basta quella riga; per usare uno sprite nuovo si aggiunge a
`DECORI` (o `SUOLI`) e si rilancia `npm run aoe:atlanti` (poco più di un minuto). È solo aspetto: il motore non lo legge.

- **Terreni `t_*_x2`:** SLP "3.0", 256 rombi da 161x81 in BGRA senza palette, che formano un quadrato di 16x16. Il fotogramma
  `r*16+c` avanza di (+80,+40) per r e di (+80,-40) per c. L'atlante ne cuoce un periodo esatto (1690x845), che si affianca senza giunte.
- **Decalcomanie e rupi (`props & 7 == 7`):** comando in più `0x9e`: quanti pixel, poi BGRA già moltiplicati per l'opacità, con la
  trasparenza (non l'opacità) nel quarto byte. Le legge `rgba32` in `slp.ts`.
- **Sfondo:** edifici e piante stanno tutto attorno, fuori dal campo e dalla città (`libero()` in `campo.ts`). Il mondo dipinto è
  più grande della scena: riempie la finestra di qualunque forma, e la battaglia si centra in ciò che barre e pannello lasciano libero.

**L'attacco in campo aperto (2027-01-01).** I fanti barbari vanno avanti per primi e gli arcieri restano dietro: appena hanno qualcuno a tiro si
fermano e tirano sopra i loro. La salva in campo arriva più lontano (`COMBAT.copertura.salva`), così cade prima dell'urto. La risposta romana è
testuggine, arcieri da dietro e cavalleria sul fianco: la carica su chi avanza lo ferma per qualche secondo (`COMBAT.scompiglio`), poi conviene
richiamarla. I consigli e i legati seguono lo stesso schema. I barbari non mettono più gli arcieri ai lati (`copertura.dietro`: 1; con 0.5 torna com'era).

**Oltre le mura (2027-01-01).** Nella conquista di un forte gli arcieri romani tirano anche in alto, su chi è a terra dentro (`COMBAT.parabola`): metà alle
mura e metà dentro, a turno, o tutti sul nemico indicato. Chi è dentro è al riparo per metà, come prima.

**Il sangue (2027-01-01).** Solo disegno, in `campo.ts` (`SANGUE`): qualche caduto in mischia schizza sangue, e a due o tre fanti nemici per battaglia
salta la testa (fogli `*-decapitato` e `*-testa`, dallo stesso modellino). Con gli sprite di AoE ci sono solo gli schizzi.

**La vittoria (2027-01-01).** A battaglia vinta i fanti romani alzano la spada o la lancia e la scuotono, ognuno un po' dopo l'altro (fogli `*-esulta`, `ESULTANZA` in `campo.ts`).

### 9.5 I soldati originali

L'opzione **"Soldati originali: sì / no"** (nella campagna in modalità Comandante, in battaglia e nella pagina di prova; oppure
`?soldati=originali` o `?soldati=aoe` nell'indirizzo) cambia l'aspetto di tutti i soldati: Romani, comandante, i 13 popoli e i
loro messaggeri. In partenza è "sì"; la scelta resta in `localStorage` e il motore non la conosce. Edifici, piante e terreni
restano quelli di AoE.

- **Come nascono:** `tools/soldati/` li disegna da zero con un piccolo renderer 3D scritto qui e non legge file di AoE.
  `popoli.ts` dice com'è fatto ogni popolo (pelle, capelli, abiti, scudi, elmi, cavalli), `figure.ts` ha corpi, armi e pose,
  `bestie.ts` cavallo, cammello, elefante e carro, `mattoni.ts` materiali e snodi, `render.ts` luce e ombre,
  `pngTavolozza.ts` scrive PNG a 256 colori, `genera.ts` i fogli.
- **Cosa hanno in comune con AoE:** azioni, numero di fotogrammi (30/30/20/24), direzioni, scala e ruolo delle unità, perché si
  possano scambiare.
- **Libertà:** l'aspetto dei popoli è un'interpretazione, non una ricostruzione storica; le insegne degli scudi sono inventate.
- **Due scudi (2027-01-01):** in Occidente (`OCCIDENTE` in `luoghi.ts`) legionari e limitanei portano lo scudo rettangolare e curvo,
  fogli `occidente-*`; in Oriente quello tondo di prima. Conta la provincia dove si combatte. Arcieri e cavalieri sono uguali ovunque.
- **L'assalto (2027-01-01):** i fanti barbari (`siLancia` in `dati.ts`; non Armeni e Persiani, eserciti regolari) fanno di corsa gli
  ultimi passi, foglio `corsa`. Con gli sprite di AoE, che non ce l'hanno, si vede il passo normale. Le manopole sono
  `COMBAT.assalto`: in campo aperto partono da lontano (`parte`), fra le mura da più vicino (`parteMura`); le squadre vanno alla porta
  sempre di corsa. Non si corre dentro la mischia, e prima si avanza un po' più piano, così l'equilibrio resta quello (11 popoli,
  10 partite l'uno, bot contro bot, vittorie romane su 110: campo 72, prima 71; assedio 64, prima 68). Con la rincorsa lunga
  anche nella breccia gli assedi diventano troppo duri (46-48).
- **Gli scudi battuti (2027-01-01):** foglio `batte` (12 fotogrammi, sei direzioni) per i fanti di tutti i popoli nemici (`batteLoScudo` in
  `dati.ts`); chi non ha scudo scuote l'arma. Per ora si vede solo in `battaglia.html`, prima dell'inizio (`prologo` in `scontro.ts`).
- **Per cambiarli:** modificare `popoli.ts` o `figure.ts`, guardare `npx vite-node tools/soldati/prova.ts prova.png 1 hunni`, poi
  `npm run soldati -- hunni` (senza popolo li rifà tutti, qualche minuto; `-- hunni corsa` solo quell'azione).

### 9.6 L'assedio: mura, torri e macchine

Richiesta dell'utente (2026-12-26), sul modello della città di Alto Medioevo: campo più largo, nemici da ovest, mura romane.

- **La vista:** il motore lavora su un piano (x verso il nemico, y lungo il fronte) e non sa niente dello schermo. L'assedio si
  disegna isometrico, con il fronte a sud-ovest; il campo aperto è visto di fronte e specchiato. In entrambi i nemici stanno a ovest.
- **La città:** un rettangolo di 544x672 unità con otto torri e due porte. Si abbattono la porta principale, gli 8 tratti e le
  4 torri del fronte; gli altri lati nessuno li assalta.
- **Le macchine** (`MACCHINE` in `dati.ts`): gli arieti vanno alla porta (il secondo a un tratto), gli onagri battono da lontano torri e
  tratti. Tutti i popoli hanno almeno un ariete; hanno onagri Vandali, Goti, Unni, Armeni e Persiani. Non contano fra gli uomini,
  né per la rotta né per le perdite della campagna. Le frecce fanno loro poco: si fermano con una sortita o con la cavalleria.
- **L'assalto:** finché non c'è una breccia i fanti nemici seguono le macchine a distanza; se le macchine sono perdute provano la porta a
  mano. La breccia è la porta sfondata o un tratto crollato; una torre caduta non apre un passaggio.
- **La piazza** (richiesta dell'utente, 2026-12-26): i fanti aspettano sul lastricato (`PIAZZA`) e affrontano chi è entrato solo quando
  esce da dietro le mura del fronte (`IN_VISTA`), così lo scontro decisivo si vede. Finché ci sono Romani a terra in città, chi entra va da
  loro prima che dagli arcieri sulle mura, e i tiratori nemici escono allo scoperto prima di tirare. Sortita e cariche non hanno questo limite.
- **Gli arcieri:** gli ausiliari stanno sul camminamento, tre per tratto. Se il tratto crolla cadono e si feriscono; a loro si arriva
  solo da dentro. Ogni torre ha in più un suo arciere, presente anche senza ausiliari: non si può colpire, muore solo con la torre e non è un'unità della campagna.
- **La grafica:** `fortezza-romana/` è disegnata da questo progetto (`npm run fortezza`, meno di un minuto; codice in `tools/soldati/fortezza.ts` e
  `macchine.ts`). Il modello, scelto dall'utente, è Porta San Sebastiano nelle Mura Aureliane: cortina di mattoni ocra, basamento di travertino, torri tonde
  su base quadrata, finestrelle ad arco, merli dalla cima tonda. I crolli hanno 26 fotogrammi. Non legge file di AoE.
- **I fanti barbari** aspettano la breccia al loro posto, fuori dal tiro di torri e mura, finché una macchina lavora; gli arcieri vengono avanti.
  Ogni tanto una squadra (25-45% dei fanti) corre a battere la porta a mano, e torna indietro se ne cade metà (`SQUADRA` in `sim.ts`).
- **Taratura:** `bilancia.ts` (16 battaglie per prova) ha dato gli attaccanti proposti; la tabella delle probabilità in `campagna.ts`
  viene da 1.693 battaglie di `campione.ts`. A forze pari i legati vincono circa 3 assedi su 4 e 2 battaglie in campo aperto su 5.
