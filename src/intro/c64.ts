// Lo schermo del Commodore 64: l'accensione, il comando che si scrive da solo, il gioco del 1984, e i pixel che spariscono.

const VIOLA = '#6c5eb5', BLU = '#352879', BORDO_GIOCO = '#67372d';
/** La schermata del gioco (intro/c64.png), in pixel: intro.css usa le stesse misure per mettere sotto la mappa nuova. */
const LARGA = 1362, ALTA = 862;
/** Un carattere dello schermo, 40 x 25, nella scala della schermata. */
const CELLA = 32;
/** I 16 colori del Commodore 64. */
const COLORI = ['#000000', '#ffffff', '#883932', '#67b6bd', '#8b3f96', '#55a049', '#40318d', '#bfce72', '#8b5429', '#574200', '#b86962', '#505050', '#787878', '#94e089', '#7869c4', '#9f9f9f'];

export interface C64 {
  /** Scrive una riga (da 0 a 24) tutta insieme. */
  scrivi(riga: number, testo: string): void;
  /** Il cursore lampeggiante, in quella riga dopo il testo; undefined lo toglie. */
  cursore(riga?: number): void;
  /** Le strisce colorate del caricamento, a tutto schermo. */
  strisce(ms: number, verticali: boolean): Promise<void>;
  gioco(img: HTMLImageElement): void;
  /** Toglie i pixel a caso finché non resta niente. */
  sparisci(ms: number): Promise<void>;
}

export function creaC64(canvas: HTMLCanvasElement): C64 {
  const c = canvas.getContext('2d')!, righe: string[] = [];
  let cursore: number | undefined, img: HTMLImageElement | undefined, colonne = 0;
  /** I blocchi già tolti sono i primi `tolti` di `blocchi`. */
  let blocchi: number[] = [], tolti = 0;

  const togli = (da: number, a: number) => {
    const lato = canvas.width / colonne;
    for (let i = da; i < a; i++) {
      const x = blocchi[i] % colonne, y = Math.floor(blocchi[i] / colonne);
      c.clearRect(Math.floor(x * lato), Math.floor(y * lato), Math.ceil(lato), Math.ceil(lato));
    }
  };
  const disegna = () => {
    const u = Math.min(canvas.width / LARGA, canvas.height / ALTA);
    c.fillStyle = img ? BORDO_GIOCO : VIOLA;
    c.fillRect(0, 0, canvas.width, canvas.height);
    const x0 = canvas.width / 2, y0 = canvas.height / 2;
    if (img) c.drawImage(img, x0 - (LARGA / 2) * u, y0 - (ALTA / 2) * u, LARGA * u, ALTA * u);
    else {
      const k = CELLA * u, x = x0 - 20 * k, y = y0 - 12.5 * k;
      c.fillStyle = BLU;
      c.fillRect(x, y, 40 * k, 25 * k);
      c.fillStyle = VIOLA;
      c.font = `${k}px 'C64 Pro Mono', monospace`;
      c.textBaseline = 'top';
      righe.forEach((t, r) => [...t].forEach((ch, i) => c.fillText(ch, x + i * k, y + r * k)));
      if (cursore !== undefined && performance.now() % 700 < 350) c.fillRect(x + (righe[cursore]?.length ?? 0) * k, y + cursore * k, k, k);
    }
    if (tolti) togli(0, tolti);
  };
  const misura = () => {
    canvas.width = Math.round(innerWidth * devicePixelRatio);
    canvas.height = Math.round(innerHeight * devicePixelRatio);
    disegna();
  };
  addEventListener('resize', misura);
  misura();
  const lampeggio = setInterval(() => cursore !== undefined && disegna(), 60);

  return {
    scrivi(riga, testo) { righe[riga] = testo; disegna(); },
    cursore(riga) { cursore = riga; disegna(); },
    async strisce(ms, verticali) {
      cursore = undefined;
      const fine = performance.now() + ms;
      while (performance.now() < fine) {
        const lungo = verticali ? canvas.width : canvas.height, u = lungo / 200;
        let prima = '';
        for (let p = 0; p < lungo;) {
          // Quasi tutte sottili, ogni tanto una larga; mai due vicine uguali.
          const spessa = Math.ceil(u * (Math.random() < 0.15 ? 5 + Math.random() * 7 : 0.6 + Math.random() * 2.4));
          let colore = prima;
          while (colore === prima) colore = COLORI[Math.floor(Math.random() * COLORI.length)];
          c.fillStyle = prima = colore;
          if (verticali) c.fillRect(p, 0, spessa, canvas.height);
          else c.fillRect(0, p, canvas.width, spessa);
          p += spessa;
        }
        await new Promise((r) => setTimeout(r, 70));
      }
    },
    gioco(immagine) { img = immagine; cursore = undefined; clearInterval(lampeggio); disegna(); },
    async sparisci(ms) {
      colonne = 130;
      // Righe in più: la finestra può diventare più alta durante l'effetto.
      blocchi = Array.from({ length: colonne * Math.ceil((colonne * canvas.height) / canvas.width + 1) }, (_, i) => i);
      for (let i = blocchi.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [blocchi[i], blocchi[j]] = [blocchi[j], blocchi[i]];
      }
      const inizio = performance.now();
      await new Promise<void>((fatto) => {
        const passo = () => {
          const t = Math.min(1, (performance.now() - inizio) / ms), n = Math.floor(blocchi.length * t ** 1.4);
          togli(tolti, n);
          tolti = n;
          if (t < 1) requestAnimationFrame(passo);
          else fatto();
        };
        passo();
      });
      removeEventListener('resize', misura);
      canvas.remove();
    },
  };
}
