# Calibrazione storica (modalità comandante)

Richiesta dall'utente il 2026-12-26: tarare il gioco sulla storia, anche a costo di staccarsi dalle regole originali.
Vale per la **modalità comandante** (`state.history`). Classico e moderno restano come prima. Le partite in modalità comandante
salvate con la prima calibrazione seguono il nuovo calendario, ma con le forze che avevano già.

Fonti (scritte da Gemini, non verificate una per una): `risposta-gemini-orde.md`, `risposta-diplomazia.md`. Durata dell'impero: `durata-impero.md`.

## Orde (`src/data/history.ts`, `src/core/assaults.ts`)

- **Calendario** (`ASSAULTS`) al posto delle migrazioni casuali: chi, dove, in quali turni, con quanta forza e probabilità.
- **1 tribù = 100 guerrieri**; forze iniziali del 395 dalla tabella 5 della fonte. "Vandali" sono tutta la coalizione del 406 (280);
  dal 435 fanno le veci degli Svevi in Hispania. "Alemanni" fanno anche i Franchi. Mancano gli Isauri.
- **Quota in battaglia** (`engaged`): delle grandi orde (`horde`) combatte solo una parte, diversa per provincia. L'equivalenza
  della fonte "1 esercito = 50 tribù" non è usata: sul campo un'unità romana vale circa 2 tribù. Le razzie contano per intero.
- **Le orde si spostano intere** alla meta successiva, anche da una provincia romana. Restano solo con foedus, ingaggio o tributo annuo.
- **Razziatori** (`raiders`: Unni, Persiani, Alemanni, Berberi, Arabi, Picti, Scoti, Armeni): tornano a casa il turno dopo.
- Se Roma occupa la terra d'origine di un popolo, da lì non parte più nessuno.
- I Vandali in rivolta non saltano più nella provincia vicina: dall'Africa finivano in Egitto.

## Trattative per provincia (`src/data/talks.ts`)

- Ogni provincia ha le sue proposte, con prezzi e anni. Chi non è in tabella combatte, o si corrompe con poche speranze.
- Nuove: **comando romano** (pace 3 turni), **trattato di confine** (1 denaro, 3 turni), **Unni assoldati** (metà del popolo eliminata,
  una volta a turno in tutto l'impero, fino al 435). Tornano visibili passaggio, saccheggio e ingaggio (i Visigoti in Hispania).
- **Spartizione**: foedus che costa metà dell'entrata (Hispania, Illyria, Africa).
- **Corruzione**: riesce al 50/83% dove è facile, 33/67% normale, 17/33% difficile (1 o 2 denari); esclusa dove la fonte dice solo guerra.
- Non usati: matrimonio (Ravenna non lo riconobbe) e ostaggi. L'abbandono resta possibile ovunque, anche dove la fonte lo esclude.

## Durata dell'impero (`estimateFall` in `src/core/victory.ts`)

Pesi e formula di `durata-impero.md`. Tre scelte da confermare:

1. **Gallia, Hispania, Illyria** danno il bonus solo se libere da stranieri. Senza questa regola la mappa storica darebbe il 556 invece del 476.
2. **Nessuna provincia rimasta**: vale l'anno in cui è caduta l'ultima, anche prima del 450.
3. **Fasce di esito**: 450 sconfitta strategica; 451-465 sconfitta parziale; 466-486 risultato storico; 487-526 successo parziale; dal 527 vittoria strategica.

## Risultati

50 partite, semi 1-50, politica `corrompi`, battaglie vere coi legati. Percentuale di partite in cui la provincia è romana nel 450:

| Provincia | Nella storia | Regole originali | Prima calibrazione | Ora |
|---|---|---:|---:|---:|
| Pontus | romana | 80 | 98 | 100 |
| Asia | romana | 92 | 100 | 100 |
| Thracia | romana | 6 | 88 | 100 |
| Macedonia | romana | 24 | 100 | 100 |
| Dacia | romana | 20 | 88 | 100 |
| Orientis | romana | 26 | 94 | 100 |
| Aegyptus | romana | 98 | 100 | 100 |
| Italia | romana | 24 | 100 | 100 |
| Gallia | in parte | 0 | 48 | 70 |
| Hispania | in parte | 32 | 80 | 78 |
| Illyria | in parte | 0 | 50 | 90 |
| Britannia | perduta | 0 | 0 | 0 |
| Africa | perduta | 78 | 10 | 10 |

Anno di caduta: mediana 496, media 495. Risultato storico in 24 partite su 50, nessuna caduta prima del 476.
Con razzie più forti in Britannia nel 395 (persa subito invece che nel 405) la mediana era 476: fra una prova e l’altra balla di circa 20 anni.

I valori sono tarati su chi usa "Auto" e affida le battaglie ai legati. "Auto" tiene da parte circa 4 denari per provincia per le trattative: su 150 partite con battaglie pescate la caduta media resta uguale (494 contro 492).

### 30 dicembre 2026: statiche dirette, nuovo motore, fortini

Col nuovo motore i Romani perdono meno uomini quando vincono, e le statiche si reclutano senza togliere mobili (4 monete):
senza ritocchi l'impero sarebbe caduto in media nel 514 invece che nel 490. Orde ritoccate (`HISTORY.engaged`):
Gallia da 0,035 a 0,057, Tracia da 0,1 a 0,17, Italia da 0,022 a 0,024. La `tenacia` di chi difende le mura è 1 (poi 1,12, da quando i fanti barbari aspettano fuori tiro: su 161 battaglie uguali 93 vittorie contro 94 di prima).

Verifica a battaglie vere (30 partite, politica `corrompi`, legati): **10,10 province romane nel 450** (da 8 a 11), di cui 7,70 senza
nemici; caduta media nel 483. Prima delle modifiche (60 partite): 10,32, 7,58 e 490. Conquiste a battaglie vere, 8 partite per
terra: Armenia presa 8 volte su 8 (11 turni in media), Frisia 1 su 8 (3 turni).

**Conquiste** (100 partite per terra, battaglie pescate, `tools/aoe/conquiste.ts`: tutto l'impero lavora per quella terra e
attacca quando vale almeno 1,4 volte chi la tiene): l'Armenia si prende in 3 partite su 4 e di solito resta; la Frisia nel 40-80%, per
circa 3 turni. Hibernia, Caledonia, Phazania, Helvetia, Moravia, Moesia, Arabia e Persia non si raggiungono mai: nel caso migliore si
arriva a 0,56 di chi le tiene. Germania e Sarmatia non confinano con province romane all'inizio.

### 30 dicembre 2026: intercettare in campo aperto (R-32)

215 battaglie coi legati (`tools/aoe/sortite.ts`): la probabilità mostrata è giusta. A parità di forze il campo è molto più duro delle
mura: con 1,14 volte le forze nemiche si vince il 18% fuori e il 90% dentro; con 1,52 il 58% e il 97%.

Partite intere a battaglie vere, 12 per riga (`SORTITA` in `tools/aoe/partite.ts`):

| Chi gioca | Province nel 450 | Senza nemici | Caduta |
|---|---|---|---|
| Non intercetta mai (30 partite, sopra) | 10,10 | 7,70 | 483 |
| Intercetta con tutti se vince almeno al 60% | 9,83 | 7,67 | 483 |
| Manda sempre una sola unità | 10,33 | 8,00 | 516 |

L'ultima riga era un trucco: sacrificando un'unità si saltava l'assedio di quel turno. **Chiuso** lo stesso giorno: chi vince in campo aperto
attacca subito il forte con probabilità pari alla parte delle sue forze ancora in piedi. Ora chi manda sempre una sola unità cade in media
nel 485 (104 partite), chi non esce mai nel 498 (200 partite), a battaglie pescate.

### 30 dicembre 2026: nuove conquiste (R-33)

Numeri in `src/data/conquests.ts`, tarati sulle durate di `nuove-conquiste.md`. 100 partite per terra, battaglie pescate, tutto l'impero impegnato
a prenderla (`RADUNA=1 CONQUISTA=1.5 OBIETTIVO=...`; 1.3 per Caledonia e Hibernia). "Province" conta solo le 13 iniziali. Fra parentesi le battaglie vere (4-8 partite).

| Terra | Presa | Turni in mano romana | Ancora romana nel 450 | Province nel 450 | Caduta |
|---|---|---|---|---|---|
| nessuna | | | | 9,8 (9,8) | 494 (481) |
| Bosporus | 100% (100) | 10,5 (11,0) | 99% (100) | 9,5 (10,2) | 488 (516) |
| Helvetia | 100% (100) | 6,5 (7,0) | 54% (50) | 8,7 (9,8) | 467 (488) |
| Armenia | 98% (100) | 8,8 (11,0) | 98% (100) | 8,3 (8,8) | 458 (471) |
| Moesia | 100% (100) | 7,0 (7,8) | 88% (100) | 8,4 (8,4) | 465 (469) |
| Frisia | 100% (100) | 5,8 (4,2) | 54% (17) | 8,7 (9,5) | 481 (498) |
| Caledonia | 68% (100) | 1,0 (1,0) | 0% (0) | 10,2 (11,0) | 511 (515) |
| Hibernia | 82% (100) | 3,4 (1,0) | 2% (0) | 10,2 (10,8) | 510 (497) |

I turni contano solo quelli chiusi senza nemici dentro. Le differenze sotto i 15-20 anni di caduta possono essere caso. Moesia regge più di quanto dica
il documento (fino ad Attila, verso il 440), Caledonia meno.

### 30 dicembre 2026: riparazioni del portone (R-35)

25 partite per riga, semi 1-25, politica `corrompi`, battaglie vere coi legati (`RIPARAZIONI` in `tools/aoe/partite.ts`). Province perse sulle 13 iniziali.

| Costo del portone | Perse | Romane nel 450 | Senza nemici | Caduta | Thracia ancora romana |
|---|---|---|---|---|---|
| 0 | 2,24 | 10,76 | 8,64 | 512 | 96% |
| 1 (nel gioco) | 2,48 | 10,52 | 8,40 | 496 | 72% |
| 2 | 2,56 | 10,44 | 8,36 | 494 | 68% |

Il portone cede in quasi metà dei 37 assedi di una partita. Sullo stesso seme la differenza fra 0 e 1 è 0,24 province, con errore 0,14: piccola e vicina al caso.

## Rifare le prove

- `CAMPIONE=tools/aoe/out/campione.txt npx vite-node tools/aoe/partite.ts 200 corrompi 1`: battaglie pescate, pochi secondi. `PROVA='{"engaged":{...}}'` prova altri valori.
- `npx vite-node tools/aoe/partite.ts 5 corrompi 1`: battaglie vere, più partite in parallelo.
- `npx vite-node tools/aoe/orde.ts <file>`: riscrive `orde-barbariche.md` dalle righe di `partite.ts`.

## Estensione al 476 (R-36): prima misura

I capitoli qui sopra descrivono la partita fino al 450. Da ora le partite storiche arrivano al 476. Fonti: `orde-barbariche.md`, corretto con la sezione 7 di `docs/the-fall-of-rome-2027-gemini.md`.

- Assalti dal 455 al 475 aggiunti ad `ASSAULTS`. `onField` parte dalle tribù in battaglia, non dalla forza storica.
- Attila nel 450: 17 tribù in Gallia (erano 13) e 13 in Italia (erano 5). Gli Svevi in Hispania (435-450) sono 12 invece di 20: nei dati restano "Vandali", perché gli Alemanni nel gioco tornano a casa e non occuperebbero la provincia.
- Unni dopo Attila (`HISTORY.hunsKept`): ne resta il 55% nel 455, poi il 75, 70 e 65%, e nel 475 sono stabili.
- I Vandali in Italia dal 445 in poi ripartono al turno dopo (`HISTORY.seaRaiders`): sono razzie dal mare. È una scelta di progetto.

180 partite, semi 1-180, politica `corrompi`, battaglie pescate (`CAMPIONE`), **senza taratura**:

| | Romana a fine partita |
|---|---:|
| Italia | 78% |
| Gallia | 41% |
| Hispania | 53% |
| Illyria | 41% |
| Africa | 1% |
| Thracia | 49% |
| Macedonia | 97% |
| Dacia, Asia, Pontus, Orientis, Aegyptus | 100% |

L'Italia cade nel 22% delle partite: 405 (2 partite), 455 (9), 460 (20), 465 (3), 470 (1), 476 (4). L'obiettivo proposto è circa il 50%. La Thracia, che nella storia resistette, cade troppo spesso: da correggere nella taratura.

### Taratura (R-36)

Ritocchi agli assalti, decisi dopo la prima misura: Odoacre 28 tribù (erano 16), Genserico in Italia +15% (17, 16 e 12 nel 455, 460 e 465), assalti alla Thracia -30% in tutti gli anni.

270 partite, semi 1-270, politica `corrompi`, battaglie pescate:

| | Romana a fine partita |
|---|---:|
| Italia | 49% |
| Gallia | 47% |
| Hispania | 49% |
| Illyria | 42% |
| Africa | 1% |
| Thracia | 83% |
| Macedonia | 99% |
| Dacia, Asia, Pontus, Orientis, Aegyptus | 100% |

L'Italia cade nel 51% delle partite: 455 (21 partite), 460 (38), 465 (9), 470 (1), 476 (68). Vale per il giocatore automatico, che affida le battaglie ai legati.

### Prova: spingere le battaglie chiave verso l'esito storico (non adottata)

Forza dei Romani aumentata nelle battaglie che vinsero davvero (Pollenzo, Fiesole, Arles, Campi Catalaunici) e ridotta in quelle che persero. 240 partite per valore, semi 1-240:

| Spinta | L'Italia cade | Odoacre respinto, quando si combatte |
|---:|---:|---:|
| 0 | 50% | 37% |
| 10% | 68% | 29% |
| 25% | 82% | 19% |

## Il mondo che reagisce (R-37)

270 partite, semi 1-270, politica `corrompi` (nel 476 il giocatore automatico rifiuta le terre a Odoacre, come Oreste), battaglie pescate:

| | Romana a fine partita |
|---|---:|
| Italia | 54% |
| Gallia | 37% |
| Hispania | 38% |
| Illyria | 21% |
| Africa | 2% |
| Thracia | 92% |
| Macedonia | 97% |
| Altre province d'Oriente | 100% |

L'Italia cade nel 46% delle partite: 455 (16 partite), 460 (29), 465 (8), 470 (1), 476 (70). Gallia, Hispania e Illyria calano rispetto a prima perché chi le ha salvate viene ancora attaccato.

Prove forzate, 135 partite ciascuna:

| Che cosa cambia | L'Italia cade | Gallia | Hispania | Africa |
|---|---:|---:|---:|---:|
| Africa rinforzata nel 430 (30 statiche e 60 denari in regalo) | 13% | 32% | 41% | 81% |
| Alarico distrutto in campo aperto | 50% | 73% | 55% | 0% |

Scostamenti dal documento di Gemini:

- **Visigoti sconfitti in Italia:** il giocatore automatico ci riesce sempre, quindi la condizione avrebbe cancellato la storia in ogni partita. Serve batterli in campo aperto, nel 400 e nel 405. L'annullamento vale fino al 476, non solo per il 410 e 415.
- **Attila:** servono quattro vittorie nei Balcani, non due, e salta anche l'assalto all'Italia.
- **Illyria:** tolti gli assalti del 405 e del 425, e quello del 435 è di 12 tribù invece di 16: la provincia di solito in quegli anni è ancora romana.
- **Hispania 430:** gli Svevi restano "Vandali" nei dati, perché gli Alemanni tornano a casa.
- **DOM-05** tolto: non c'è un assalto dei Vandali all'Italia nel 476. **DOM-10** esteso al 465 e 470.
- **Trattative in Italia:** saccheggio concordato e riscatto a Genserico non adottati: con quelli, e con le terre a Odoacre, l'Italia cadeva solo nel 7% delle partite.
