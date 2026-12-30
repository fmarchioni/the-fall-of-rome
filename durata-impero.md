# Obiettivo del documento

L'obiettivo di questo documento è fornire informazioni storicamente accurate per poter determinare alla fine del gioco, se al nostro comando l'impero romano ha resistito più o meno a lungo rispetto alla realtà. L'obiettivo più ambizioso è determinare, in base alle provincie possedute, quanto prima o dopo sarebbe caduto l'impero romano.
 
## Province ancora romane nel 450 d.C.

Nel 450 d.C. l'Oriente era ancora intatto, mentre l'Occidente era già mutilato ma ancora in piedi :

* **Interamente romane (Oriente):** *Pontus, Asia, Thracia, Macedonia, Dacia, Orientis, Aegyptus*.
* **Interamente o parzialmente romane (Occidente):**
* **Italia:** ancora saldamente il cuore dell'Impero d'Occidente.
* **Gallia:** solo in parte (il nord-ovest e il sud-est erano controllati da Ezio; il resto era già occupato da Visigoti, Burgundi e Franchi).
* **Hispania:** solo in parte (la fascia orientale/Tarraconense restava romana, il resto era in mano a Svevi e Visigoti).
* **Illyria:** solo in parte (Dalmazia e parte del Norico erano romane, mentre la Pannonia era già stata ceduta agli Unni).


* **Già perdute:**
* **Britannia** (abbandonata dalle legioni intorno al 410 d.C.).
* **Africa** (conquistata dai Vandali tra il 429 e il 439 d.C.).



---

## Calcolo della durata residua dell'Impero Romano

Questa specifica definisce l'algoritmo di fine partita (anno **450 d.C.**) per stimare la **data di caduta stimata** e la **durata residua in anni** dell'Impero Romano in base all'elenco delle province romane rimaste sotto il controllo del giocatore.

Il punto di riferimento storico (baseline) è il **476 d.C.**, anno della caduta reale dell'Impero Romano d'Occidente (26 anni dopo la fine della partita nel 450 d.C.).

---

### Input e Output

#### Input
- `province_superstiti`: insieme/lista di stringhe con i nomi delle province romane ancora controllate dal giocatore nel 450 d.C.
- Valori validi (13 province totali):
  `Italia`, `Gallia`, `Britannia`, `Hispania`, `Illyria`, `Africa`, `Pontus`, `Asia`, `Thracia`, `Macedonia`, `Dacia`, `Orientis`, `Aegyptus`.

*(Nota implementativa: normalizzare l'input in modo case-insensitive ed eventuali province non romane/barbariche conquistate vanno ignorate oppure gestite separatamente).*

#### Output
- `anno_caduta` *(int)*: anno stimato della caduta (minimo `450`).
- `durata_residua` *(int)*: anni di sopravvivenza oltre il 450 d.C. (`anno_caduta - 450`, minimo `0`).
- `delta_storico` *(int)*: differenza in anni rispetto alla data storica del 476 d.C. (`anno_caduta - 476`).
- `fascia_esito` *(string)*: classificazione narrativa del risultato.
- `dettaglio_fattori` *(lista)*: elenco dei bonus e malus applicati per mostrare il riepilogo al giocatore.

---

### Tabelle dei pesi

#### Gruppo A — Province storicamente perdute (in tutto o in parte) entro il 450 d.C.
**Regola:** se la provincia è **PRESENTE** in `province_superstiti`, si **aggiunge** il relativo bonus.

| Provincia | Bonus (anni) | Motivazione storica |
| :--- | :---: | :--- |
| `Africa` | `+60` | Granaio di Roma e principale fonte fiscale dell'Occidente; la sua perdita nel 439 d.C. fu il colpo di grazia economico. |
| `Gallia` | `+35` | Ricca, popolosa e fondamentale cuscinetto difensivo lungo il Reno. |
| `Hispania` | `+25` | Retrovia sicura, ricca di miniere e produzione agricola. |
| `Illyria` | `+20` | Principale bacino di reclutamento militare e ponte terrestre tra Occidente e Oriente. |
| `Britannia` | `+5` | Provincia periferica e costosa da presidiare; impatto limitato sulla tenuta complessiva. |

*Bonus massimo possibile: **+145 anni**.*

#### Gruppo B — Province storicamente ancora romane nel 450 d.C.
**Regola:** se la provincia è **ASSENTE** da `province_superstiti` (cioè persa prima del 450 d.C.), si **sottrae** il relativo malus.

| Provincia | Malus (anni) | Motivazione storica |
| :--- | :---: | :--- |
| `Thracia` | `-50` | Ospita Costantinopoli; la sua perdita equivale al collasso del cuore orientale. |
| `Aegyptus` | `-40` | Granaio dell'Oriente e prima fonte di gettito fiscale per Costantinopoli. |
| `Asia` | `-35` | Regione più urbanizzata e fiscalmente produttiva dell'Anatolia. |
| `Orientis` | `-30` | Frontiera persiana (Antiochia/Siria) e snodo delle rotte commerciali orientali. |
| `Italia` | `-26` | Cuore politico dell'Occidente; la sua perdita anticipa subito la fine dell'Impero d'Occidente. |
| `Pontus` | `-20` | Controllo del Mar Nero e scudo verso Armenia e Persia. |
| `Macedonia` | `-15` | Snodo marittimo egeo e fianco meridionale di Costantinopoli. |
| `Dacia` | `-10` | Cuscinetto danubiano a difesa dei Balcani. |

*Malus massimo possibile: **-226 anni**.*

---

### Formula di calcolo

```text
ANNO_FINE_GIOCO = 450
ANNO_BASELINE   = 476

bonus_totale = somma(BONUS[p] per ogni p in GRUPPO_A se p è in province_superstiti)
malus_totale = somma(MALUS[p] per ogni p in GRUPPO_B se p NON è in province_superstiti)

anno_grezzo = ANNO_BASELINE + bonus_totale - malus_totale

se province_superstiti è vuoto oppure anno_grezzo <= ANNO_FINE_GIOCO:
    anno_caduta = 450
altrimenti:
    anno_caduta = anno_grezzo

durata_residua = anno_caduta - ANNO_FINE_GIOCO
delta_storico  = anno_caduta - ANNO_BASELINE