// Pagina introduttiva, per ora a parte (intro.html): un Commodore 64 carica il gioco del 1984, che si sgretola in pixel
// sopra la mappa di oggi; poi video, musica, titolo e due pagine di racconto. Dura circa un minuto e un quarto.
// intro.html?ritmo=3 la fa scorrere tre volte più in fretta, per provarla; ?strisce=orizzontali gira quelle del caricamento.
import { MAPPA } from '../ui/mappa';
import { creaC64 } from './c64';

/** Durate in millisecondi. */
const TASTO = 130, STRISCE = 3500, GIOCO = 4500, PIXEL = 5500, TITOLO = 6000, PARAGRAFO = 7500, STACCO = 1100, USCITA = 2500; // USCITA è anche in intro.css
const VOLUME = 0.6;

const parametri = new URLSearchParams(location.search);
const ritmo = Number(parametri.get('ritmo')) || 1;
const attesa = (ms: number) => new Promise<void>((r) => setTimeout(r, ms / ritmo));

const intro = document.getElementById('intro')!;
const video = intro.querySelector('video')!;
const invito = intro.querySelector<HTMLElement>('.audio')!;
const titolo = intro.querySelector<HTMLElement>('.titolo')!;
const musica = new Audio('intro/intro_music.mp3');
musica.loop = true;

/**
 * Il browser può rifiutare l'audio finché non si clicca o si preme un tasto. Si prova subito, a volume zero, così l'invito
 * compare già sullo schermo del Commodore e la musica può partire al momento giusto.
 */
let svelata = false, uscita = false;
async function suona(): Promise<void> {
  if (uscita) return;
  musica.volume = svelata ? VOLUME : 0;
  try {
    await musica.play();
    invito.hidden = true;
    if (!svelata) {
      musica.pause();
      musica.currentTime = 0;
    }
  } catch (e) {
    // AbortError: una pausa arrivata prima dell'avvio, non un rifiuto.
    if ((e as DOMException).name === 'NotAllowedError') invito.hidden = false;
  }
}
for (const gesto of ['pointerdown', 'keydown'] as const) addEventListener(gesto, () => { if (!invito.hidden) void suona(); });

/** Verso il gioco: musica e schermo calano insieme, poi si cambia pagina; index.html riparte dal nero. */
function esci(meta: string): void {
  if (uscita) return;
  uscita = true;
  invito.hidden = true;
  intro.classList.add('uscita');
  const inizio = performance.now(), volume = musica.volume;
  const cala = setInterval(() => {
    const t = Math.min(1, (performance.now() - inizio) / USCITA);
    musica.volume = volume * (1 - t);
    if (t < 1) return;
    clearInterval(cala);
    musica.pause();
    try { sessionStorage.setItem('da-intro', '1'); } catch { /* senza, il gioco compare subito */ }
    location.href = meta;
  }, 40);
}
for (const a of Array.from(intro.querySelectorAll<HTMLAnchorElement>('.entra, .salta'))) a.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return; // in un'altra scheda
  e.preventDefault();
  esci(a.href);
});
// Tornando indietro dal gioco il browser può ripescare la pagina già nera.
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

async function carica(c64: ReturnType<typeof creaC64>): Promise<void> {
  const batti = async (riga: number, testo: string) => {
    for (let i = 1; i <= testo.length; i++) {
      c64.scrivi(riga, testo.slice(0, i));
      await attesa(TASTO * (0.6 + Math.random() * 0.9));
    }
  };
  c64.scrivi(1, '    **** COMMODORE 64 BASIC V2 ****');
  c64.scrivi(3, ' 64K RAM SYSTEM  38911 BASIC BYTES FREE');
  c64.scrivi(5, 'READY.');
  c64.cursore(6);
  await attesa(2000);
  await batti(6, 'LOAD "*",8,1');
  await attesa(500);
  c64.cursore();
  c64.scrivi(8, 'SEARCHING FOR *');
  await attesa(1500);
  c64.scrivi(9, 'LOADING');
  await attesa(2200);
  c64.scrivi(10, 'READY.');
  c64.cursore(11);
  await attesa(700);
  await batti(11, 'RUN');
  await attesa(500);
  // Lampeggiano: chi ha chiesto meno movimento non le vede.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) await c64.strisce(STRISCE / ritmo, parametri.get('strisce') !== 'orizzontali');
}

async function racconta(pagina: HTMLElement): Promise<void> {
  pagina.classList.add('aperta');
  await attesa(800);
  for (const p of Array.from(pagina.querySelectorAll('p'))) {
    p.classList.add('letta');
    await attesa(PARAGRAFO);
  }
  pagina.classList.remove('aperta');
  await attesa(STACCO);
}

const schermata = new Image(), nuova = intro.querySelector<HTMLImageElement>('.mappa img')!;
schermata.src = 'intro/c64.png';
nuova.src = MAPPA;
void suona();
await document.fonts.load("32px 'C64 Pro Mono'", 'READY.').catch(() => undefined);
const c64 = creaC64(intro.querySelector('canvas')!);
await carica(c64);
await Promise.all([schermata, nuova].map((i) => i.decode().catch(() => undefined)));
c64.gioco(schermata);
await attesa(GIOCO);

// Sotto i pixel che spariscono la mappa nuova è al posto della vecchia; quando sono quasi finiti scivola a destra.
svelata = true;
intro.classList.add('svelata');
void video.play().catch(() => undefined);
void suona();
const pixel = c64.sparisci(PIXEL / ritmo);
await attesa(PIXEL * 0.75);
intro.classList.add('spostata');
await pixel;
await attesa(1000);
titolo.classList.add('visibile');
await attesa(TITOLO);
titolo.classList.remove('visibile');
intro.classList.add('racconto');
await attesa(STACCO);
for (const pagina of Array.from(intro.querySelectorAll<HTMLElement>('.pagina'))) await racconta(pagina);
intro.classList.remove('racconto');
intro.classList.add('fine');
titolo.classList.add('visibile');
