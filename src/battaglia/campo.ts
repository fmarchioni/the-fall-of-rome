// Disegno delle battaglie: il campo di tre quarti dall'alto, come in Age of Empires. La città è isometrica (vedute.ts).
// Legge lo stato di sim.ts e non lo cambia mai. Se gli atlanti AoE mancano, gli omini sono pedine.

import { Camera } from './camera';
import { FOGLI, type Foglio } from './aoeManifest';
import { batteLoScudo, COLORE_ROMANO, fazione, tipo, type Azione, type Fazione, type TipoId } from './dati';
import { FORTEZZA } from './fortezzaManifest';
import { Fuochi, infuocata, type Fiamma } from './fuochi';
import { luogo, OCCIDENTE, SUOLI, SUOLO, type Decoro, type Luogo, type Suolo } from './luoghi';
import { TESTUGGINE, CASE, eMacchina, MURO_E, MURO_N, MURO_S, MURO_X, OPERE, PIANO, PIAZZA, PORTA_Y, POSTIERLA_X, PRETORIO, repartoDi, repartoDiTipo, TORRI, TRATTI_Y, VARCO, PASSO, type Battaglia, type Evento, type Mira, type Omino, type Reparto, type Scenario } from './sim';
import { SOLDATI } from './soldatiManifest';
import { strato, VEDUTE, type Punto, type Veduta } from './vedute';
import { Vista } from './vista';

/** Cavalli, carri ed elefanti in AoE sono più grandi del vero. */
const MONTATI = 0.91;
const CADUTA = 1.2;
/** Mura e torri: sprite a 36 px per metro, ridotti alla scala del piano (64 unità = un tratto di 2,83 m). */
const SCALA_MURA = 0.628;
/** Altezze sullo schermo del camminamento e del piano delle torri. */
const CAMMINO = 58;
const PIANO_TORRE = 123;
const CROLLO = { tratto: 2.2, torre: 2.8, porta: 2.4 };
/**
 * La porta della città che viene giù con tutto l'arco: fogli tratti da un video (tools/crollo-porta.ts), più fitti degli
 * altri pezzi. `dura`: secondi della caduta; poi i cocci svaniscono nella polvere in `svanisce` e resta un moncone.
 */
const FRANA = { n: 40, colonne: 10, dura: 2.6, svanisce: 1.1, punti: 1.5, s: { cw: 342, ch: 525, ax: 190.5, ay: 382.5, n: 10, dir: [0] } satisfies Foglio };
/**
 * Il sangue: solo disegno. `spruzzi`: quanti dei caduti in mischia ne fanno schizzare; `teste`: quante ne volano al massimo in una battaglia,
 * e dopo quanti nemici a piedi caduti in mischia tocca a ognuna (da, a). `macchie`: secondi in cui restano a terra le gocce.
 */
const SANGUE = { spruzzi: 0.35, gocce: 24, teste: [[2, 4], [6, 10], [12, 18]], macchie: 45, colori: ['#8e1410', '#a81a14', '#6e0e0c'] };
/** Una goccia o una testa: parte da un punto del piano a un'altezza, cade, e da lì in poi resta a terra. */
interface Goccia { x: number; y: number; vx: number; vy: number; h: number; vh: number; da: number; r: number; colore: string }
interface Testa { x: number; y: number; vx: number; vy: number; da: number; tipo: TipoId; chi: string; sale: number }
const PESO = 420;
/** Le fiamme delle frecce incendiarie, rispetto alla scala dei soldati (quante e quanto durano: fuochi.ts). */
const FIAMMA = 0.72;
/** L'alone di luce di una fiamma, disegnato una volta sola. */
let alone: HTMLCanvasElement | undefined;
function chiarore(): HTMLCanvasElement {
  if (alone) return alone;
  alone = document.createElement('canvas');
  alone.width = alone.height = 64;
  const c = alone.getContext('2d')!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,150,50,.5)');
  g.addColorStop(0.5, 'rgba(255,110,30,.18)');
  g.addColorStop(1, 'rgba(255,90,20,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return alone;
}
/** Un clic che manca un nemico di così poco (pixel di campo) vale come un clic su di lui. */
const QUASI = 36;
/** La vittoria: i nostri fanti alzano le armi, ognuno un po' dopo l'altro (`attesa`, secondi). `alza`: secondi per alzarle; `scuote`: durata del giro che si ripete. */
const ESULTANZA = { attesa: 1.3, alza: 0.5, scuote: 1.5 };
/** Ciò che resta della porta si disegna subito dopo la torre di sinistra. */
const MONCONE_Z = MURO_X + TORRI[0].y + 1.5;
/** Sotto questa parte della sua resistenza la porta mostra le crepe. */
const CREPE = 0.35;

/** I soldati si possono vedere in due versioni: quelli originali (tools/soldati) o gli sprite di AoE. */
const ORIGINALI = 'soldati-originali/';
const FORTEZZE = 'fortezza-romana/';
const CHIAVE = 'fall-of-rome-soldati';
export type StileSoldati = 'aoe' | 'originali';
let stile: StileSoldati = (() => {
  try { return (new URLSearchParams(location.search).get('soldati') ?? localStorage.getItem(CHIAVE)) === 'aoe' ? 'aoe' : 'originali'; } catch { return 'originali'; }
})();
export const stileSoldati = () => stile;
/** Si combatte in Occidente: i fanti romani hanno lo scudo rettangolare. */
let occidente = false;
export const vestiRomani = (provincia: string): void => { occidente = OCCIDENTE.has(provincia); };
/** Pixel di campo in un ciclo di corsa. */
const FALCATA_CORSA = 54;
/** Il foglio di un'unità, nello stile scelto; se quello originale manca, resta AoE. */
function foglioDi(chiave: string, chi: string): { s: Foglio | undefined; nome: string } {
  if (FORTEZZA[chiave]) return { s: FORTEZZA[chiave], nome: FORTEZZE + chiave };
  const nostro = (occidente && chi === 'romani' && SOLDATI[`${chiave}-occidente`]) || SOLDATI[`${chiave}-${chi}`], o = stile === 'originali' ? nostro : undefined;
  // Gli sprite di AoE non hanno la testuggine: si usano sempre i disegni nostri.
  const scudi = /-(muro|tetto)$/.test(chiave) ? nostro : undefined;
  if (scudi) return { s: scudi, nome: ORIGINALI + scudi.file };
  return o ? { s: o, nome: ORIGINALI + o.file } : { s: FOGLI[chiave], nome: `${chiave}-${chi}` };
}
const immagini = new Map<string, HTMLImageElement>();
function immagine(nome: string): HTMLImageElement | undefined {
  let i = immagini.get(nome);
  if (!i) {
    i = new Image();
    i.src = `${nome.startsWith(ORIGINALI) || nome.startsWith(FORTEZZE) ? '' : 'aoe-locale/'}${nome}.png`;
    immagini.set(nome, i);
  }
  return i.complete && i.naturalWidth > 0 ? i : undefined;
}

/** Chi è in scena adesso: serve a caricare solo i suoi fogli quando si cambia aspetto. */
let inCampo: [TipoId, string][] = [];
const fogliInCampo = (): string[] => inCampo.flatMap(([id, chi]) => ['walk', 'corsa', 'batte', 'attack', 'idle', 'death', 'decapitato', 'testa', ...(chi === 'romani' ? ['muro', 'tetto', 'esulta'] : [])].map((a) => foglioDi(`${id}-${a}`, chi)).filter((f) => f.s).map((f) => f.nome));
const carica = (nomi: string[]): Promise<void> => Promise.all(nomi.map((n) => {
  immagine(n);
  return immagini.get(n)!.decode().catch(() => undefined);
})).then(() => undefined);

const CAPANNE: Decoro[] = ['capanna', 'capanna-tonda'];
/** Le case dentro le mura: quelle del luogo, o romane dove intorno ci sono solo capanne. */
const caseDi = (l: Luogo, scenario: Scenario = 'fortino'): Decoro[] => { if (scenario === 'conquista') return CAPANNE; const c = [...new Set(l.edifici.filter((e) => e.startsWith('casa-')))]; return c.length ? c : ['casa-romana']; };

/** Carica gli atlanti delle fazioni in campo (e dei Romani) e del luogo; si risolve anche se mancano. */
export function precarica(fazioni: Fazione[], provincia: string, altri: [TipoId, string][] = []): Promise<void> {
  const l = luogo(provincia);
  vestiRomani(provincia);
  inCampo = [...(['longsword', 'hoplite', 'composite_bowman', 'cavalry'] as TipoId[]).map((id): [TipoId, string] => [id, 'romani']), ...fazioni.flatMap((f) => (Object.keys(f.truppe) as TipoId[]).map((id): [TipoId, string] => [id, f.id])), ...altri];
  const nomi: string[] = [...[...Object.keys(FORTEZZA), 'porta-crepe', 'porta-frana', 'porta-moncone'].map((n) => FORTEZZE + n), ...caseDi(l), ...CAPANNE, 'campi', 'fiamma', 'freccia-accesa', l.pretorio, ...l.piante, ...l.bassi, ...l.edifici, ...[l.suolo, l.chiazze, l.strada].map((s) => `suolo-${s}`)];
  return carica([...nomi, ...fogliInCampo()]);
}

/** Cambia l'aspetto dei soldati. I fogli nuovi si caricano prima, così in battaglia non si vedono salti. */
export async function cambiaSoldati(nuovo: StileSoldati): Promise<void> {
  const prima = stile;
  stile = nuovo;
  const nomi = fogliInCampo();
  stile = prima;
  await carica(nomi);
  stile = nuovo;
  try { localStorage.setItem(CHIAVE, nuovo); } catch { /* resta valido per questa pagina */ }
}

function casuale(seme: number): () => number {
  let s = seme >>> 0 || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return (s >>> 0) / 2 ** 32;
  };
}

/** Colori di ripiego, quando la grafica di AoE manca. */
const RIPIEGO = {
  prato: { base: '#66793a', macchie: ['#728643', '#596d33', '#7d8a49'] },
  steppa: { base: '#8a8248', macchie: ['#978e52', '#7b7540', '#a0935a'] },
  sabbia: { base: '#b89a62', macchie: ['#c4a76e', '#a98b56', '#cbb07a'] },
} as const;

/** Un foglio grande quanto il mondo, in coordinate dello schermo. */
function nuovaTela(v: Veduta): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const t = document.createElement('canvas');
  t.width = v.mondo.w;
  t.height = v.mondo.h;
  const c = t.getContext('2d')!;
  c.translate(-v.mondo.x, -v.mondo.y);
  return [t, c];
}

/** Una chiazza dai bordi sfumati, larga il doppio che alta. */
function sfumata(c: CanvasRenderingContext2D, x: number, y: number, raggio: number, forza: number): void {
  c.save();
  c.translate(x, y);
  c.scale(1, 0.45);
  const g = c.createRadialGradient(0, 0, raggio * 0.25, 0, 0, raggio);
  g.addColorStop(0, `rgba(0,0,0,${forza})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(-raggio, -raggio, raggio * 2, raggio * 2);
  c.restore();
}

/** Il punto (sullo schermo) è sul campo di battaglia o in città? Lì non crescono alberi. */
function libero(v: Veduta, scenario: Scenario, x: number, y: number): boolean {
  if (scenario === 'campo') return y < 46 || y > PIANO.campo.h + 34;
  const q = v.inversa(x, y);
  const citta = q.x > MURO_E - 70 && q.x < MURO_X + 60 && q.y > MURO_N - 150 && q.y < MURO_S + 70;
  return !citta && !(q.x > MURO_X - 120 && q.x < PIANO.fortino.w - 250 && q.y > 30 && q.y < PIANO.fortino.h - 60);
}

/** Il suolo del luogo: terreno, chiazze di un altro terreno, strade, piazza della città, sassi e cespugli. */
function terreno(dove: Luogo, v: Veduta, scenario: Scenario, seme: number): HTMLCanvasElement {
  const [tela, c] = nuovaTela(v), r = casuale(seme), base = RIPIEGO[SUOLI[dove.suolo].ripiego], m = v.mondo;
  const stendi = (q: CanvasRenderingContext2D, suolo: Suolo): boolean => {
    const i = immagine(`suolo-${suolo}`);
    if (!i) return false;
    // Un solo riempimento: con 'source-in' ogni piastrella cancellerebbe le altre.
    const trama = q.createPattern(i, 'repeat')!;
    trama.setTransform(new DOMMatrix().scale(SUOLO.w / i.naturalWidth, SUOLO.h / i.naturalHeight));
    q.fillStyle = trama;
    q.fillRect(m.x, m.y, m.w, m.h);
    return true;
  };
  c.fillStyle = base.base;
  c.fillRect(m.x, m.y, m.w, m.h);
  if (!stendi(c, dove.suolo)) for (let k = 0; k < 1600; k++) {
    c.globalAlpha = 0.05 + r() * 0.1;
    c.fillStyle = base.macchie[k % 3];
    c.beginPath();
    c.ellipse(m.x + r() * m.w, m.y + r() * m.h, 14 + r() * 60, 7 + r() * 26, 0, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
  const velo = (suolo: Suolo, forma: (q: CanvasRenderingContext2D) => void) => {
    const [t, q] = nuovaTela(v);
    forma(q);
    q.globalCompositeOperation = 'source-in';
    if (!stendi(q, suolo)) { q.fillStyle = RIPIEGO[SUOLI[suolo].ripiego].macchie[2]; q.fillRect(m.x, m.y, m.w, m.h); }
    c.drawImage(t, m.x, m.y);
  };
  velo(dove.chiazze, (q) => {
    for (let k = 0; k < 26; k++) {
      const x = m.x + r() * m.w, y = m.y + r() * m.h;
      for (let j = 0; j < 5; j++) sfumata(q, x + (r() - 0.5) * 230, y + (r() - 0.5) * 80, 60 + r() * 110, 0.75);
    }
  });
  velo(dove.strada, (q) => {
    const strada = (da: Punto, a: Punto) => {
      const n = Math.ceil(Math.hypot(a.x - da.x, a.y - da.y) / 14);
      for (let k = 0; k <= n; k++) {
        const u = k / n, s = v.p(da.x + (a.x - da.x) * u, da.y + (a.y - da.y) * u + Math.sin(k / 11) * 14);
        sfumata(q, s.x + (r() - 0.5) * 8, s.y + (r() - 0.5) * 8, (44 + r() * 24) * (scenario === 'campo' ? 1 : 0.85), 0.55);
      }
    };
    if (scenario === 'campo') return strada({ x: -700, y: 360 }, { x: PIANO.campo.w + 700, y: 360 });
    strada({ x: MURO_X, y: PORTA_Y }, { x: 2400, y: PORTA_Y + 40 });
    strada({ x: POSTIERLA_X, y: MURO_N }, { x: POSTIERLA_X - 30, y: -900 });
    // La città è battuta da tutti i giorni.
    for (let k = 0; k < 230; k++) { const s = v.p(MURO_E + 30 + r() * (MURO_X - MURO_E - 60), MURO_N + 30 + r() * (MURO_S - MURO_N - 60)); sfumata(q, s.x, s.y, 40 + r() * 34, 0.45); }
  });
  if (scenario === 'fortino') {
    // La piazza lastricata, davanti al pretorio.
    const lato = 20;
    for (let x = PIAZZA.x0; x < PIAZZA.x1; x += lato) for (let y = PIAZZA.y0; y < PIAZZA.y1; y += lato) {
      const a = [v.p(x + 0.7, y + 0.7), v.p(x + lato - 0.7, y + 0.7), v.p(x + lato - 0.7, y + lato - 0.7), v.p(x + 0.7, y + lato - 0.7)], l = 168 + r() * 26;
      c.fillStyle = `rgba(${l},${l * 0.94},${l * 0.82},.82)`;
      c.beginPath();
      a.forEach((s) => c.lineTo(s.x, s.y));
      c.fill();
    }
  }
  // Un velo che spegne i colori: gli omini devono staccare dal prato.
  c.fillStyle = 'rgba(104,96,72,.17)';
  c.fillRect(m.x, m.y, m.w, m.h);
  const n = dove.bassi.length, piccoli = v.scala * 0.9;
  for (let k = 0; k < 120 && n; k++) {
    const nome = dove.bassi[Math.floor(r() * n)], s = FOGLI[nome], i = immagine(nome), x = m.x + r() * m.w, y = m.y + r() * m.h, u = r();
    const q = v.inversa(x, y);
    if (!s || !i || (scenario !== 'campo' && q.x > MURO_E - 40 && q.x < MURO_X + 50 && q.y > MURO_N - 40 && q.y < MURO_S + 40)) continue;
    c.drawImage(i, Math.floor(u * s.n) * s.cw, 0, s.cw, s.ch, x - s.ax * piccoli, y - s.ay * piccoli, s.cw * piccoli, s.ch * piccoli);
  }
  return tela;
}

interface Fondale { x: number; y: number; nome: Decoro; col: number; k: number; ombra: number }

/** Dove stanno gli edifici fuori dalla città, sullo schermo: dietro le mura e agli angoli. */
const POSTI_FUORI: [number, number][] = [[470, 60], [-430, 40], [800, 250], [150, -70], [760, 560]];

/** Edifici e piante attorno al campo, dove non si combatte. */
function fondale(dove: Luogo, v: Veduta, scenario: Scenario, seme: number): Fondale[] {
  const r = casuale(seme + 9), lista: Fondale[] = [], occupati: [number, number, number][] = [], campo = scenario === 'campo', m = v.mondo;
  const edifici: Decoro[] = campo ? dove.edifici : [...dove.edifici, 'campi'];
  edifici.forEach((nome, k) => {
    const s = FOGLI[nome];
    if (!s) return;
    const [px, py] = campo ? [((k + 0.5) / edifici.length) * PIANO.campo.w, 26] : POSTI_FUORI[k % POSTI_FUORI.length];
    const x = px + (r() - 0.5) * (campo ? 90 : 40), fondo = py + r() * 16;
    // Appoggiati per il bordo basso: il punto d'appoggio dei file cambia da un edificio all'altro.
    const scala = Math.min(v.scala * 0.95, (campo ? 230 : 190) / Math.max(s.ch, s.cw * 0.7)), y = fondo - (s.ch - s.ay) * scala;
    lista.push({ x, y, nome, col: Math.floor(r() * s.n), k: scala, ombra: 0 });
    occupati.push([x, y, (s.cw * scala) / 2]);
  });
  const n = Math.round(60 + dove.fitto * 420);
  for (let k = 0; k < n; k++) {
    const nome = dove.piante[Math.floor(r() * dove.piante.length)], s = FOGLI[nome], x = m.x + r() * m.w, y = m.y + r() * m.h, scala = v.scala * (0.85 + r() * 0.25), col = r();
    if (s && libero(v, scenario, x, y) && !occupati.some(([a, z, l]) => Math.abs(a - x) < l + 10 && Math.abs(z - y) < l * 0.7 + 10)) lista.push({ x, y, nome, col: Math.floor(col * s.n), k: scala, ombra: 23 * v.scala });
  }
  return lista;
}

interface Sbuffo { x: number; y: number; vx: number; vy: number; da: number; vita: number; r: number; colore: string; moneta?: boolean; soffice?: boolean }

/** Una cosa in scena: strato e profondità decidono l'ordine. */
interface Pezzo { s: number; z: number; f: () => void }

export class Campo {
  private c: CanvasRenderingContext2D;
  private fondo: HTMLCanvasElement;
  private sbuffi: Sbuffo[] = [];
  private r = casuale(5);
  private v: Veduta;
  readonly vista: Vista;
  private sfondo: Fondale[];
  private dove: Luogo;
  /** quanto è in alto chi stava sulle mura: scende quando il tratto crolla */
  private quote = new Map<number, number>();
  readonly camera: Camera;
  private ultimo = 0;
  /** quanto sono alzati gli scudi della testuggine, da 0 a 1 */
  private scudi = 0;
  /** la città è di pietra, il fortino dei barbari di legno: lo stesso disegno con altri fogli */
  private legno: '' | 'legno-';
  private opere: { porta: number; tratto: number; torre: number };
  /** sbuffi di polvere già dati alla porta che crolla */
  private polvere = 0;
  /** reparto scelto dal giocatore: i suoi hanno un cerchio ai piedi */
  scelto?: Reparto;
  /** l'ultimo ordine sul terreno: dove, e quando */
  private meta?: { x: number; y: number; da: number };
  /** clic senza trascinare, in pixel della finestra */
  onClic?: (x: number, y: number) => void;
  /** dov'è il puntatore, in pixel della finestra; niente se è fuori dal campo */
  puntatore?: { x: number; y: number };

  /** `provincia`: un nome di src/data/provinces.ts, vedi luoghi.ts. La tela prende la misura che le dà il CSS. */
  constructor(private tela: HTMLCanvasElement, provincia: string, private scenario: Scenario) {
    this.v = VEDUTE[scenario];
    this.legno = scenario === 'conquista' ? 'legno-' : '';
    this.opere = OPERE[scenario === 'conquista' ? 'conquista' : 'fortino'];
    this.vista = new Vista(this.v.d);
    this.c = tela.getContext('2d')!;
    this.camera = new Camera(this.v.scena, this.v.mondo, 1.5 / this.v.scala);
    this.ascolta();
    this.dove = luogo(provincia);
    // Lo stesso luogo è sempre uguale: il seme viene dal nome.
    const seme = [...provincia].reduce((s, x) => (s * 31 + x.charCodeAt(0)) >>> 0, 7);
    this.fondo = terreno(this.dove, this.v, scenario, seme);
    this.sfondo = fondale(this.dove, this.v, scenario, seme);
  }

  /** Rotellina: zoom sul puntatore. Trascinare: sposta. Clic: un ordine, se qualcuno ascolta; altrimenti il doppio clic dà la veduta d'insieme. */
  private ascolta(): void {
    const t = this.tela;
    t.addEventListener('wheel', (e) => {
      e.preventDefault();
      // Pixel, righe o pagine, secondo il browser; uno scatto vale circa il 20%.
      const scatto = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 100 : 1), q = t.getBoundingClientRect();
      if (scatto) this.camera.ingrandisci(Math.exp(-Math.max(-200, Math.min(200, scatto)) * 0.0018), e.clientX - q.left, e.clientY - q.top);
    }, { passive: false });
    let preso: { x: number; y: number } | undefined, strada = 0;
    t.addEventListener('pointerdown', (e) => {
      strada = 0;
      if (e.pointerType === 'touch' || e.button > 1) return;
      preso = { x: e.clientX, y: e.clientY };
      t.setPointerCapture(e.pointerId);
    });
    t.addEventListener('pointermove', (e) => {
      this.puntatore = { x: e.clientX, y: e.clientY };
      if (!preso) return;
      strada += Math.abs(e.clientX - preso.x) + Math.abs(e.clientY - preso.y);
      // Una mano che trema non sposta il campo mentre si dà un ordine.
      if (strada < 7) return;
      t.classList.add('preso');
      this.camera.trascina(e.clientX - preso.x, e.clientY - preso.y);
      preso = { x: e.clientX, y: e.clientY };
    });
    t.addEventListener('lostpointercapture', () => { preso = undefined; t.classList.remove('preso'); });
    t.addEventListener('pointerleave', () => { this.puntatore = undefined; });
    // Il tasto centrale trascina: niente scorrimento automatico del browser.
    t.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
    t.addEventListener('click', (e) => { if (strada < 7) this.onClic?.(e.clientX, e.clientY); });
    t.addEventListener('dblclick', () => { if (!this.onClic) this.camera.azzera(); });
  }

  /** Dal puntatore al mondo dipinto. */
  private punto(x: number, y: number): Punto {
    const q = this.tela.getBoundingClientRect(), i = this.camera.avanza(0);
    return { x: i.x + (x - q.left) / i.k, y: i.y + (y - q.top) / i.k };
  }
  /** Che cosa c'è sotto il puntatore: un omino in piedi, un'opera, e il punto del piano. */
  sotto(b: Battaglia, x: number, y: number): { omino?: Omino; quasi?: Omino; opera?: Mira; punto: Punto } {
    const p = this.punto(x, y), k = this.v.k, piano = this.v.inversa(p.x, p.y);
    let omino: Omino | undefined, quasi: Omino | undefined, meglio = 1e9, vicino = QUASI;
    for (const o of b.omini) {
      if (o.azione === 'morto') continue;
      const v = this.vista.di(o), q = this.v.p(v.x, v.y), t = tipo(o.tipo), alto = (t.montato || eMacchina(o) ? 74 : 56) * k, dx = Math.abs(p.x - q.x), dy = q.y - (this.quote.get(o.id) ?? 0) - p.y;
      // Il corpo sta sopra i piedi; un po' di margine per chi ha fretta. Di più coi nemici, che intanto marciano.
      if (o.lato === 'nemici') { const d = Math.hypot(Math.max(0, dx - t.raggio * k), Math.max(0, -dy, dy - alto)) / k; if (d < vicino) { vicino = d; quasi = o; } }
      if (dx > (t.raggio + 11) * k || dy < -12 * k || dy > alto) continue;
      const d = dx + Math.abs(dy - alto * 0.4) * 0.5 - (o.lato === 'nemici' ? 6 : 0);
      if (d < meglio) { meglio = d; omino = o; }
    }
    let opera: Mira | undefined;
    if (this.scenario !== 'campo') {
      const su = (m: Mira, qx: number, qy: number, mezzo: number, alto: number) => { const q = this.v.p(qx, qy); if (Math.abs(p.x - q.x) < mezzo && p.y < q.y + 16 && p.y > q.y - alto) opera = m; };
      b.tratti.forEach((t, i) => { if (t.hp > 0) su({ che: 'tratto', k: i }, t.x, t.y, 24, 74); });
      if (b.porta.hp > 0) su({ che: 'porta', k: 0 }, MURO_X, PORTA_Y, 38, 120);
      b.torri.forEach((t, i) => { if (t.hp > 0 && t.x === MURO_X) su({ che: 'torre', k: i }, t.x, t.y, 30, 150); });
    }
    return { omino, quasi, opera, punto: piano };
  }
  /** La forma del puntatore: dice che cosa farebbe un clic. Senza nome è la mano che trascina il campo. */
  cursore(quale: '' | 'scegli' | 'spada' | 'bandiera' | 'vietato'): void { if ((this.tela.dataset.cursore ?? '') !== quale) this.tela.dataset.cursore = quale; }
  /** Segna sul terreno dove è andato un ordine. */
  segna(p: Punto): void { this.meta = { ...p, da: this.vista.t }; }

  /** Mette la tela a misura e applica l'inquadratura. Va a tempo reale: funziona anche in pausa. */
  private inquadra(): void {
    const t = this.tela, dpr = Math.min(2, window.devicePixelRatio || 1), w = t.clientWidth || 1, h = t.clientHeight || 1, ora = performance.now();
    if (t.width !== Math.round(w * dpr) || t.height !== Math.round(h * dpr)) { t.width = Math.round(w * dpr); t.height = Math.round(h * dpr); }
    this.camera.misura(w, h);
    const { x, y, k } = this.camera.avanza(Math.min(0.1, (ora - this.ultimo) / 1000)), q = k * dpr;
    this.ultimo = ora;
    this.c.setTransform(q, 0, 0, q, -x * q, -y * q);
    this.c.imageSmoothingQuality = 'high';
  }

  private fuochi = new Fuochi(CAMMINO);
  private gocce: Goccia[] = [];
  private teste: Testa[] = [];
  private senzaTesta = new Set<number>();
  private cadutiInMischia = 0;
  private soglie?: number[];

  /** Chi cade in mischia a volte perde sangue; a qualche nemico (al massimo uno per soglia) salta la testa. */
  private sangue(b: Battaglia, o: Omino): void {
    if (eMacchina(o) || o.mischiaA < o.da - PASSO / 2) return; // ucciso da una freccia
    const t = b.t, via = o.dir + Math.PI + (this.r() - 0.5) * 1.2, alto = tipo(o.tipo).montato ? 70 : 46;
    const spruzza = (n: number, h: number, forza: number, verso: number, largo: number) => {
      for (let i = 0; i < n; i++) {
        const a = verso + (this.r() - 0.5) * largo, v = forza * (0.25 + this.r());
        this.gocce.push({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, h, vh: 40 + this.r() * forza * 1.3, da: t + this.r() * 0.12, r: 0.6 + this.r() * 1.1, colore: SANGUE.colori[Math.floor(this.r() * SANGUE.colori.length)] });
      }
    };
    this.soglie ??= SANGUE.teste.map(([da, a]) => da + this.r() * (a - da));
    const puo = o.lato === 'nemici' && !!foglioDi(`${o.tipo}-testa`, o.fazione).s && !!foglioDi(`${o.tipo}-decapitato`, o.fazione).s;
    if (puo && ++this.cadutiInMischia > (this.soglie[this.teste.length] ?? Infinity)) {
      this.senzaTesta.add(o.id);
      this.teste.push({ x: o.x, y: o.y, vx: Math.cos(via) * 75, vy: Math.sin(via) * 75, da: t, tipo: o.tipo, chi: o.fazione, sale: 175 });
      spruzza(SANGUE.gocce * 3, 62, 70, via, 6.3);
    } else if (this.r() < SANGUE.spruzzi) spruzza(SANGUE.gocce, alto, 75, via, 1.5);
  }
  /** Le gocce in volo, o (`aTerra`) le macchie che lasciano. Le altezze sono nella scala del piano, come le distanze. */
  private schizzi(t: number, aTerra: boolean): void {
    const c = this.c, k = this.v.k;
    for (const g of this.gocce) {
      const u = t - g.da, cade = (g.vh + Math.sqrt(g.vh * g.vh + 2 * PESO * g.h)) / PESO;
      if (u < 0 || u >= cade !== aTerra) continue;
      const w = Math.min(u, cade), q = this.v.p(g.x + g.vx * w, g.y + g.vy * w);
      c.fillStyle = c.strokeStyle = g.colore;
      c.beginPath();
      if (!aTerra) {
        // In volo è una striscia lungo la sua strada.
        const p = Math.max(0, u - 0.035), z = this.v.p(g.x + g.vx * p, g.y + g.vy * p), alta = (n: number) => (g.h + g.vh * n - (PESO * n * n) / 2) * k;
        c.globalAlpha = 0.9;
        c.lineWidth = g.r * 1.7 * k;
        c.lineCap = 'round';
        c.moveTo(z.x, z.y - alta(p));
        c.lineTo(q.x, q.y - alta(u));
        c.stroke();
        continue;
      }
      c.globalAlpha = 0.6 * Math.max(0, 1 - (u - cade) / SANGUE.macchie); c.ellipse(q.x, q.y, g.r * 2.2 * k, g.r * k, 0, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    c.lineCap = 'butt';
  }
  /** Dov'è la testa dopo `u` secondi: vola, rimbalza una volta, rotola e si ferma. `s`: strada fatta, come tempo alla velocità di partenza. */
  private static volo(sale: number, u: number): { s: number; h: number } {
    const H = 62, T1 = (sale + Math.sqrt(sale * sale + 2 * PESO * H)) / PESO, v2 = 75, T2 = (2 * v2) / PESO;
    if (u < T1) return { s: u, h: H + sale * u - (PESO * u * u) / 2 };
    if (u < T1 + T2) { const w = u - T1; return { s: T1 + w * 0.6, h: v2 * w - (PESO * w * w) / 2 }; }
    return { s: T1 + T2 * 0.6 + 0.3 * (1 - Math.exp(-(u - T1 - T2) * 2)), h: 0 };
  }
  private testa(g: Testa, ora: number): void {
    const u = Math.max(0, ora - g.da), { s, h } = Campo.volo(g.sale, u), q = this.v.p(g.x + g.vx * s, g.y + g.vy * s), k = this.v.k, { s: f, nome } = foglioDi(`${g.tipo}-testa`, g.chi);
    if (!f) return;
    const c = this.c, destra = this.v.d(g.vx, g.vy).x >= 0;
    c.fillStyle = 'rgba(20,18,8,.3)';
    c.beginPath();
    c.ellipse(q.x, q.y, 7 * k, 3 * k, 0, 0, 7);
    c.fill();
    const giro = ((s * 1.5) % 1 + 1) % 1;
    c.globalAlpha = Math.max(0.35, 1 - u / 90);
    this.foglio(nome, '', Math.floor((destra ? 1 - giro : giro) * f.n) % f.n, 0, q.x, q.y - (h + 5) * k, this.v.scala, f);
    c.globalAlpha = 1;
  }

  /** Polvere, schegge e sangue, dagli eventi del motore. */
  effetti(b: Battaglia, eventi: Evento[]): void {
    for (const e of eventi) {
      const q = this.v.p(e.x, e.y);
      if (e.tipo === 'morte' && e.id !== undefined) this.sangue(b, b.omini[e.id]);
      else if (e.tipo === 'porta') this.nuvola(b.t, q.x - 4, q.y - 20, 3, 5, '#8a6238', 0.5);
      else if (e.tipo === 'muro') this.nuvola(b.t, q.x - 4, q.y - 34, e.chi === 'onagro' ? 12 : 5, 8, this.legno ? '#a07a4c' : '#cbbb9a', 0.9);
      else if (e.tipo === 'porta-giu') this.nuvola(b.t, q.x, q.y, 34, 18, '#b9a684', 1.6);
      else if (e.tipo === 'scudo') this.nuvola(b.t, q.x, q.y - 62 * this.v.k, 3, 3, '#f3e3b0', 0.45);
      else if (e.tipo === 'crollo') this.nuvola(b.t, q.x, q.y - 14, 60, 24, this.legno ? '#b59a72' : '#c9b892', 2.4);
    }
  }
  /** Le monete del tributo, addosso a chi le riceve. */
  monete(t: number, gx: number, gy: number): void {
    const { x, y } = this.v.p(gx, gy), k = this.v.k;
    for (let n = 0; n < 2; n++) this.sbuffi.push({ x: x + (this.r() - 0.5) * 34 * k, y: y - (78 + this.r() * 20) * k, vx: (this.r() - 0.5) * 26, vy: 74 * k, da: t, vita: 0.75, r: 4.4 * k, colore: this.r() < 0.6 ? '#ffd23c' : '#fff0a0', moneta: true });
  }
  private nuvola(t: number, x: number, y: number, n: number, raggio: number, colore: string, vita: number, soffice = false): void {
    for (let k = 0; k < n; k++) {
      this.sbuffi.push({ x: x + (this.r() - 0.5) * (n > 20 ? 80 : 22), y: y + (this.r() - 0.5) * (n > 20 ? 60 : 14), vx: (this.r() - 0.5) * 60, vy: -10 - this.r() * 40, da: t, vita: vita * (0.6 + this.r() * 0.6), r: raggio * (0.5 + this.r() * 0.6), colore, soffice });
    }
  }

  private foglio(nome: string, chiave: string, colonna: number, riga: number, x: number, y: number, scala: number, s: Foglio | undefined = FOGLI[chiave]): boolean {
    const i = s && immagine(nome);
    if (!s || !i) return false;
    this.c.drawImage(i, colonna * s.cw, riga * s.ch, s.cw, s.ch, x - s.ax * scala, y - s.ay * scala, s.cw * scala, s.ch * scala);
    return true;
  }

  /** Da quanti secondi i nemici battono le armi sugli scudi, prima che si cominci. */
  batte?: number;
  /** Quando i Romani hanno vinto. */
  private vinta?: number;
  /** quando ognuno ha alzato l'arma */
  private esultaDa = new Map<number, number>();

  private omino(o: Omino): void {
    const t = tipo(o.tipo), scala = this.v.scala * (t.montato ? MONTATI : 1), chi = o.fazione, ora = this.vista.t;
    const v = this.vista.di(o), q = this.v.p(v.x, v.y), y = q.y - (this.quote.get(o.id) ?? 0), k = this.v.k, passato = Math.max(0, ora - o.da);
    let azione: Azione | 'corsa' | 'batte' | 'muro' | 'tetto' | 'decapitato' | 'esulta' = 'idle', quota: number;
    if (this.scudi > 0 && o.posto && v.posa !== 'morto' && v.posa !== 'colpisce') {
      azione = o.posto.scudo;
      quota = Math.min(0.999, this.scudi);
    } else if (v.posa === 'morto') {
      azione = this.senzaTesta.has(o.id) && foglioDi(`${o.tipo}-decapitato`, chi).s ? 'decapitato' : 'death';
      quota = Math.min(0.999, passato / (eMacchina(o) ? 2.2 : CADUTA));
    } else if (v.posa === 'corre' && foglioDi(`${o.tipo}-corsa`, chi).s) {
      // Ognuno col suo passo: un'orda, non una schiera.
      azione = 'corsa';
      quota = (v.strada / FALCATA_CORSA + o.id * 0.37) % 1;
    } else if (v.posa === 'cammina' || v.posa === 'corre') {
      azione = 'walk';
      quota = (v.strada / t.falcata) % 1;
    } else if (v.posa === 'colpisce') {
      azione = 'attack';
      quota = Math.min(0.999, passato / Math.max(0.1, o.prontoA - o.da));
    } else if (this.batte !== undefined && o.lato === 'nemici' && batteLoScudo(o.tipo) && this.batte > ((o.id * 37) % 10) * 0.08) {
      // Ognuno attacca un po' dopo l'altro e tiene il suo tempo; gli sprite di AoE colpiscono l'aria.
      azione = foglioDi(`${o.tipo}-batte`, chi).s ? 'batte' : 'attack';
      quota = ((this.batte * (0.85 + ((o.id * 53) % 30) / 100)) / (azione === 'batte' ? 0.55 : 1) + o.id * 0.37) % 1;
    } else if (this.vinta !== undefined && o.lato === 'romani' && ora - this.vinta > ((o.id * 37) % 10) * 0.1 * ESULTANZA.attesa && foglioDi(`${o.tipo}-esulta`, chi).s) {
      // Chi sta ancora camminando alza l'arma quando si ferma.
      if (!this.esultaDa.has(o.id)) this.esultaDa.set(o.id, ora);
      const u = ora - this.esultaDa.get(o.id)!, { alza, scuote } = ESULTANZA;
      azione = 'esulta';
      quota = u < alza ? u / alza / 3 : 1 / 3 + ((((u - alza) / (scuote * (0.85 + ((o.id * 53) % 30) / 100))) % 1) * 2) / 3;
    } else quota = ((((ora + (this.batte ?? 0) + o.id * 0.37) / 2.4) % 1) + 1) % 1;

    const chiave = `${o.tipo}-${azione}`, { s, nome } = foglioDi(chiave, chi);
    if (v.posa !== 'morto' && !eMacchina(o)) {
      this.c.fillStyle = 'rgba(20,18,8,.28)';
      this.c.beginPath();
      this.c.ellipse(q.x + 3 * k, y + 1, t.raggio * 1.15 * k, t.raggio * 0.5 * k, 0, 0, 7);
      this.c.fill();
    }
    if (s) {
      const giro = v.giro;
      let riga = 0, meglio = 99;
      s.dir.forEach((d, k) => {
        const g = Math.min(Math.abs(giro - d), 16 - Math.abs(giro - d));
        if (g < meglio) { meglio = g; riga = k; }
      });
      if (v.posa === 'morto' && !eMacchina(o)) this.c.globalAlpha = Math.max(0.35, 1 - passato / 90);
      const fatto = this.foglio(nome, chiave, Math.floor(quota * s.n), riga, q.x, y, scala, s);
      this.c.globalAlpha = 1;
      if (fatto) return;
    }
    this.pedina(o, q.x, y, chi === 'romani' ? COLORE_ROMANO : fazione(chi).colore);
  }
  private pedina(o: Omino, x: number, y: number, colore: string): void {
    const c = this.c, t = tipo(o.tipo), r = t.raggio * this.v.k;
    c.globalAlpha = o.azione === 'morto' ? 0.35 : 1;
    c.fillStyle = colore;
    c.strokeStyle = '#141414';
    c.beginPath();
    if (o.azione === 'morto') c.ellipse(x, y, r, r * 0.4, 0, 0, 7);
    else if (t.montato) c.rect(x - r, y - r * 2, r * 2, r * 1.8);
    else c.arc(x, y - r * 1.2, r, 0, 7);
    c.fill();
    c.stroke();
    c.globalAlpha = 1;
  }

  /** Un pezzo di mura; senza immagine, un blocco grigio. */
  private pietra(nome: string, col: number, x: number, y: number): void {
    const q = this.v.p(x, y);
    nome = this.legno + nome;
    if (this.foglio(FORTEZZE + nome, nome, col, 0, q.x, q.y, SCALA_MURA, FORTEZZA[nome]) || nome.startsWith(`${this.legno}davanti`) || nome.endsWith('davanti') || nome === 'vessillo') return;
    this.c.fillStyle = this.legno ? '#7a5530' : '#8f8a7c';
    const h = nome.startsWith(`${this.legno}torre`) ? 120 : 60;
    this.c.fillRect(q.x - 22, q.y - h, 44, h);
  }
  /** Secondi perché la porta finisca di cadere. */
  private cade = () => (this.legno ? CROLLO.porta : FRANA.dura);
  /** Un quadro della porta che frana. */
  private frana(nome: 'porta-crepe' | 'porta-frana' | 'porta-moncone', i: number): boolean {
    // Il moncone sta a metà del fianco della torre, dove il muro ci si attaccava.
    const q = this.v.p(MURO_X, PORTA_Y), l = nome === 'porta-moncone' ? 12 : 0;
    return this.foglio(FORTEZZE + nome, nome, i % FRANA.colonne, Math.floor(i / FRANA.colonne), q.x + l, q.y - l / 2, SCALA_MURA / FRANA.punti, FRANA.s);
  }
  /** La porta della città, dal primo colpo al varco aperto: `giuDa` secondi dal crollo, negativi se è in piedi. */
  private portaCitta(b: Battaglia, giuDa: number): void {
    const p = b.porta;
    if (giuDa < 0) {
      if (p.aperta || p.hp >= this.opere.porta * CREPE || !this.frana('porta-crepe', 0)) this.pietra('porta-no', p.aperta ? 2 : p.hp < this.opere.porta * 0.65 ? 1 : 0, MURO_X, PORTA_Y);
      return;
    }
    const u = giuDa / FRANA.dura, via = 1 - (giuDa - FRANA.dura) / FRANA.svanisce;
    if (u > 0.7) this.frana('porta-moncone', 0);
    if (via <= 0) return;
    this.c.globalAlpha = Math.min(1, via);
    this.frana('porta-frana', Math.min(FRANA.n - 1, Math.floor(u * FRANA.n)));
    this.c.globalAlpha = 1;
  }
  /** Un edificio della città, largo `largo` sullo schermo e centrato sulla sua pianta. */
  private casa(nome: Decoro, col: number, x: number, y: number, largo: number): void {
    const s = FOGLI[nome], q = this.v.p(x, y);
    if (s) this.foglio(nome, nome, col % s.n, 0, q.x, q.y, largo / s.cw);
  }

  /** `quota` e `dt`: vedi Vista.aggiorna. */
  disegna(b: Battaglia, quota = 1, dt = 0): void {
    this.vista.aggiorna(b, quota, dt);
    this.inquadra();
    const ora = this.vista.t, c = this.c, v = this.v, forte = this.scenario !== 'campo';
    c.drawImage(this.fondo, v.mondo.x, v.mondo.y);
    const { testuggineDa: chiusi, testuggineFino: finoA } = b.comandi.romani;
    this.vinta = b.esito === 'vittoria' ? b.fineA : undefined;
    this.scudi = b.esito ? 0 : Math.max(0, Math.min(1, 1 - (chiusi - ora) / TESTUGGINE.chiude, 1 - (ora - finoA) / 0.35));

    for (const o of b.omini) {
      const a = o.sopra !== undefined ? CAMMINO : Math.max(0, (this.quote.get(o.id) ?? 0) - dt * 130);
      if (a || this.quote.has(o.id)) this.quote.set(o.id, a);
      if (o.azione !== 'morto' || eMacchina(o)) continue;
      const u = Math.min(1, Math.max(0, (ora - o.da - 0.6) / 2)), q = v.p(o.x, o.y);
      c.fillStyle = `rgba(110,16,12,${0.42 * u})`;
      c.beginPath();
      c.ellipse(q.x, q.y - a, 15 * u * v.k, 6 * u * v.k, 0, 0, 7);
      c.fill();
    }

    this.gocce = this.gocce.filter((g) => ora - g.da < SANGUE.macchie);
    this.schizzi(ora, true);
    this.ordini(b, ora);
    // Tutto ciò che sta in piedi si disegna dal più lontano al più vicino.
    const scena: Pezzo[] = [], franata = forte && b.porta.giuA !== undefined && ora - b.porta.giuA > this.cade();
    for (const o of b.omini) {
      if (o.sopra !== undefined) continue; // con il suo tratto di mura
      const q = this.vista.di(o), giu = o.azione === 'morto' && ora - o.da > CADUTA ? 14 : 0;
      // In un varco si passa sotto l'arco: conta il lato da cui si è. Caduto l'arco, si passa davanti al moncone.
      const varco = franata && Math.abs(q.x - MURO_X) < 70 && Math.abs(q.y - PORTA_Y) < VARCO / 2 && q.x < MURO_X;
      scena.push({ s: varco ? 3 : forte ? strato(q.x, q.y) : 2, z: varco ? Math.max(MONCONE_Z + 1, q.x + q.y) : (forte ? q.x + q.y : q.y) - giu, f: () => this.omino(o) });
    }
    for (const g of this.teste) {
      const { s: via } = Campo.volo(g.sale, Math.max(0, ora - g.da)), q = { x: g.x + g.vx * via, y: g.y + g.vy * via };
      scena.push({ s: forte ? strato(q.x, q.y) : 2, z: forte ? q.x + q.y : q.y, f: () => this.testa(g, ora) });
    }
    for (const a of this.sfondo) {
      const q = v.inversa(a.x, a.y);
      scena.push({ s: forte ? strato(q.x, q.y) : 2, z: forte ? q.x + q.y : a.y, f: () => {
        if (a.ombra && immagine(a.nome)) {
          c.fillStyle = 'rgba(20,18,8,.26)';
          c.beginPath();
          c.ellipse(a.x + 5, a.y, a.ombra, a.ombra * 0.35, 0, 0, 7);
          c.fill();
        }
        this.foglio(a.nome, a.nome, a.col, 0, a.x, a.y, a.k);
      } });
    }
    this.fuochi.aggiorna(b, ora);
    for (const f of this.fuochi.fiamme) {
      if (this.r() < dt * 0.12) this.fumoDi(f, ora);
      if (f.su) continue; // con il suo pezzo di mura
      scena.push({ s: forte ? strato(f.x, f.y) : 2, z: forte ? f.x + f.y : f.y, f: () => this.fiamma(f, ora) });
    }
    if (forte) this.fortino(b, scena);
    scena.sort((p, q) => p.s - q.s || p.z - q.z);
    for (const s of scena) s.f();

    this.schizzi(ora, false);
    this.tiri(b);
    this.fumo(ora);
    if (forte) this.barre(b);
  }

  /** Ai piedi degli omini: cerchi chiari ai nostri scelti, rossi al bersaglio; un bersaglio a terra dove si va. */
  private ordini(b: Battaglia, ora: number): void {
    const c = this.c, k = this.v.k;
    const cerchio = (o: Omino, colore: string, largo: number) => {
      const v = this.vista.di(o), q = this.v.p(v.x, v.y), r = tipo(o.tipo).raggio * 1.45 * k;
      c.strokeStyle = colore;
      c.lineWidth = largo;
      c.beginPath();
      c.ellipse(q.x, q.y - (this.quote.get(o.id) ?? 0), r, r * 0.5, 0, 0, 7);
      c.stroke();
    };
    if (this.scelto && !b.esito) {
      for (const o of b.omini) if (o.lato === 'romani' && o.azione !== 'morto' && repartoDi(b, o) === this.scelto) cerchio(o, '#fff3b8', 1.8);
      const co = b.comandi.romani, ordine = co.ordini[this.scelto], id = this.scelto === 'tiratori' && co.miraArcieri >= 0 ? co.miraArcieri : ordine.che === 'attacca' ? ordine.id : -1, v = b.omini[id];
      if (v && v.azione !== 'morto') cerchio(v, '#ff3a24', 3);
    }
    if (this.meta && ora - this.meta.da < 1.2) {
      const u = (ora - this.meta.da) / 1.2, q = this.v.p(this.meta.x, this.meta.y);
      c.globalAlpha = 1 - u;
      c.strokeStyle = '#fff3b8';
      c.lineWidth = 3;
      for (const r of [10, 22]) { c.beginPath(); c.ellipse(q.x, q.y, r * (1.3 - 0.4 * u) * k, r * 0.5 * (1.3 - 0.4 * u) * k, 0, 0, 7); c.stroke(); }
      c.globalAlpha = 1;
    }
  }

  private fortino(b: Battaglia, scena: Pezzo[]): void {
    const ora = this.vista.t, metti = (s: number, x: number, y: number, f: () => void) => scena.push({ s, z: x + y, f });
    const danno = (hp: number, max: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor((1 - hp / max) * n)));
    const crollo = (giuA: number, dura: number) => Math.min(25, Math.max(0, Math.floor(((ora - giuA) / dura) * 26)));

    // Le mura di fondo e il lato di sud-est: nessuno le assalta.
    for (let k = 0; k < 11; k++) { const y = MURO_N + 32 + k * 60.8; metti(1, MURO_E, y, () => this.pietra('tratto-no', 0, MURO_E, y)); }
    for (const x of [108, 172, 236, 460, 524, 588]) metti(1, x, MURO_N, () => this.pietra('tratto-ne', 0, x, MURO_N));
    for (let k = 0; k < 9; k++) { const x = MURO_E + 32 + k * 60; metti(3, x, MURO_S, () => this.pietra('tratto-ne', 0, x, MURO_S)); }
    const passa = b.omini.some((o) => o.lato === b.difende && o.azione !== 'morto' && Math.abs(o.x - POSTIERLA_X) < 60 && Math.abs(o.y - MURO_N) < 90 && (b.esito === (b.difende === 'romani' ? 'sconfitta' : 'vittoria') || repartoDiTipo(o.tipo) === 'cavalieri'));
    metti(1, POSTIERLA_X, MURO_N, () => this.pietra('porta-ne', passa ? 2 : 0, POSTIERLA_X, MURO_N));

    // Il fronte: ogni tratto con i suoi arcieri, poi i merli davanti a loro.
    TRATTI_Y.forEach((y, k) => {
      const t = b.tratti[k], giuDa = t.giuA === undefined ? -1 : ora - t.giuA;
      if (t.giuA !== undefined && giuDa >= 0) { metti(giuDa > CROLLO.tratto ? 1.5 : 3, MURO_X, y, () => this.pietra('crollo-no', crollo(t.giuA!, CROLLO.tratto), MURO_X, y)); return; }
      const sopra = b.omini.filter((o) => o.sopra === k).sort((p, q) => p.y - q.y);
      metti(3, MURO_X, y, () => {
        this.pietra('tratto-no', danno(t.hp, this.opere.tratto, 4), MURO_X, y);
        for (const o of sopra) this.omino(o);
        for (const f of this.fuochi.fiamme) if (f.su?.che === 'cammino' && f.su.k === k) this.fiamma(f, ora);
        if (t.hp > this.opere.tratto * 0.75) this.pietra('davanti-no', 0, MURO_X, y);
        for (const f of this.fuochi.fiamme) if (f.su?.che === 'tratto' && f.su.k === k) this.fiamma(f, ora);
      });
    });
    const p = b.porta;
    const giuDa = p.giuA === undefined ? -1 : ora - p.giuA;
    // Finita la caduta, chi passa nel varco sta davanti a ciò che resta.
    metti(3, MURO_X, giuDa > this.cade() ? MONCONE_Z - MURO_X : PORTA_Y, () => {
      if (!this.legno) this.portaCitta(b, giuDa);
      else if (giuDa >= 0) this.pietra('porta-crollo', crollo(p.giuA!, CROLLO.porta), MURO_X, PORTA_Y);
      else this.pietra('porta-no', p.aperta ? 2 : p.hp < this.opere.porta * 0.5 ? 1 : 0, MURO_X, PORTA_Y);
    });
    // La polvere: quando la massa tocca terra, e di nuovo mentre i cocci spariscono.
    const q = this.v.p(MURO_X, PORTA_Y), sbuffi = [1.1, 1.5, 2, 2.5, 2.9, 3.3];
    while (giuDa >= 0 && this.polvere < sbuffi.length && giuDa >= sbuffi[this.polvere]) { if (giuDa < 5) this.nuvola(ora, q.x - 12, q.y - 14, 24, 34, this.legno ? '#b59a72' : '#c4b59a', 2, true); this.polvere++; }
    TORRI.forEach(({ x, y }, k) => metti(x === MURO_X || y === MURO_S ? 3 : 1, x, y + 1, () => this.torre(b, k)));

    CASE.forEach((h, k) => { const l = caseDi(this.dove, this.scenario); metti(2, h.x, h.y, () => this.casa(l[k % l.length], k, h.x, h.y, h.r * 2.7)); });
    metti(2, PRETORIO.x, PRETORIO.y, () => this.casa(this.legno ? 'capanna' : this.dove.pretorio, 0, PRETORIO.x, PRETORIO.y, PRETORIO.r * 2.9));
  }

  /** Chi tira dalle torri: un arciere romano, o il tiratore a piedi del popolo che difende. */
  private arciere(b: Battaglia): [TipoId, string] {
    if (!this.legno) return ['composite_bowman', 'romani'];
    const o = b.omini.find((x) => x.lato === 'nemici' && repartoDiTipo(x.tipo) === 'tiratori' && !tipo(x.tipo).montato);
    if (o) return [o.tipo, o.fazione];
    const f = b.omini.find((x) => x.lato === 'nemici' && repartoDiTipo(x.tipo) === 'fanti');
    return f ? [f.tipo, f.fazione] : ['composite_bowman', 'romani'];
  }
  /** Una torre, il suo arciere e il vessillo. Quando crolla, cadono con lei. */
  private torre(b: Battaglia, k: number): void {
    const t = b.torri[k], ora = this.vista.t, q = this.v.p(t.x, t.y), giuDa = t.giuA === undefined ? -1 : ora - t.giuA, giu = giuDa >= 0;
    if (giu) this.pietra('torre-crollo', Math.min(25, Math.floor((giuDa / CROLLO.torre) * 26)), t.x, t.y);
    else this.pietra('torre', Math.min(2, Math.max(0, Math.floor((1 - t.hp / this.opere.torre) * 3))), t.x, t.y);
    if (giu && giuDa > 1.3) return;
    const tira = !giu && ora - t.tiraDa < 1.7, azione: Azione = giu ? 'death' : tira ? 'attack' : 'idle', [chi, di] = this.arciere(b), chiave = `${chi}-${azione}`, { s, nome } = foglioDi(chiave, di);
    if (s) {
      const d = this.v.d(tira || t.dir ? Math.cos(t.dir) : t.x === MURO_X ? 1 : 0, tira || t.dir ? Math.sin(t.dir) : t.y === MURO_N ? -1 : t.y === MURO_S ? 1 : 0), giro = (Math.atan2(d.y, d.x) / (Math.PI / 8) + 16) % 16;
      let riga = 0, meglio = 99;
      s.dir.forEach((g, r) => { const l = Math.min(Math.abs(giro - g), 16 - Math.abs(giro - g)); if (l < meglio) { meglio = l; riga = r; } });
      const u = giu ? giuDa / 1.3 : tira ? (ora - t.tiraDa) / 1.7 : ((ora + k * 0.4) / 2.4) % 1;
      this.foglio(nome, chiave, Math.floor(Math.min(0.999, Math.max(0, u)) * s.n), riga, q.x, q.y - PIANO_TORRE * (giu ? 1 - (giuDa / 1.3) ** 2 : 1), this.v.scala, s);
    }
    if (giu) return;
    if (t.hp > this.opere.torre * 0.67) this.pietra('torre-davanti', 0, t.x, t.y);
    for (const f of this.fuochi.fiamme) if (f.su?.che === 'torre' && f.su.k === k) this.fiamma(f, ora);
    const f = FORTEZZA.vessillo;
    if (!this.legno && k !== 6 && k !== 7) this.foglio(FORTEZZE + 'vessillo', 'vessillo', Math.floor((ora * 12 + k * 5) % f.n), 0, q.x + 19, q.y - PIANO_TORRE - 2, 0.62, f);
  }

  /** Una fiamma a terra, sulle mura o su una torre, con il suo chiarore. Senza la grafica di AoE, due gocce di colore. */
  private fiamma(f: Fiamma, ora: number): void {
    const m = Fuochi.misura(f, ora) * this.v.scala * FIAMMA, c = this.c, q = this.v.p(f.x, f.y), x = q.x + f.dx, y = q.y - f.alto, n = FOGLI.fiamma?.n ?? 1;
    if (m <= 0) return;
    const r = (34 + 3 * Math.sin(ora * 11 + f.seme * 40)) * m;
    c.drawImage(chiarore(), x - r, y - r * 0.55, r * 2, r * 1.1);
    if (this.foglio('fiamma', 'fiamma', Math.floor((((ora * 15 + f.seme * n) % n) + n) % n), 0, x, y, m)) return;
    for (const [colore, g] of [['#f0641e', 1], ['#ffd65a', 0.55]] as const) {
      c.fillStyle = colore;
      c.beginPath();
      c.ellipse(x, y - 11 * m * g, 7 * m * g, (13 + 2 * Math.sin(ora * 13 + f.seme * 40)) * m * g, 0, 0, 7);
      c.fill();
    }
  }
  private fumoDi(f: Fiamma, ora: number): void {
    const q = this.v.p(f.x, f.y);
    this.sbuffi.push({ x: q.x + f.dx, y: q.y - f.alto - 22 * this.v.k, vx: 8 + this.r() * 14, vy: -34 - this.r() * 20, da: ora, vita: 1.6 + this.r(), r: 7 * this.v.k, colore: '#4a443e', soffice: true });
  }

  private tiri(b: Battaglia): void {
    const c = this.c;
    for (const p of b.tiri) {
      if (this.vista.t < p.da) continue; // l'arciere della torre sta ancora tendendo
      const k = this.v.k, su = this.fuochi.meta(p), da = this.v.p(p.x0, p.y0), al = su ? this.v.p(su.x, su.y) : this.v.p(p.x1, p.y1), masso = p.arma === 'masso';
      const u = Math.min(1, (this.vista.t - p.da) / (p.a - p.da)), arco = Math.hypot(al.x - da.x, al.y - da.y) * (masso || p.parabola ? 0.34 : 0.16);
      const y0 = da.y - (p.alto ?? 32 * k), y1 = al.y - (su ? su.alto + 8 * k : p.opera ? (p.opera.che === 'torre' ? 80 : 40) : 20 * k + (b.omini[p.bersaglio]?.sopra !== undefined ? CAMMINO : 0));
      if (su) al.x += su.dx;
      const punto = (q: number) => ({ x: da.x + (al.x - da.x) * q, y: y0 + (y1 - y0) * q - arco * 4 * q * (1 - q) });
      const a = punto(u), z = punto(Math.max(0, u - 0.02)), l = Math.hypot(a.x - z.x, a.y - z.y) || 1;
      if (p.arma !== 'freccia') {
        if (masso) {
          c.fillStyle = 'rgba(20,18,8,.3)';
          c.beginPath();
          c.ellipse(da.x + (al.x - da.x) * u, da.y + (al.y - da.y) * u, 7, 3, 0, 0, 7);
          c.fill();
        }
        c.fillStyle = masso ? '#8d8676' : '#3a3630';
        c.beginPath();
        c.arc(a.x, a.y, masso ? 6.5 : 2.6 * k, 0, 7);
        c.fill();
        if (masso) { c.fillStyle = 'rgba(255,250,230,.35)'; c.beginPath(); c.arc(a.x - 2, a.y - 2, 2.6, 0, 7); c.fill(); }
        continue;
      }
      const dx = ((a.x - z.x) / l) * 17 * k, dy = ((a.y - z.y) / l) * 17 * k;
      c.strokeStyle = p.lato === 'romani' ? '#3b2412' : '#161616';
      c.lineWidth = 1.7;
      c.beginPath(); c.moveTo(a.x - dx, a.y - dy); c.lineTo(a.x, a.y); c.stroke();
      c.strokeStyle = '#efe9da';
      c.beginPath(); c.moveTo(a.x - dx, a.y - dy); c.lineTo(a.x - dx * 0.75, a.y - dy * 0.75); c.stroke();
      if (!infuocata(b, p)) continue;
      // Il fuoco sta sulla punta e la scia va all'indietro.
      const n = FOGLI['freccia-accesa']?.n ?? 1, r = 11 * k;
      c.save();
      c.translate(a.x, a.y);
      c.drawImage(chiarore(), -r, -r, r * 2, r * 2);
      c.rotate(Math.atan2(dy, dx));
      if (!this.foglio('freccia-accesa', 'freccia-accesa', Math.floor(Math.max(0, this.vista.t - p.da) * 24) % n, 0, -7 * k, 0, this.v.scala * 0.9)) {
        c.fillStyle = '#ff9a30';
        c.beginPath(); c.ellipse(-3 * k, 0, 5 * k, 2.2 * k, 0, 0, 7); c.fill();
      }
      c.restore();
    }
  }
  private fumo(t: number): void {
    const c = this.c;
    this.sbuffi = this.sbuffi.filter((s) => t - s.da < s.vita);
    for (const s of this.sbuffi) {
      const u = Math.max(0, (t - s.da) / s.vita);
      if (s.moneta) {
        // Cade accelerando e gira su sé stessa.
        c.globalAlpha = 1;
        c.fillStyle = s.colore;
        c.strokeStyle = '#7a5208';
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(s.x + s.vx * u, s.y + s.vy * u * u, s.r * (0.35 + 0.65 * Math.abs(Math.cos(u * 11 + s.x))), s.r, 0, 0, 7);
        c.fill();
        c.stroke();
        continue;
      }
      c.globalAlpha = (s.soffice ? 0.42 * Math.min(1, u * 6) : 0.55) * (1 - u);
      c.fillStyle = s.colore;
      if (s.soffice) { const r = s.r * (0.6 + u), x = s.x + s.vx * u, y = s.y + s.vy * u, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, s.colore); g.addColorStop(0.45, s.colore + 'b0'); g.addColorStop(1, s.colore + '00'); c.fillStyle = g; }
      c.beginPath();
      c.arc(s.x + s.vx * u, s.y + s.vy * u, s.r * (0.6 + u), 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  /** Quanto resta di porta, mura e torri colpite. */
  private barre(b: Battaglia): void {
    const c = this.c, barra = (x: number, y: number, su: number, hp: number, max: number) => {
      if (hp <= 0 || hp >= max) return;
      const q = this.v.p(x, y);
      c.fillStyle = '#141414';
      c.fillRect(q.x - 24, q.y - su, 48, 7);
      c.fillStyle = hp > max * 0.4 ? '#d8b45a' : '#ff6a4a';
      c.fillRect(q.x - 23, q.y - su + 1, (46 * hp) / max, 5);
    };
    barra(MURO_X, PORTA_Y, 170, b.porta.hp, this.opere.porta);
    for (const t of b.tratti) barra(t.x, t.y, 106, t.hp, this.opere.tratto);
    for (const t of b.torri) barra(t.x, t.y, 186, t.hp, this.opere.torre);
  }

  /** Ritratto di un'unità per la schermata di preparazione. */
  static ritratto(tela: HTMLCanvasElement, id: TipoId, chi: string): void {
    const { s, nome } = foglioDi(`${id}-idle`, chi), i = immagine(nome), c = tela.getContext('2d')!;
    c.clearRect(0, 0, tela.width, tela.height);
    if (!s) return;
    if (!i) { immagini.get(nome)!.addEventListener('load', () => Campo.ritratto(tela, id, chi), { once: true }); return; }
    // i fogli originali hanno la lancia tesa: conta l'altezza, centrata sull'uomo, e la punta può uscire dal riquadro
    const k = nome.startsWith(ORIGINALI) ? Math.min(1, tela.height / s.ay) : Math.min(1, tela.width / s.cw, tela.height / s.ch), riga = chi === 'romani' ? 0 : 1;
    c.drawImage(i, 0, riga * s.ch, s.cw, s.ch, nome.startsWith(ORIGINALI) ? tela.width / 2 - s.ax * k : (tela.width - s.cw * k) / 2, tela.height - s.ch * k, s.cw * k, s.ch * k);
  }
}

