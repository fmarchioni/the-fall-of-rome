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

## Rifare le prove

- `CAMPIONE=tools/aoe/out/campione.txt npx vite-node tools/aoe/partite.ts 200 corrompi 1`: battaglie pescate, pochi secondi. `PROVA='{"engaged":{...}}'` prova altri valori.
- `npx vite-node tools/aoe/partite.ts 5 corrompi 1`: battaglie vere, più partite in parallelo.
- `npx vite-node tools/aoe/orde.ts <file>`: riscrive `orde-barbariche.md` dalle righe di `partite.ts`.
