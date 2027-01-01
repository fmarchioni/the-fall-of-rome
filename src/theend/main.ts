// Il finale del gioco, per ora a parte (theend.html): un minuto e quaranta, montato sulla musica.
// La musica è l'orologio: video, parole e mappa seguono il suo tempo, quindi non possono andare fuori passo.
// Mostra la partita salvata che il gioco indica (?partita=2); senza, una di esempio (esempio.json, da tools/aoe/partite.ts).
// Se è andata meglio della storia i primi 31 secondi sono finale/inizio-meglio.mp4; se il file manca resta finale_clip.mp4.
// ?esito=meglio prova quel filmato con qualsiasi partita.
// La disfatta ha la sua pagina, theend2.html: la stessa musica da uno stacco più avanti, e le sei scene di inizio-peggio.mp4.
// Per provarlo: theend.html?da=50 parte dal secondo 50, ?ritmo=2 va al doppio.
import { MAP_H, MAP_W, SHAPES } from '../data/mapShapes';
import { FALL_OF_EAST } from '../core/scenario';
import { isRoman } from '../core/state';
import { dissolvi } from '../intro/uscita';
import { provinceName } from '../ui/text';
import { loadGame } from '../persistence/saveLoad';
import { creaOcchio } from './occhio';
import esempio from './esempio.json';
import esempioPeggio from './esempio-peggio.json';
import { diOccidente, disfatta, racconta, type Partita, type Riga } from './racconto';

const VOLUME = 0.8, USCITA = 2500; // USCITA è anche in theend.css
/** Secondi della musica (101). Il video ha gli stacchi a 7,75 15,75 23,25 31,25 39,25 45,25 50,25 54,75 60 65,25 73,25 81,25 86,5 91,75 96,75 e finisce poco dopo 99. */
const FINE_VIDEO = 98.95;
const T = {
  video: [0.3, 99],
  /** il filmato d'apertura, diverso secondo l'esito, finisce su uno stacco del video principale */
  apertura: [0.3, 31.25], mappa: [60, 80.9],
  /** la mappa: gli anni corrono fino alla caduta dell'Occidente, si fermano, poi corrono fino a quella dell'Oriente */
  ovest: [60.8, 64.8], est: [67.6, 77.4],
  /** lo zoom nell'occhio del soldato, con il titolo dentro; la musica sfuma negli ultimi due secondi */
  occhio: [96.9, 100.2], sfuma: [98.9, 100.9],
  fine: 98.3, crediti: 101.2, uscita: 102.8,
} as const;

const pagina = document.getElementById('fine')!, peggio = pagina.dataset.finale === 'peggio';
/** Il secondo della musica da cui parte il film. */
const INIZIO = peggio ? 31.25 : 0;
const parametri = new URLSearchParams(location.search), posto = parametri.get('partita'), salvata = posto === null ? null : loadGame(posto === 'quick' ? posto : Number(posto));
const partita: Partita = salvata?.state.history && salvata.state.phase === 'over' ? salvata : ((peggio ? esempioPeggio : esempio) as unknown as Partita), storia = racconta(partita);
/** La pagina del gioco: si chiama in un altro modo nella versione personale. Con la partita, torna al suo risultato. */
const gioco = /^[\w-]+\.html$/.exec(parametri.get('torna') ?? '')?.[0] ?? 'index.html', ritorno = gioco + (partita === salvata ? `?risultato=${posto}` : '');
const da = Math.max(INIZIO, Number(parametri.get('da')) || 0), ritmo = Number(parametri.get('ritmo')) || 1;
const trova = <E extends Element>(q: string) => pagina.querySelector<E>(q)!;
const video = trova<HTMLVideoElement>('video'), mappa = trova<HTMLElement>('.mappa'), testi = trova<HTMLElement>('.testi'), avvia = trova<HTMLButtonElement>('.avvia'), velo = trova<HTMLElement>('.velo');
const tela = pagina.querySelector<HTMLCanvasElement>('.occhio'), roma = new Image(), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
roma.src = 'finale/roma.jpg';
const apertura = trova<HTMLVideoElement>('.apertura'), voluto = parametri.get('esito');
if (!peggio && (voluto ?? storia.esito) === 'meglio') apertura.src = 'finale/inizio-meglio.mp4';
const occhio = tela && creaOcchio(tela, video, roma);
const musica = new Audio('finale/theend.mp3');
musica.preload = 'auto';
musica.playbackRate = video.playbackRate = apertura.playbackRate = ritmo;
const marciatori = pagina.querySelector<HTMLVideoElement>('.oriente');
if (marciatori) marciatori.playbackRate = ritmo;

// ---- Le parole ----------------------------------------------------------------

interface Quadro { da: number; a: number; e: HTMLElement; posto: string }
const quadri: Quadro[] = [];
/** Le parole arrivano una dopo l'altra; `posto` è la parte vuota dell'inquadratura. */
function quadro(da: number, a: number, posto: string, righe: Riga[]): HTMLElement {
  const e = document.createElement('div');
  e.className = `quadro ${posto}`;
  let n = 0;
  for (const { testo, grande } of righe) {
    const p = document.createElement('p');
    if (grande) p.className = /^\d+$/.test(testo) ? 'grande cifra' : 'grande';
    else if (righe.length === 1) p.className = 'sola';
    testo.split(' ').forEach((parola, i) => {
      const w = document.createElement('span');
      w.textContent = parola;
      w.style.setProperty('--n', String(n++));
      p.append(i ? ' ' : '', w);
    });
    n += 2; // un respiro fra una riga e l'altra
    e.append(p);
  }
  testi.append(e);
  quadri.push({ da, a, e, posto });
  return e;
}
if (peggio) {
  const d = disfatta(partita, storia);
  quadro(31.6, 34.9, 'centro', d.data);
  quadro(35.4, 38.8, 'basso', d.stato);
  quadro(39.7, 44.8, 'basso', d.anticipo);
  quadro(45.6, 49.9, 'basso bilancio', d.impresa);
  quadro(50.8, 59.4, 'basso bilancio', storia.rovesci);
  quadro(81.7, 86.1, 'basso', d.gente);
  quadro(86.9, 91.4, 'basso', d.padroni);
  quadro(92.1, 96.4, 'basso', d.congedo);
} else {
  quadro(1.8, 7.2, 'sinistra', storia.inizio);
  quadro(8.2, 15.3, 'basso bilancio', storia.imprese);
  quadro(16.2, 22.9, 'basso bilancio', storia.rovesci);
  quadro(23.9, 30.6, 'basso', storia.restano);
  quadro(32.4, 37.4, 'centro', storia.presagio);
  quadro(39.4, 44.8, 'destra', storia.occidente);
  quadro(45.7, 50.6, 'sinistra', storia.ultima);
  quadro(55.2, 59.6, 'basso', storia.tramonto);
  quadro(81.7, 86.1, 'basso', storia.vera);
  quadro(86.9, 91.4, 'basso', storia.tua);
  quadro(92.2, 96.4, 'basso', storia.congedo);
}
const titolo = quadro(peggio ? 97.2 : T.fine, Infinity, 'centro titolo', [{ testo: 'The End', grande: true }]);
const crediti = document.createElement('div');
crediti.className = 'crediti';
crediti.innerHTML = `<p>The Fall of Rome - 2027 -</p><div class="dopo"><p class="piccolo">dal gioco di Martin Edwardes, Argus Press, 1984</p><p class="azioni"><a class="torna" href="${ritorno}">${partita === salvata ? 'Vai al risultato' : 'Torna al gioco'}</a> <button type="button">Rivedi il finale</button></p></div>`;
trova<HTMLAnchorElement>('.salta').href = ritorno;
titolo.append(crediti);

// ---- La mappa -----------------------------------------------------------------

const romana = partita.state.provinces.map(isRoman), cade = new Map(storia.cadute.map((c) => [c.province, c.year]));
mappa.innerHTML = `<svg viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="L’impero dopo il ${storia.dal}: le province si spengono una alla volta">
  <g>${SHAPES.map((d, i) => (romana[i] ? '' : `<path d="${d}" fill-rule="evenodd" class="straniera"/>`)).join('')}</g><g>${SHAPES.map((d, i) => (romana[i] ? `<path d="${d}" fill-rule="evenodd" data-p="${i}" class="${diOccidente(i) || i > 12 ? 'ovest' : 'est'}"/>` : '')).join('')}</g>
  <g>${SHAPES.map((_, i) => (romana[i] ? `<text data-p="${i}">${cade.get(i) === FALL_OF_EAST ? 'Costantinopoli' : provinceName(i)} <tspan>${cade.get(i)}</tspan></text>` : '')).join('')}</g></svg>
  <div class="cronaca"><b></b><p></p></div>`;
for (const e of Array.from(mappa.querySelectorAll<SVGTextElement>('text'))) {
  const q = mappa.querySelector<SVGPathElement>(`path[data-p="${e.dataset.p}"]`)!.getBBox();
  e.setAttribute('x', String(q.x + q.width / 2));
  e.setAttribute('y', String(q.y + q.height / 2));
}
const suMappa = Array.from(mappa.querySelectorAll<SVGElement>('[data-p]')).map((e) => ({ e, anno: cade.get(Number(e.dataset.p)) ?? Infinity }));
const annoN = mappa.querySelector('b')!, dice = mappa.querySelector('p')!;
const fra = (t: number, [a, b]: readonly [number, number]) => Math.min(1, Math.max(0, (t - a) / (b - a)));
/** L'anno sulla mappa in quel momento della musica. */
function annoA(t: number): number {
  const { anno: o } = storia.fineOvest, { anno: e } = storia.fineEst;
  if (t < T.est[0]) return storia.dal + (o - storia.dal) * fra(t, T.ovest);
  // Parte piano, corre nei secoli vuoti e rallenta sull'ultima caduta.
  const u = fra(t, T.est), v = u * u * (3 - 2 * u);
  return e >= o ? o + (e - o) * v : o;
}

// ---- Le scene della disfatta ----------------------------------------------------

/** Nella musica da quando a quando, e nel filmato da dove a dove: rallentate, sugli stacchi. Dietro la mappa e dietro il titolo la scena è ferma. */
const SCENE = [[34.9, 39.25, 0.1, 3.3], [39.25, 45.25, 3.5, 8.4], [45.25, 50.25, 8.6, 11], [50.25, 60, 13.4, 21.2], [60, 81.25, 21.2, 21.2], [81.25, 86.5, 21.4, 24.9], [86.5, 91.75, 25.15, 29.8], [91.75, 96.9, 11, 13.15], [96.9, Infinity, 29.6, 29.6]] as const;
/** Finito l'Occidente, dietro la mappa marciano i legionari con le fiaccole di finale_clip.mp4: agli stessi secondi del finale lungo, quindi già sugli stacchi. */
const MARCIA = [66.6, 81.25] as const, oriente = marciatori;
function marcia(t: number): void {
  if (!oriente || oriente.error) return;
  const viva = t >= MARCIA[0] && t < MARCIA[1], qui = viva ? t : MARCIA[0];
  oriente.style.opacity = String(viva && oriente.readyState >= 2 ? fra(t, [MARCIA[0], MARCIA[0] + 1]) : 0);
  if (viva && !musica.paused) { if (oriente.paused) void oriente.play().catch(() => undefined); } else if (!oriente.paused) oriente.pause();
  if (Math.abs(oriente.currentTime - qui) > (oriente.paused ? 0.02 : 0.25) && !oriente.seeking) oriente.currentTime = qui;
}
/** Due copie del filmato si danno il cambio: mentre una suona l'altra aspetta ferma sulla scena dopo, così lo stacco è netto. */
function proietta(t: number): void {
  const viva = SCENE.findIndex(([a, b]) => t >= a && t < b), prossima = SCENE.findIndex(([a]) => t < a);
  [video, apertura].forEach((v, i) => {
    const mia = viva >= 0 && viva % 2 === i, k = mia ? viva : prossima >= 0 && prossima % 2 === i ? prossima : -1;
    v.classList.toggle('visibile', mia);
    if (!mia) v.style.opacity = '';
    if (k < 0) return void v.pause();
    const [a, b, da, al] = SCENE[k], passo = (al - da) / (b - a), qui = mia ? da + (t - a) * passo : da;
    if (mia && passo && !musica.paused) { v.playbackRate = passo * ritmo; if (v.paused) void v.play().catch(() => undefined); } else if (!v.paused) v.pause();
    if (Math.abs(v.currentTime - qui) > (v.paused ? 0.02 : 0.25) && !v.seeking) v.currentTime = qui;
    // Si apre e si chiude col nero; dietro il titolo resta un'ombra.
    const ultima = SCENE.length - 1;
    if (mia) v.style.opacity = String(k === 0 ? fra(t, [a, a + 1.6]) : k === ultima - 1 ? 1 - fra(t, [b - 1, b]) : k === ultima ? 0.5 * fra(t, [a, a + 2]) : 1);
  });
  pagina.classList.toggle('sulla-mappa', viva === 4);
}

// ---- Il montaggio ---------------------------------------------------------------

/** Mette ogni cosa com'è al secondo t: vale anche se si salta avanti. */
function monta(t: number): void {
  for (const q of quadri) q.e.classList.toggle('visibile', t >= q.da && t < q.a);
  const ora = quadri.find((q) => t >= q.da - 0.4 && t < q.a);
  velo.className = `velo ${t >= T.mappa[0] && t < T.mappa[1] ? 'notte' : ora ? ora.posto : ''}`;
  if (!peggio) video.classList.toggle('visibile', t >= T.video[0] && t < T.video[1]);
  if (!peggio) apertura.classList.toggle('visibile', t >= T.apertura[0] && t < Math.min(T.apertura[1], apertura.duration || 0) && !apertura.error);
  mappa.classList.toggle('visibile', t >= T.mappa[0] && t < T.mappa[1]);
  mappa.classList.toggle('a-est', t >= T.est[0] - 1.5);
  if (t >= T.mappa[0] - 1) {
    const anno = Math.round(annoA(t)), fermoO = t >= T.ovest[1] && t < T.est[0] - 0.8, fermoE = t >= T.est[1];
    annoN.textContent = String(anno);
    annoN.classList.toggle('fermo', fermoO || fermoE);
    const testo = fermoE ? storia.fineEst.testo : fermoO ? storia.fineOvest.testo : t >= T.est[0] - 0.8 ? 'L’impero d’Oriente, invece...' : storia.fineOvest.anno > storia.dal ? 'L’Occidente si spegne' : storia.fineOvest.testo;
    if (dice.textContent !== testo) dice.textContent = testo;
    for (const { e, anno: suo } of suMappa) e.classList.toggle('caduta', anno >= suo && t > T.ovest[0]);
  }
  const dentro = t >= T.occhio[0];
  if (peggio) titolo.style.opacity = String(fra(t, [97.2, 99.4]));
  if (!occhio || !tela) return chiudi(t);
  tela.classList.toggle('visibile', dentro);
  if (dentro) {
    // Con «riduci movimento» niente zoom: Roma e il titolo compaiono e basta.
    const o = occhio(calmo ? 1 : fra(t, T.occhio), Math.min(60, Math.max(0, t - T.occhio[1])));
    titolo.style.transform = `translate(${o.x}cqw, ${o.y}cqw) scale(${o.scala})`;
    titolo.style.opacity = String(o.luce);
  }
  chiudi(t);
}
function chiudi(t: number): void {
  crediti.classList.toggle('visibile', t >= T.crediti);
  pagina.classList.toggle('conclusa', t >= T.uscita);
}
let finita = 0, uscito = false;
function segui(): void {
  if (!musica.ended) finita = performance.now();
  // Finita la musica, il tempo va avanti lo stesso: mancano i titoli.
  const t = musica.currentTime + (musica.ended ? (performance.now() - finita) / 1000 : 0);
  if (!uscito) musica.volume = VOLUME * (1 - fra(t, T.sfuma)) ** 1.5;
  if (peggio) { if (!uscito) { proietta(t); marcia(t); } monta(t); requestAnimationFrame(segui); return; }
  // Oltre la fine il video resta sull'ultimo fotogramma: è quello in cui entra lo zoom.
  const tv = Math.min(t, FINE_VIDEO, video.duration - 0.05);
  if (t < FINE_VIDEO && !video.ended && video.paused && !musica.paused) void video.play().catch(() => undefined);
  if (t >= FINE_VIDEO && !video.paused) video.pause();
  if (Math.abs(video.currentTime - tv) > 0.25 && !video.seeking) video.currentTime = tv;
  if (apertura.duration && !apertura.error) {
    const suona = t < Math.min(T.apertura[1], apertura.duration - 0.1);
    if (suona && apertura.paused && !musica.paused) void apertura.play().catch(() => undefined);
    if (!suona && !apertura.paused) apertura.pause();
    if (suona && Math.abs(apertura.currentTime - t) > 0.25 && !apertura.seeking) apertura.currentTime = t;
  }
  monta(t);
  requestAnimationFrame(segui);
}

/** Il browser può rifiutare l'audio finché non si clicca: allora il film aspetta, perché senza musica non è montato. */
async function gira(dal: number): Promise<void> {
  musica.volume = VOLUME;
  musica.currentTime = dal;
  try {
    await musica.play();
    avvia.hidden = true;
  } catch {
    avvia.hidden = false;
    avvia.focus();
  }
}
const esci = (e: MouseEvent) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return; // in un'altra scheda
  e.preventDefault();
  if (uscito) return;
  uscito = true;
  dissolvi(pagina, musica, (e.currentTarget as HTMLAnchorElement).href, USCITA);
};
for (const a of Array.from(pagina.querySelectorAll('a'))) a.addEventListener('click', esci);
avvia.onclick = () => void gira(da);
crediti.querySelector('button')!.onclick = () => { if (!peggio) video.currentTime = 0; void gira(INIZIO); };
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

/** Pronto quando può suonare senza fermarsi; dopo otto secondi si parte comunque. */
const pronto = (m: HTMLMediaElement) => new Promise<void>((ok) => { if (m.readyState >= 4) ok(); else { m.addEventListener('canplaythrough', () => ok(), { once: true }); m.addEventListener('error', () => ok(), { once: true }); setTimeout(ok, 8000); } });
await Promise.all([pronto(video), ...(apertura.src ? [pronto(apertura)] : []), ...(marciatori ? [pronto(marciatori)] : []), pronto(musica), roma.decode().catch(() => undefined), document.fonts.load("900 32px 'Cinzel'"), document.fonts.load("600 32px 'Cinzel'")]);
requestAnimationFrame(segui);
await gira(da);
