# Catalogo giochi Commodore 64: come installare un gioco

Istruzioni per aggiungere un gioco del progetto corrente al catalogo personale in `C:\c64`. Si usano in ogni progetto di gioco C64, insieme a `installa-c64.bat`. Copia entrambi i file nella radice del progetto, poi segui i passi qui sotto.

## Come funziona il catalogo

```
C:\c64\
  home.html            pagina del catalogo (generata, non modificarla a mano)
  _home\fonts\         font della home (cartelle che iniziano con _ sono riservate)
  <id-gioco>\          una cartella per gioco
    gioco.json         scheda del gioco: la home legge questo file
    descrizione.txt    descrizione leggibile
    anteprima.png      screenshot del gioco
    ...                file del gioco (pagina di avvio, risorse)
```

`installa-c64.bat`:
1. prepara il gioco con il comando di build, se configurato e disponibile;
2. copia il gioco e la sua scheda in `C:\c64\<id-gioco>\`, creando la cartella se manca;
3. rigenera `home.html` leggendo il `gioco.json` di **tutte** le cartelle del catalogo.

Ogni installazione aggiorna quindi la home con tutti i giochi presenti.

**Il catalogo deve essere portabile.** `C:\c64` si comprime in uno zip e si apre su un altro PC, anche non Windows, senza installare niente: niente Node.js, niente server, niente internet. Per questo:
- `home.html` e i giochi usano solo percorsi relativi e funzionano aperti con doppio clic (`file://`);
- ogni dipendenza (librerie, dati, stili) sta **dentro** la cartella del gioco, meglio ancora dentro la sua pagina;
- `installa-c64.bat`, Node.js e gli strumenti di build servono solo sul PC dove si pubblica, mai per giocare.

## Passi per un nuovo gioco

### 1. Scegli l'id e verifica la pagina di avvio

- **id**: il nome della cartella nel catalogo. Solo minuscole, cifre, `.`, `_`, `-` (es. `zak-mckracken`). Non deve coincidere con quello di un altro gioco già in `C:\c64`, a meno che non sia lo stesso gioco.
- **Pagina di avvio**: deve essere una pagina HTML che funziona aperta con doppio clic dal disco (`file://`), senza server e senza internet. Usa solo percorsi relativi.
  - Un progetto Vite va costruito come file singolo, oppure con `base: './'`.
  - Se il gioco esiste solo come `.d64` o `.prg`, senza una pagina HTML, fermati e chiedi all'utente come procedere.
- **Cosa non funziona da `file://`**, e come rimediare:
  - `<script type="module" src="...">` e gli `import` tra file separati: il browser li blocca. Rimedio: un bundler che produca un file singolo, oppure (senza dipendenze) un import map con i moduli come URL `data:`, come fa `tools/impacchetta.js` in `C:\progetti\zork`. Un `<script type="module">` scritto dentro la pagina invece funziona.
  - `fetch()` di file locali (JSON, testi): il browser li blocca. Rimedio: mettere i dati nella pagina (`<script>window.DATI = {...}</script>`) e leggerli da lì.
  - Librerie da CDN e font da Google Fonts: senza internet non arrivano. Le librerie vanno copiate nel progetto e incluse; per i font serve un ripiego sui font di sistema, oppure i file dei font nella cartella del gioco (se la licenza lo permette).
- **Salvataggi**: `localStorage` funziona anche da `file://`, ma Chrome lo condivide tra **tutte** le pagine aperte dal disco. Ogni gioco usi quindi chiavi con un prefisso proprio (es. `alto-medioevo:`). I salvataggi restano nel browser del PC su cui si gioca: lo zip del catalogo non li porta con sé.
- **Prova di portabilità**: apri la pagina installata con doppio clic, con la rete staccata, e controlla la console del browser (F12): non devono esserci errori di caricamento.

### 2. Crea la cartella della scheda (consigliata: `catalogo\`)

Deve contenere tre file.

**`gioco.json`** (UTF-8):

```json
{
  "titolo": "Nome del gioco",
  "sottotitolo": "Una riga di presentazione",
  "genere": "Avventura grafica",
  "giocatori": "1",
  "avvio": "index.html",
  "anteprima": "anteprima.png",
  "descrizione": "Tre o quattro frasi: di cosa parla il gioco e come si gioca."
}
```

- Obbligatori: `titolo` e `avvio`, cioè il percorso della pagina relativo alla cartella del gioco installata.
- Gli altri campi sono facoltativi: se mancano, la scheda della home li omette.
- La descrizione va scritta con parole proprie: non copiare i testi originali del gioco.

**`descrizione.txt`** (UTF-8 con fine riga CRLF, così si apre bene nel Blocco note). È una scheda più lunga, per chi apre la cartella:
- titolo e sottotitolo;
- genere, giocatori e come si avvia;
- il gioco in breve: obiettivo e fasi principali;
- note: origine della ricostruzione, crediti di font e risorse con la loro licenza.

**`anteprima.png`**: uno screenshot vero del gioco in una schermata riconoscibile. Formato consigliato 1100×860; la home ritaglia dall'alto con quelle proporzioni. Esempio con Chrome headless:

```
"C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --disable-gpu --allow-file-access-from-files --hide-scrollbars --window-size=1100,860 --virtual-time-budget=8000 --screenshot="C:\percorso\catalogo\anteprima.png" "file:///C:/percorso/della/pagina.html"
```

- Per un gioco in WebGL (3D) togli `--disable-gpu` e aggiungi `--use-angle=swiftshader --enable-unsafe-swiftshader`, altrimenti la scena resta nera. Il disegno via processore è pesante: una sola foto, anche più piccola con le stesse proporzioni (es. 690×540).
- Per catturare una schermata di gioco e non il menu iniziale, crea **una copia temporanea** della pagina in una cartella di lavoro. In quella copia aggiungi prima di `</body>` uno script che clicca i pulsanti necessari, poi fotografa la copia.
- Non modificare mai i file originali del gioco.
- Guarda lo screenshot prima di usarlo.

### 3. Adatta `installa-c64.bat`

Il file si può rinominare per il progetto (es. `pubblica-catalogo.bat`): conta il contenuto, non il nome.

Modifica **solo** il blocco `CONFIGURAZIONE` in cima al file:

| Variabile | Significato | Esempio |
|---|---|---|
| `GIOCO_ID` | cartella del gioco nel catalogo | `zak-mckracken` |
| `SORGENTE` | cartella del progetto il cui **contenuto** va copiato; deve contenere la pagina `avvio` | `dist` |
| `SCHEDA` | cartella con `gioco.json`, `descrizione.txt`, `anteprima.png` | `catalogo` |
| `EXTRA` | file in più da copiare accanto al gioco, separati da `;` (vuoto = nessuno) | `LEGGIMI.txt` |
| `BUILD` | comando che prepara `SORGENTE` (vuoto = nessuno); se la prima parola non è installata il passo si salta | `npm run build` |

**Regole per il file `.bat`**
- Non modificare la parte sotto `##POWERSHELL##`. È il generatore della home, identico per tutti i giochi; si aggiorna solo come descritto in fondo.
- Il file deve restare **solo ASCII** e con **fine riga CRLF**. Windows PowerShell 5.1 legge male le accentate, e `cmd` richiede CRLF.
- Quando modifichi il file da riga di comando, controlla che le barre rovesciate dei percorsi (`tools\catalogo`) non vadano perse. Dopo la modifica rileggi il blocco di configurazione.

### 4. Installa e verifica

- Lancia `installa-c64.bat` con doppio clic. Installa in `C:\c64`, apre il catalogo e attende un tasto.
- Da riga di comando, `cmd /c "<percorso completo>\installa-c64.bat" C:\c64 nopausa` non apre il browser e non si ferma. Il primo argomento sceglie un altro catalogo, utile per le prove; il secondo, qualunque, toglie la pausa.
- Lo script si ferma con un messaggio chiaro se mancano la cartella del gioco, `gioco.json` o la pagina di avvio, o se `GIOCO_ID` non è valido.
- Per fare prove senza toccare il catalogo vero, copia `C:\c64` in una cartella temporanea e passala come primo argomento.

**Controlli finali**
1. `C:\c64\<id>\` contiene la pagina di avvio, `gioco.json`, `descrizione.txt` e `anteprima.png`.
2. `C:\c64\home.html` elenca il nuovo gioco **e** quelli che c'erano già.
3. Cliccando la scheda, il gioco si apre e funziona dal disco.

**Cosa non fare**
- Non toccare le cartelle degli altri giochi in `C:\c64`, né `_home`.
- Non modificare `home.html` a mano.

## Aggiornare, togliere, portare via

- **Aggiornare un gioco**: rilancia il suo script. I file vengono sovrascritti, ma quelli che non esistono più nel progetto restano nella cartella del catalogo. Se hai tolto o rinominato file, cancella prima `C:\c64\<id>\`.
- **Togliere un gioco**: cancella `C:\c64\<id>\`, poi rilancia lo script di un gioco qualunque per rigenerare la home.
- **Portare il catalogo su un altro PC**: comprimi `C:\c64` in uno zip, estrailo dove vuoi e apri `home.html`. Non serve che il percorso resti `C:\c64`.

## Giochi nel catalogo

| id | progetto | script |
|---|---|---|
| `alto-medioevo` | `C:\progetti\alto-medioevo` | `pubblica-catalogo.bat` |
| `dungeon-3d` | `C:\progetti\zork` | `pubblica-catalogo.bat` (build: `node tools\impacchetta.js` → `pubblica\`, scheda in `tools\catalogo\`) |
| `fall-of-rome` | `C:\progetti\fall-of-rome` | `pubblica-catalogo.bat` |

Aggiungi una riga quando installi un gioco nuovo: serve per sapere dove aggiornare il generatore della home.

## Font della home

La home usa il font "C64 Pro Mono" di Style (style64.org) da `C:\c64\_home\fonts\`, se presente; altrimenti un carattere monospaziato di riserva. Lo script copia i font in `_home\fonts` la prima volta che un gioco installato li porta con sé, in una sottocartella `fonts` con i nomi originali `C64_Pro*-STYLE.woff*` e `license.txt`.

La licenza di Style richiede:
- file non modificati e con i nomi originali;
- distribuzione solo in software gratuito;
- nessuna conversione in base64.

## Aggiornare il generatore della home

Il generatore è la parte del `.bat` sotto `##POWERSHELL##` e porta un numero di versione nel commento iniziale. L'ultimo gioco installato riscrive la home per tutti, quindi se lo cambi:
1. alza la versione;
2. copia la stessa parte negli script di tutti i giochi (vedi la tabella "Giochi nel catalogo": il nome dello script può variare);
3. evita che giochi diversi producano pagine diverse.

L'originale è in `C:\progetti\alto-medioevo\pubblica-catalogo.bat`, il primo gioco del catalogo (nei progetti lo script si chiama `pubblica-catalogo.bat`; `installa-c64.bat` è il nome generico usato in questa guida).
