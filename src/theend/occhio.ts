// L'ultima inquadratura del finale: lo zoom entra nell'occhio del soldato, e nella pupilla c'è Roma.
// L'occhio è quello del video, senza ritocchi. È largo una trentina di pixel e da vicino sfoca: per questo la pupilla
// si apre in fretta e Roma copre tutto prima che si noti. Le misure sono in pixel del video (854 x 480).
const W = 854, H = 480, IRIDE = 13.4, ZOOM = 150;
/** L'occhio nel video (secondo, x, y, raggio dell'iride): mentre lo zoom comincia il soldato si sposta e arretra. */
const OCCHIO = [
  [96.73, 406, 127.5, 13.4], [97.03, 403.6, 126.3, 13.8], [97.33, 400, 126, 13.6], [97.53, 393, 126, 13], [97.73, 386, 125.8, 12.2], [97.93, 376, 125.6, 11.5],
  [98.13, 370, 126.6, 11.2], [98.33, 361, 128.8, 10.5], [98.53, 347, 132.9, 9.6], [98.73, 335, 134.4, 9], [98.93, 324, 136.1, 8.7], [99.1, 320, 137, 8.5],
] as const;

const dolce = (x: number, a: number, b: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
function occhioA(s: number): [number, number, number] {
  let i = 1;
  while (i < OCCHIO.length - 1 && s > OCCHIO[i][0]) i++;
  const p = OCCHIO[i - 1], q = OCCHIO[i], u = Math.min(1, Math.max(0, (s - p[0]) / (q[0] - p[0]))), fra = (k: 1 | 2 | 3) => p[k] + (q[k] - p[k]) * u;
  return [fra(1), fra(2), fra(3)];
}

/** Dove sta e quanto è grande ciò che si vede nella pupilla: ci viaggia anche il titolo. x e y in centesimi della larghezza, dal centro. */
export interface NellOcchio { x: number; y: number; scala: number; luce: number }

export function creaOcchio(tela: HTMLCanvasElement, video: HTMLVideoElement, roma: HTMLImageElement): (p: number, dopo: number) => NellOcchio {
  const g = tela.getContext('2d')!, nella = document.createElement('canvas'), n = nella.getContext('2d')!;
  /** p da 0 a 1 è lo zoom; `dopo` i secondi passati dalla fine: Roma continua ad avvicinarsi piano. */
  return (p, dopo) => {
    const largo = Math.min(1920, Math.round(tela.clientWidth * devicePixelRatio)) || W;
    if (tela.width !== largo) { tela.width = largo; tela.height = Math.round(largo * H / W); }
    g.setTransform(largo / W, 0, 0, largo / W, 0, 0);
    g.imageSmoothingQuality = 'high';
    // Parte e arriva piano; in mezzo lo zoom è costante per l'occhio, cioè moltiplica sempre per lo stesso numero.
    const s = ZOOM ** (0.45 * p + 0.55 * dolce(p, 0, 1)), [ex, ey, er] = occhioA(video.currentTime);
    // Il soldato arretra: l'ingrandimento del video compensa, così l'occhio cresce senza esitare.
    const z = Math.max(1, s * IRIDE / er), m = 1 - 1 / z;
    const x = ex + (W / 2 - ex) * m, y = ey + (H / 2 - ey) * m;
    const r = IRIDE * s, rp = r * (0.36 + 1.3 * dolce(s, 5, 42)), tutto = Math.hypot(W, H) / 2 * 1.35;
    if (rp * 0.6 < tutto) g.drawImage(video, ex - x / z, ey - y / z, W / z, H / z, 0, 0, W, H);
    // Roma: riempie la pupilla finché è piccola, poi si ferma a tutto schermo mentre la pupilla continua ad aprirsi.
    const piena = 1.2 * W, rw = ((4.27 * rp) ** -4 + piena ** -4) ** -0.25, rl = rw * (1 + 0.006 * dopo), luce = dolce(s, 3, 12);
    if (luce > 0) {
      // Roma si dissolve verso il bordo della pupilla: nessun contorno disegnato sopra l'occhio.
      nella.width = tela.width; nella.height = tela.height; // la svuota
      n.setTransform(largo / W, 0, 0, largo / W, 0, 0);
      n.imageSmoothingQuality = 'high';
      n.drawImage(roma, x - rl / 2, y - rl * H / W / 2, rl, rl * H / W);
      if (rp * 0.6 < tutto) {
        n.globalCompositeOperation = 'destination-in';
        const bordo = n.createRadialGradient(x, y, rp * 0.6, x, y, rp);
        bordo.addColorStop(0, '#000'); bordo.addColorStop(1, 'transparent');
        n.fillStyle = bordo; n.fillRect(0, 0, W, H);
      }
      g.globalAlpha = luce;
      g.drawImage(nella, 0, 0, W, H);
      g.globalAlpha = 1;
    }
    return { x: (x - W / 2) / W * 100, y: (y - H / 2) / W * 100, scala: rw / piena * (0.76 + 0.24 * dolce(s, 45, ZOOM)), luce };
  };
}
