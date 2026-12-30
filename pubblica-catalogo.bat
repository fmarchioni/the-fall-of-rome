@echo off
rem ============================================================================
rem  Installa un gioco nel catalogo Commodore 64 (C:\c64) e rigenera home.html.
rem  Istruzioni complete: CATALOGO-C64.md
rem
rem  Uso: pubblica-catalogo.bat [cartella-catalogo] [nopausa]
rem       senza argomenti installa in C:\c64, apre il catalogo e attende un tasto.
rem
rem  Per un altro gioco si modifica SOLO il blocco CONFIGURAZIONE qui sotto.
rem  Questo file deve restare solo ASCII, con fine riga CRLF.
rem ============================================================================
setlocal
cd /d "%~dp0"

rem ---------------------------------------------------------- CONFIGURAZIONE
rem Nome della cartella del gioco dentro il catalogo (minuscole, senza spazi).
set "GIOCO_ID=fall-of-rome"
rem Cartella del progetto il cui CONTENUTO viene copiato nel catalogo
rem (deve contenere la pagina indicata in "avvio" dentro gioco.json).
set "SORGENTE=dist-standalone"
rem Cartella con gioco.json, descrizione.txt e anteprima.png.
set "SCHEDA=catalogo"
rem File in piu' da copiare accanto al gioco, separati da ; (vuoto = nessuno).
set "EXTRA=tools\LEGGIMI.txt"
rem Comando che prepara SORGENTE prima della copia (vuoto = nessuno).
rem Se il programma (prima parola) non e' installato, il passo viene saltato.
set "BUILD=npm run build:standalone"
rem ------------------------------------------------------ FINE CONFIGURAZIONE

set "CATALOGO=%~1"
if "%CATALOGO%"=="" set "CATALOGO=C:\c64"

rem 1. Prepara il gioco
if not "%BUILD%"=="" (
  for /f "tokens=1" %%c in ("%BUILD%") do where %%c >nul 2>nul
  if errorlevel 1 (
    echo Comando di build non disponibile: uso i file gia' pronti in %SORGENTE%.
  ) else (
    echo Preparo il gioco: %BUILD%
    call %BUILD%
    if errorlevel 1 goto :errore
  )
)

rem 2. Installa nel catalogo e rigenera home.html (script PowerShell in fondo a questo file)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$f='%~f0'; $s=[IO.File]::ReadAllText($f); $m='#'+'#POWERSHELL#'+'#'; $i=$s.LastIndexOf($m); if ($i -lt 0) { throw 'script mancante' }; Invoke-Expression $s.Substring($i + $m.Length)"
if errorlevel 1 goto :errore

echo.
echo Fatto. Catalogo: %CATALOGO%\home.html
echo.
if "%~2"=="" (
  start "" "%CATALOGO%\home.html"
  pause
)
exit /b 0

:errore
echo.
echo Installazione non riuscita.
if "%~2"=="" pause
exit /b 1

##POWERSHELL##
# --------------------------------------------------------------------------
# Generatore del catalogo C64, versione 1. Identico in ogni gioco: se si
# modifica, va aggiornato in tutti gli installa-c64.bat (l'ultimo eseguito
# riscrive home.html per tutti). Legge la configurazione dalle variabili
# d'ambiente impostate dalla parte batch qui sopra.
# --------------------------------------------------------------------------
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding $false
$progetto = (Get-Location).Path
$catalogo = $env:CATALOGO
$id = $env:GIOCO_ID
if ($id -notmatch '^[a-z0-9][a-z0-9._-]*$') { throw "GIOCO_ID non valido: '$id' (minuscole, cifre, . _ -)" }
$sorgente = Join-Path $progetto $env:SORGENTE
$scheda = Join-Path $progetto $env:SCHEDA

# ---------------------------------------------------------------- controlli
$jsonScheda = Join-Path $scheda 'gioco.json'
if (-not (Test-Path $sorgente -PathType Container)) { throw "manca la cartella del gioco: $sorgente" }
if (-not (Test-Path $jsonScheda)) { throw "manca $jsonScheda" }
$dati = Get-Content -Raw -Encoding UTF8 -Path $jsonScheda | ConvertFrom-Json
if (-not $dati.titolo -or -not $dati.avvio) { throw "gioco.json deve avere almeno 'titolo' e 'avvio'" }
if (-not (Test-Path (Join-Path $sorgente $dati.avvio))) { throw "manca la pagina di avvio $($dati.avvio) in $sorgente" }

# ---------------------------------------------------------------- installazione
$dest = Join-Path $catalogo $id
if (-not (Test-Path $catalogo)) { New-Item -ItemType Directory -Path $catalogo | Out-Null }
if (Test-Path $dest) { Write-Host "Aggiorno $dest" } else { New-Item -ItemType Directory -Path $dest | Out-Null; Write-Host "Creata $dest" }
Copy-Item -Path (Join-Path $sorgente '*') -Destination $dest -Recurse -Force
foreach ($f in 'gioco.json', 'descrizione.txt', 'anteprima.png') {
  $p = Join-Path $scheda $f
  if (Test-Path $p) { Copy-Item $p $dest -Force } elseif ($f -ne 'gioco.json') { Write-Warning "manca $p" }
}
if ($env:EXTRA) {
  foreach ($e in $env:EXTRA.Split(';')) {
    if (-not $e.Trim()) { continue }
    $p = Join-Path $progetto $e.Trim()
    if (Test-Path $p) { Copy-Item $p $dest -Recurse -Force } else { Write-Warning "file extra assente: $p" }
  }
}

# font della home: copie non modificate dei font Style, se il gioco li porta con se'
$homeFonts = Join-Path $catalogo '_home\fonts'
$fontGioco = Get-ChildItem -Path $dest -Recurse -File -Include 'C64_Pro*-STYLE.woff*', 'license.txt' -ErrorAction SilentlyContinue |
  Where-Object { $_.DirectoryName -like '*fonts' }
if ($fontGioco -and -not (Test-Path (Join-Path $homeFonts 'C64_Pro_Mono-STYLE.woff2'))) {
  New-Item -ItemType Directory -Force -Path $homeFonts | Out-Null
  $fontGioco | ForEach-Object { Copy-Item $_.FullName $homeFonts -Force }
}

# ---------------------------------------------------------------- home.html
function Enc([string]$s) { [System.Net.WebUtility]::HtmlEncode($s) }
function Url([string]$s) { [Uri]::EscapeDataString($s) }

$giochi = @()
foreach ($dir in Get-ChildItem -Path $catalogo -Directory | Where-Object { $_.Name -notlike '_*' }) {
  $json = Join-Path $dir.FullName 'gioco.json'
  if (-not (Test-Path $json)) { continue }
  try { $g = Get-Content -Raw -Encoding UTF8 -Path $json | ConvertFrom-Json }
  catch { Write-Warning "gioco.json non valido in $($dir.Name): ignorato"; continue }
  if (-not $g.titolo -or -not $g.avvio) { Write-Warning "gioco.json incompleto in $($dir.Name): ignorato"; continue }
  $giochi += [pscustomobject]@{ Cartella = $dir.Name; Dati = $g }
}
$giochi = @($giochi | Sort-Object { $_.Dati.titolo })

$schede = foreach ($x in $giochi) {
  $g = $x.Dati
  $base = (Url $x.Cartella) + '/'
  $href = $base + (($g.avvio -split '/' | ForEach-Object { Url $_ }) -join '/')
  $img = if ($g.anteprima) { "<img src=""$base$(Url $g.anteprima)"" alt=""anteprima di $(Enc $g.titolo)"" loading=""lazy"">" } else { '<div class="noimg">NESSUNA ANTEPRIMA</div>' }
  $meta = @($g.genere, $g.giocatori) | Where-Object { $_ } | ForEach-Object { Enc $_ }
  $info = if ($meta) { "<p class=""meta"">$($meta -join ' &middot; ')</p>" } else { '' }
  $sub = if ($g.sottotitolo) { "<p class=""sub"">$(Enc $g.sottotitolo)</p>" } else { '' }
  $desc = if ($g.descrizione) { "<p class=""desc"">$(Enc $g.descrizione)</p>" } else { '' }
  @"
    <a class="game" href="$href">
      <div class="shot">$img</div>
      <div class="body">
        <h2>$(Enc $g.titolo)</h2>
        $sub
        $info
        $desc
        <span class="play">LOAD "$(Enc $g.titolo.ToUpper())",8,1</span>
      </div>
    </a>
"@
}
$n = $giochi.Count
$elenco = if ($n) { $schede -join "`n" } else { '<p class="empty">NESSUN GIOCO INSTALLATO.</p>' }
$quando = Get-Date -Format 'dd/MM/yyyy HH:mm'
$conteggio = if ($n -eq 1) { '1 GIOCO INSTALLATO' } else { "$n GIOCHI INSTALLATI" }

$pagina = @'
<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Catalogo C64</title>
<style>
  @font-face { font-family: 'C64 Pro Mono'; src: url('_home/fonts/C64_Pro_Mono-STYLE.woff2') format('woff2'), url('_home/fonts/C64_Pro_Mono-STYLE.woff') format('woff'); }
  :root { --border: #6c5eb5; --screen: #352879; --ink: #b3acec; --hi: #ffffff; --gold: #b8c76f; }
  * { box-sizing: border-box; }
  html { background: var(--border); }
  body {
    margin: 0 auto; max-width: 1180px; min-height: 100vh; padding: 28px 28px 40px;
    background: var(--screen); color: var(--ink);
    font: 15px/1.6 'C64 Pro Mono', ui-monospace, monospace; -webkit-font-smoothing: none;
    border-left: 32px solid var(--border); border-right: 32px solid var(--border);
    overflow-wrap: anywhere;
  }
  header { text-align: center; margin-bottom: 26px; }
  header h1 { margin: 0; font-size: 18px; font-weight: normal; color: var(--ink); letter-spacing: 1px; }
  header p { margin: 4px 0 0; }
  .ready { text-align: left; margin-top: 18px; }
  .cursor { display: inline-block; width: .75em; height: 1.1em; background: var(--ink); vertical-align: text-bottom; animation: blink 1s steps(1) infinite; }
  @keyframes blink { 50% { opacity: 0; } }
  .games { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; }
  .game {
    display: grid; grid-template-columns: minmax(0, 440px) minmax(0, 1fr); color: inherit; text-decoration: none;
    border: 3px solid var(--border); background: #40318d; transition: transform .12s, border-color .12s;
  }
  .game:hover, .game:focus-visible { border-color: var(--gold); transform: translateY(-3px); outline: none; }
  .shot { aspect-ratio: 1100 / 860; background: #000; overflow: hidden; border-right: 3px solid var(--border); }
  .shot img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
  .noimg { height: 100%; display: grid; place-items: center; color: var(--border); }
  .body { padding: 16px 18px; display: flex; flex-direction: column; gap: 8px; }
  .body h2 { margin: 0; font-size: 20px; font-weight: normal; color: var(--hi); text-transform: uppercase; }
  .body p { margin: 0; }
  .sub { color: var(--gold); font-size: 13px; }
  .meta { font-size: 11px; }
  .desc { font-size: 12px; line-height: 1.7; color: var(--hi); opacity: .85; flex: 1; }
  .play { margin-top: 8px; color: var(--gold); font-size: 13px; }
  .game:hover .play::after, .game:focus-visible .play::after { content: ' \2588'; animation: blink 1s steps(1) infinite; }
  .empty { text-align: center; }
  footer { margin-top: 30px; font-size: 11px; text-align: center; opacity: .7; }
  @media (max-width: 820px) {
    .game { grid-template-columns: minmax(0, 1fr); }
    .shot { border-right: 0; border-bottom: 3px solid var(--border); }
  }
  @media (prefers-reduced-motion: reduce) { .cursor, .play::after { animation: none !important; } .game { transition: none; } }
</style>
</head>
<body>
<header>
  <h1>**** CATALOGO GIOCHI COMMODORE 64 ****</h1>
  <p>64K RAM SYSTEM &nbsp;{{CONTEGGIO}}</p>
  <p class="ready">READY.<br><span class="cursor" aria-hidden="true"></span></p>
</header>
<main class="games">
{{ELENCO}}
</main>
<footer>Pagina generata il {{QUANDO}} da installa-c64.bat &middot; font C64 Pro Mono (c) Style, style64.org</footer>
</body>
</html>
'@
$pagina = $pagina.Replace('{{ELENCO}}', $elenco).Replace('{{CONTEGGIO}}', $conteggio).Replace('{{QUANDO}}', $quando)
[System.IO.File]::WriteAllText((Join-Path $catalogo 'home.html'), $pagina, $utf8)
Write-Host "Installato in $dest"
Write-Host "Catalogo aggiornato: $(Join-Path $catalogo 'home.html') ($conteggio)"
