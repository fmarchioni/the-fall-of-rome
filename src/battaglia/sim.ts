// Motore delle battaglie (assedio alla città, conquista del fortino, campo aperto): tempo reale a passi fissi, senza
// DOM e con seme ripetibile. La grafica (campo.ts) lo disegna e basta. Giocatore e computer danno gli stessi ordini.
//
// La matematica è quella di Alto Medioevo (combatConfig.ts):
//   formazione   fanti in linea o in quadrato, arcieri dietro o ai lati: insieme fanno A, B, C, D e la matrice tattica
//   coesione     0-100, quanto l'esercito resta ordinato: cala con perdite, cariche e mischie lunghe
//   morale       0-100, quanto vuole combattere: sotto 25 a ogni controllo può andare in rotta, tutto insieme
//   cavalleria   conta la rincorsa e il lato da cui arriva; il quadrato saldo la respinge
// Di Roma restano la testuggine e le salve, e i popoli con le loro truppe.
//
// Gli ordini sono "punta e attacca": a ogni reparto si indica un nemico, un punto o un'opera.

import { COMBAT, type Schema } from './combatConfig';
import { componi, fazione, MACCHINE, ROMANI, siLancia, tipo, type Classe, type Macchina, type Romano, type TipoId } from './dati';

/*
 * Il piano di gioco è il terreno visto dall'alto: x cresce verso est, y lungo il fronte. Come finisce sullo
 * schermo lo decide vedute.ts. Le mura stanno a ovest e chi le assale a est: nell'assedio dentro ci sono i Romani,
 * nella conquista i barbari.
 */
/** Misure del piano in campo aperto e attorno alle mura. */
export const PIANO = { campo: { w: 1900, h: 680 }, fortino: { w: 1900, h: 1160 }, conquista: { w: 1900, h: 1160 } } as const;
/** Striscia di paesaggio disegnata sopra il campo aperto (y negative): nessuno ci combatte. */
export const FASCIA = 104;
/** La città: un rettangolo di mura. Il fronte (x = MURO_X) è l'unico lato che i nemici assaltano. */
export const MURO_X = 620;
export const MURO_E = 76;
export const MURO_N = 244;
export const MURO_S = 916;
export const PORTA_Y = 580;
export const VARCO = 96;
export const POSTIERLA_X = 348;
/** Lunghezza di un tratto di mura e mezza larghezza di una torre. */
export const TRATTO = 64;
export const TORRE_R = 32;
/** Centri dei tratti e delle torri del fronte. */
export const TRATTI_Y = [276, 340, 404, 468, 692, 756, 820, 884];
export const TORRI: readonly { x: number; y: number }[] = [
  { x: MURO_X, y: 500 }, { x: MURO_X, y: 660 }, { x: MURO_X, y: MURO_N }, { x: MURO_X, y: MURO_S },
  { x: MURO_E, y: MURO_N }, { x: MURO_E, y: MURO_S }, { x: 268, y: MURO_N }, { x: 428, y: MURO_N },
];
/** Case dentro le mura: ci si gira attorno. */
export const CASE: readonly { x: number; y: number; r: number }[] = [
  { x: 150, y: 330, r: 44 }, { x: 150, y: 440, r: 44 }, { x: 170, y: 720, r: 44 }, { x: 170, y: 840, r: 44 }, { x: 300, y: 850, r: 44 }, { x: 430, y: 850, r: 44 },
];
/** Il pretorio, sulla piazza. */
export const PRETORIO = { x: 185, y: 580, r: 58 };
/** Il lastricato davanti al pretorio: qui i fanti aspettano chi entra. */
export const PIAZZA = { x0: 250, x1: 430, y0: 480, y1: 680 };
/** Fra questa linea e il fronte le mura coprono la vista: lo scontro si fa più indietro, in primo piano. */
export const IN_VISTA = 480;
const SPESSORE = 26;
export const PASSO = 0.05;
/** Quanto reggono porta, tratti e torri: pietra e mattoni in città, tronchi nel fortino dei barbari. */
export const OPERE = { fortino: { porta: 2600, tratto: 2400, torre: 2700 }, conquista: { porta: 1900, tratto: 1700, torre: 2000 } } as const;
export const PORTA_HP = OPERE.fortino.porta;
/** Quanto rendono spade e asce contro il legno della porta: il lavoro è delle macchine. */
const A_MANO = 0.35;
/** L'arciere di una torre: secondi fra una freccia e l'altra, fin dove arriva, danno. */
const TORRE_TIRO = { durata: 1.9, gittata: 480, danno: { fortino: 14, conquista: 11 } };
const ONAGRO_GITTATA = 520;
/** Rallenta gli scontri (danni divisi per tanto), per lasciare il tempo di comandare. In campo aperto ci pensano le parate. */
const RESPIRO = { mischia: { campo: 1, fortino: 1.7, conquista: 1.7 }, tiri: { campo: 1.5, fortino: 1.35, conquista: 1.35 } };

/** `fortino`: i Romani difendono la loro città. `conquista`: assalgono il fortino dei barbari. `campo`: campo aperto. */
export type Scenario = 'fortino' | 'conquista' | 'campo';
export type Lato = 'romani' | 'nemici';
/** I lancieri sono le legioni statiche: fanti in tutto, ma con ordini loro quando comanda il giocatore. */
export type Reparto = Classe | 'lancieri';
export type Formazione = 'linea' | 'quadrato';
export type PostoArcieri = 'dietro' | 'lati' | 'mura';
export type Mira = { che: 'porta' | 'tratto' | 'torre'; k: number };
/** `tieni`: al proprio posto, contro chi si avvicina. `assalto`: addosso a chiunque (lo usa il computer). */
export type Ordine = { che: 'tieni' } | { che: 'assalto' } | { che: 'attacca'; id: number } | { che: 'opera'; mira: Mira };

/**
 * La salva: ogni tanto i tiratori nemici tendono tutti insieme e scoccano sui fanti. Si vede arrivare, e la testuggine
 * serve a questo: ferma i fanti e chiude gli scudi, ma dura poco e poi si fa aspettare. Conta il momento.
 */
export const SALVA = { preavviso: 2.3, volo: 0.9, danno: 8, minimo: 4, ogni: [8, 13] } as const;
export const TESTUGGINE = {
  /** secondi per chiudere gli scudi, e poi quanto restano chiusi */
  chiude: 0.7, dura: 4,
  /** chiusa entro tanto dall'arrivo della salva è perfetta: nessun danno, e si può rifare quasi subito */
  perfetta: 1.2,
  attesa: 13, attesaPerfetta: 5,
  /** quanto passa dei tiri a scudi chiusi e mentre si chiudono */
  passa: 0.15, inChiusura: 0.6,
};
export interface Salva { da: number; scocca: number; arriva: number; esito?: 'perfetta' | 'coperti' | 'tardi' | 'scoperti' }

/** Secondi fra una carica e l'altra, per il computer. */
const RICARICA = 14;
/**
 * Finché le macchine lavorano, i fanti barbari aspettano la breccia fuori tiro. Ogni tanto una squadra corre a battere la
 * porta a mano: secondi fra una prova e l'altra, probabilità che parta, parte dei fanti, quanto insiste, quanto valgono di più i colpi (vengono con asce e travi). Con metà
 * della squadra a terra gli altri tornano indietro.
 */
const SQUADRA = { ogni: [10, 20], parte: 0.65, quota: [0.25, 0.45], dura: 38, minimo: 3, colpi: 3 } as const;
/** Quanto si allontana da solo dal suo posto chi lo tiene. */
const GUARDIA = { fanti: 120, tiratori: 0, cavalieri: 130, macchine: 0 };

export interface Omino {
  id: number;
  lato: Lato;
  tipo: TipoId;
  /** 'romani' o la fazione: dà i colori */
  fazione: string;
  x: number;
  y: number;
  hp: number;
  /** direzione dello sguardo, in radianti (0 est, in senso orario) */
  dir: number;
  azione: 'fermo' | 'cammina' | 'colpisce' | 'morto';
  /** inizio dell'azione in corso */
  da: number;
  /** strada percorsa, per il passo dell'animazione */
  passi: number;
  /** quando arriva il colpo (o parte il tiro) e quando può darne un altro */
  colpoA: number;
  prontoA: number;
  tiro: boolean;
  bersaglio: number;
  sceglieA: number;
  /** si sta lanciando di corsa sul nemico (fanti barbari) */
  corre?: boolean;
  /** fin quando è scosso dalla carica che ha spezzato il suo assalto */
  scossoFino?: number;
  /** secondi di corsa di fila: lo slancio della carica */
  slancio: number;
  munizioni: number;
  mischiaA: number;
  slot: { x: number; y: number };
  /** tende per la salva, e scocca con gli altri */
  salva?: boolean;
  /** il suo posto nella testuggine: davanti con lo scudo a muro, o dietro con lo scudo a tetto */
  posto?: { x: number; y: number; scudo: 'muro' | 'tetto' };
  /** macchine: che cosa stanno battendo */
  mira?: Mira;
  /** sta sul camminamento, sul tratto di mura con questo numero; oppure ci sta salendo */
  sopra?: number;
  sale?: number;
  /** corre a battere la porta con la sua squadra */
  squadra?: boolean;
  /** la carica: fin quando ogni colpo vale di più */
  caricaFino?: number;
}
/** Un'opera del fronte che le macchine possono abbattere. */
export interface Opera { x: number; y: number; hp: number; colpitaA: number; giuA?: number }
/** La torre ha il suo arciere: non si può colpire, cade con lei. */
export interface Torre extends Opera { tiraDa: number; prontoA: number; dir: number }

export interface Proiettile { arma: 'freccia' | 'pietra' | 'masso'; x0: number; y0: number; x1: number; y1: number; da: number; a: number; lato: Lato; bersaglio: number; danno: number; /** da quanto in alto parte */ alto?: number; /** tirata in alto, oltre le mura */ parabola?: boolean; /** l'opera colpita da un masso */ opera?: Mira; /** fa parte di una salva */ salva?: boolean }
export type Evento = { tipo: 'tiro' | 'mischia' | 'morte' | 'muro' | 'crollo' | 'porta' | 'porta-giu' | 'ordine' | 'fine' | 'scudo' | 'salva' | 'carica'; x: number; y: number; chi?: TipoId; arma?: string; /** chi è caduto */ id?: number };

export interface Comando {
  formazione: Formazione;
  arcieri: PostoArcieri;
  /** fino ad allora l'esercito si sta riordinando, e colpisce meno */
  riordinaFino: number;
  ordini: Record<Reparto, Ordine>;
  /** i lancieri hanno ordini propri; altrimenti seguono quelli dei fanti, e in città non escono */
  lancieri: boolean;
  /** gli arcieri stanno accanto ai fanti anche quando si spostano, finché non ricevono un ordine loro */
  arcieriSeguono: boolean;
  /** la mira scelta per gli arcieri, finché è in piedi */
  miraArcieri: number;
  /** i fanti sono, o devono andare, fuori dalle mura: la porta si apre per loro */
  fuori: boolean;
  coesione: number;
  morale: number;
  /** forza ponderata alla partenza, quella persa dall'ultimo conto, e i reparti già distrutti */
  forza: number;
  persa: number;
  distrutti: Reparto[];
  colpitoA: number;
  urtoA: number;
  adattaA: number;
  caricaA: number;
  iniziali: number;
  vivi: number;
  /** tiri ricevuti dai fanti di recente (decade) */
  sottoTiro: number;
  /** la testuggine: quando gli scudi sono chiusi, quando si riaprono, quando si può rifare */
  testuggineDa: number;
  testuggineFino: number;
  testugginePronta: number;
}

export interface Battaglia {
  scenario: Scenario;
  /** chi sta dentro le mura; in campo aperto nessuno */
  difende?: Lato;
  t: number;
  seme: number;
  /** forza dei Romani rispetto al solito (1) */
  forza: number;
  omini: Omino[];
  tiri: Proiettile[];
  eventi: Evento[];
  comandi: Record<Lato, Comando>;
  porta: { hp: number; aperta: boolean; giuA?: number };
  tratti: Opera[];
  torri: Torre[];
  /** `pari`: cala la notte (solo se c'è un limite di tempo) */
  esito?: 'vittoria' | 'sconfitta' | 'pari';
  limite: number;
  fineA: number;
  /** chi è guidato dal computer */
  bot: Record<Lato, boolean>;
  botA: number;
  animiA: number;
  rottaA: number;
  /** la salva in arrivo (o appena caduta) e quando i nemici ci riprovano */
  salva?: Salva;
  salvaA: number;
  /** la squadra alla porta: quanti erano e fin quando insistono; e quando ci si riprova */
  squadra?: { uomini: number; fino: number };
  squadraA: number;
  /** i tiratori nemici vengono avanti per avere i fanti a tiro: sotto le mura, o in campo se non hanno fanti da seguire */
  siAccostano: boolean;
}

export interface Preparazione { scenario: Scenario; fazione: string; nemici: number; romani: Record<Romano, number>; seme: number;
  /** più nemici insieme (campagna): fazione e uomini; sostituisce `fazione` e `nemici` */
  schiere?: [string, number][];
  /** forza dei Romani rispetto al solito (1): il generale scelto dal giocatore */
  forza?: number;
  /** secondi dopo i quali cala la notte */
  limite?: number;
  /** le macchine d'assedio di chi assale; se mancano, quelle di ogni popolo (dati.ts), o le catapulte dei Romani */
  macchine?: Record<Macchina, number> }

/** Le catapulte che i Romani portano alla conquista: una, o due se sono in molti. */
export const catapulteDi = (romani: Record<Romano, number>): number => (Object.values(romani).reduce((s, n) => s + n, 0) >= 26 ? 2 : 1);

export const altro = (l: Lato): Lato => (l === 'romani' ? 'nemici' : 'romani');
/** Verso dove guarda un esercito: 1 est, -1 ovest. */
export const versoDi = (b: Pick<Battaglia, 'difende'>, l: Lato): 1 | -1 => ((b.difende ? l === b.difende : l === 'romani') ? 1 : -1);
const guarda = (b: Battaglia, l: Lato) => (versoDi(b, l) > 0 ? 0 : Math.PI);
export const conMura = (b: Pick<Battaglia, 'scenario'>) => b.scenario !== 'campo';
const vivo = (o: Omino) => o.azione !== 'morto';
/** Con la radice e non con Math.hypot, che è molto più lento: si chiama milioni di volte a battaglia. */
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => { const x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); };
type Punto = { x: number; y: number };
const limita = (v: number, a: number, z: number) => Math.min(z, Math.max(a, v));
/** Dentro le mura (in campo aperto non c'è un dentro). */
export const dentro = (b: Battaglia, o: Punto) => conMura(b) && o.x < MURO_X && o.x > MURO_E && o.y > MURO_N && o.y < MURO_S;
/** Dentro le mura ma nascosto dietro quelle del fronte. */
export const coperto = (b: Battaglia, o: Punto) => dentro(b, o) && o.x > IN_VISTA;
export const repartoDiTipo = (id: TipoId): Classe => tipo(id).classe;
/** Un tiro in alto, sopra le mura del forte assediato: lo fanno gli arcieri romani da fuori, su chi è a terra dentro. */
export const oltreMura = (b: Battaglia, o: Omino, v: Omino) => b.scenario === 'conquista' && o.lato === 'romani' && v.sopra === undefined && dentro(b, v) && !dentro(b, o);
/** Il nemico è a tiro? Oltre le mura si arriva più lontano, ma solo da dove si potrebbe colpire anche chi ci sta sopra. */
const arriva = (b: Battaglia, o: Omino, v: Omino) => { const g = tipo(o.tipo).tiro?.gittata ?? 0; return dist(o, v) < g + (oltreMura(b, o, v) && o.x < MURO_X + g ? COMBAT.parabola.gittata : 0); };
export const eMacchina = (o: { tipo: TipoId }) => tipo(o.tipo).classe === 'macchine';
/** A quali ordini obbedisce: come il suo tipo, tranne i lancieri quando hanno ordini propri. */
export const repartoDi = (b: Battaglia, o: Omino): Reparto => (o.lato === 'romani' && o.tipo === ROMANI.stat && b.comandi.romani.lancieri ? 'lancieri' : repartoDiTipo(o.tipo));
const aPiedi = (r: Reparto) => r === 'fanti' || r === 'lancieri';
/** I legati tengono le legioni statiche in città; il giocatore può mandarle fuori. */
export const puoUscire = (b: Battaglia, o: Omino) => !(b.scenario === 'fortino' && o.tipo === ROMANI.stat && !b.comandi.romani.lancieri);

function caso(b: Battaglia): number {
  b.seme = (b.seme + 0x6d2b79f5) | 0;
  let t = Math.imul(b.seme ^ (b.seme >>> 15), 1 | b.seme);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const vivi = (b: Battaglia, lato: Lato, r?: Classe) => b.omini.filter((o) => vivo(o) && o.lato === lato && (r ? repartoDiTipo(o.tipo) === r : !eMacchina(o)));
/** Chi obbedisce agli ordini di quel reparto. */
const agliOrdini = (b: Battaglia, lato: Lato, r: Reparto) => b.omini.filter((o) => vivo(o) && o.lato === lato && repartoDi(b, o) === r);
/** Nessun fante in piedi ha l'ordine di muoversi. */
const piediFermi = (b: Battaglia, lato: Lato) => {
  const c = b.comandi[lato];
  return c.lancieri ? vivi(b, lato, 'fanti').every((o) => c.ordini[repartoDi(b, o)].che === 'tieni') : c.ordini.fanti.che === 'tieni';
};
/** I fanti che tengono il posto, a blocchi: chi è dentro e chi è fuori, e i lancieri a parte se stanno lontani dagli altri. */
function blocchi(b: Battaglia, lato: Lato): Omino[][] {
  const c = b.comandi[lato], fermi = (r: Reparto) => (c.ordini[r].che === 'tieni' ? agliOrdini(b, lato, r) : []), f = fermi('fanti'), l = c.lancieri ? fermi('lancieri') : [];
  const gruppi = f.length && l.length && dist(centroDi(f.map((o) => o.slot)), centroDi(l.map((o) => o.slot))) > INSIEME ? [f, l] : [[...f, ...l]];
  return gruppi.flatMap((g) => [g.filter((o) => dentro(b, o.slot)), g.filter((o) => !dentro(b, o.slot))]).filter((g) => g.length);
}
/** Fanti e lancieri più vicini di così fanno una formazione sola. */
const INSIEME = 110;
const centroDi = (l: Punto[]): Punto => ({ x: l.reduce((s, o) => s + o.x, 0) / (l.length || 1), y: l.reduce((s, o) => s + o.y, 0) / (l.length || 1) });
/** Quanto pesa un uomo nella forza dell'esercito. */
const pesoDi = (o: { tipo: TipoId }) => COMBAT.forza[repartoDiTipo(o.tipo)] * (tipo(o.tipo).area ? 4 : 1);

/** Dà ai lancieri ordini propri: lo fa chi comanda di persona. */
export function separaLancieri(b: Battaglia): void { b.comandi.romani.lancieri = true; }

export function nuovaBattaglia(p: Preparazione, bot: Record<Lato, boolean> = { romani: false, nemici: true }): Battaglia {
  const { scenario } = p, mura = scenario !== 'campo', difende: Lato | undefined = scenario === 'fortino' ? 'romani' : scenario === 'conquista' ? 'nemici' : undefined;
  const comando = (lato: Lato): Comando => ({
    formazione: 'linea', arcieri: lato === difende ? 'mura' : 'dietro', riordinaFino: 0, arcieriSeguono: true, miraArcieri: -1, fuori: false,
    lancieri: false, ordini: { fanti: { che: 'tieni' }, lancieri: { che: 'tieni' }, tiratori: { che: 'tieni' }, cavalieri: { che: 'tieni' }, macchine: { che: 'tieni' } },
    coesione: 100, morale: 100, forza: 1, persa: 0, distrutti: [], colpitoA: -9, urtoA: -99, adattaA: 3, caricaA: 0, iniziali: 0, vivi: 0, sottoTiro: 0,
    testuggineDa: -9, testuggineFino: -9, testugginePronta: 0,
  });
  const schiere = p.schiere ?? [[p.fazione, p.nemici] as [string, number]];
  const opere = mura ? OPERE[scenario] : undefined;
  const b: Battaglia = {
    scenario, difende, t: 0, seme: p.seme | 0, forza: p.forza ?? 1, omini: [], tiri: [], eventi: [],
    comandi: { romani: comando('romani'), nemici: comando('nemici') },
    porta: { hp: opere?.porta ?? 0, aperta: false }, fineA: 0,
    tratti: opere ? TRATTI_Y.map((y) => ({ x: MURO_X, y, hp: opere.tratto, colpitaA: -9 })) : [],
    torri: opere ? TORRI.map((t, k) => ({ ...t, hp: opere.torre, colpitaA: -9, tiraDa: -9, prontoA: k * 0.23, dir: 0 })) : [],
    bot, botA: 1, animiA: 0.5, rottaA: 5, salvaA: 5, squadraA: 0, siAccostano: false, limite: p.limite ?? Infinity,
  };
  // Ogni popolo ha le sue abitudini; il giocatore vede la formazione e risponde.
  if (!mura) {
    const u = caso(b);
    b.comandi.nemici.formazione = u < 0.5 ? 'linea' : 'quadrato';
    b.comandi.nemici.arcieri = caso(b) < COMBAT.copertura.dietro ? 'dietro' : 'lati';
  }
  const metti = (lato: Lato, chi: string, id: TipoId, x: number, y: number): Omino => {
    const o: Omino = {
      id: b.omini.length, lato, tipo: id, fazione: chi, x, y, slot: { x, y }, hp: tipo(id).hp, dir: guarda(b, lato),
      azione: 'fermo', da: -caso(b) * 5, passi: caso(b) * 90, colpoA: 0, prontoA: caso(b), tiro: false, bersaglio: -1, sceglieA: caso(b) * 0.5,
      slancio: 0, munizioni: lato === difende ? 90 : lato === 'romani' ? 40 : 24, mischiaA: -99,
    };
    b.omini.push(o);
    return o;
  };
  const truppe: Record<Lato, [TipoId, number, string][]> = {
    romani: (['stat', 'mob', 'aux', 'cav'] as const).map((k): [TipoId, number, string] => [ROMANI[k], p.romani[k], 'romani']),
    nemici: schiere.flatMap(([f, n]) => componi(fazione(f), n).map(([id, k]): [TipoId, number, string] => [id, k, f])),
  };
  for (const lato of ['romani', 'nemici'] as const) {
    const v = versoDi(b, lato), qui = lato === difende;
    const y = mura ? (qui ? PORTA_Y : 520) : 360;
    // I più avanti sono i primi della lista: servono a dare i posti in ordine.
    const base = mura ? (qui ? PIAZZA.x1 - 90 : 1230) : lato === 'romani' ? 470 : 1300;
    const arcieri: Omino[] = [], cavalieri: Omino[] = [];
    let k = 0;
    for (const [id, n, chi] of truppe[lato]) for (let i = 0; i < n; i++) {
      const o = metti(lato, chi, id, base - v * 0.01 * k++, y + (i % 2 ? 1 : -1) * i), r = repartoDiTipo(id);
      if (r === 'tiratori') arcieri.push(o); else if (r === 'cavalieri') cavalieri.push(o);
    }
    const fanti = vivi(b, lato, 'fanti');
    postiFanti(b, lato, fanti, base, y);
    // In città gli arcieri salgono sul camminamento, dalla porta verso gli angoli, tre per tratto. A cavallo non si sale.
    if (qui) {
      const tratti = [3, 4, 2, 5, 1, 6, 0, 7];
      let k = 0, terra = 0;
      for (const o of arcieri) {
        if (!tipo(o.tipo).montato && k < tratti.length * 3) {
          const t = tratti[Math.floor(k / 2) % 4 * 2 + (k % 2)];
          o.sopra = t;
          o.slot = { x: MURO_X, y: TRATTI_Y[t] + [0, -20, 20][Math.floor(k / 8)] };
          k++;
        } else { o.slot = { x: PIAZZA.x1 - 30 * Math.floor(terra / 8), y: PORTA_Y + (terra % 2 ? 1 : -1) * (130 + Math.floor((terra % 8) / 2) * 34) }; terra++; }
      }
      // Due file; se sono tanti, di più e corte: altrimenti le ultime finirebbero oltre il muro di fondo.
      const file = cavalieri.length > 14 ? Math.ceil(cavalieri.length / 5) : 2;
      cavalieri.forEach((o, i) => { o.slot = { x: 400 - Math.floor(i / file) * 44, y: 312 + (i % file) * 34 }; });
    } else {
      postiTiratori(b, lato);
      // Cavalleria sulle due ali.
      const y0 = mura ? 230 : 105, y1 = mura ? 850 : 610;
      cavalieri.forEach((o, i) => { const j = Math.floor(i / 2); o.slot = { x: base - v * (Math.floor(j / 3) * 50), y: (i % 2 ? y1 : y0) + ((j % 3) - 1) * 40 }; });
    }
    for (const o of [...fanti, ...arcieri, ...cavalieri]) { o.x = o.slot.x + (o.sopra === undefined ? (caso(b) - 0.5) * 6 : 0); o.y = o.slot.y + (o.sopra === undefined ? (caso(b) - 0.5) * 6 : 0); }
    if (mura && !qui) {
      const dati = lato === 'romani' ? { ariete: 0, onagro: catapulteDi(p.romani) } : (['ariete', 'onagro'] as const).reduce((s, m) => ({ ...s, [m]: Math.max(...schiere.map(([f]) => MACCHINE[f]?.[m] ?? 0)) }), { ariete: 0, onagro: 0 });
      const m = p.macchine ?? dati, chi = lato === 'romani' ? 'romani' : schiere[0][0];
      for (let i = 0; i < m.ariete; i++) metti(lato, chi, 'ariete', 1090, PORTA_Y - i * 190);
      for (let i = 0; i < m.onagro; i++) metti(lato, chi, 'onagro', 1130, PORTA_Y - 100 + (i % 2 ? 1 : -1) * (190 + i * 20));
    }
    const c = b.comandi[lato];
    c.iniziali = c.vivi = fanti.length + arcieri.length + cavalieri.length;
    c.forza = Math.max(1, [...fanti, ...arcieri, ...cavalieri].reduce((s, o) => s + pesoDi(o), 0));
  }
  return b;
}

// ---- Posti in formazione -----------------------------------------------------

/** Dà a ogni fante un posto attorno a (x, y): file lunghe in linea, un blocco in quadrato. Chi è avanti resta avanti. */
function postiFanti(b: Battaglia, lato: Lato, gente: Omino[], x: number, y: number): void {
  const n = gente.length;
  if (!n) return;
  const c = b.comandi[lato], v = versoDi(b, lato), q = c.formazione === 'quadrato', dy = q ? 21 : 26, dx = q ? 21 : 27, inCitta = dentro(b, { x, y });
  const spazio = inCitta ? 210 : b.scenario === 'campo' ? (c.arcieri === 'lati' ? 420 : 530) : 460;
  const perFila = limita(q ? Math.ceil(Math.sqrt(n) * 1.15) : Math.max(6, Math.ceil(n / (inCitta ? 4 : 2))), 3, Math.floor(spazio / dy));
  const righe = Math.ceil(n / perFila), mezza = ((Math.min(n, perFila) - 1) / 2) * dy, piano = PIANO[b.scenario];
  const yc = inCitta ? limita(y, PIAZZA.y0 - 90 + mezza, PIAZZA.y1 + 90 - mezza) : limita(y, 66 + mezza, piano.h - 20 - mezza);
  const l = [...gente].sort((a, z) => v * (z.x - a.x));
  for (let r = 0; r < righe; r++) {
    const riga = l.slice(r * perFila, (r + 1) * perFila).sort((a, z) => a.y - z.y);
    riga.forEach((o, i) => { o.slot = { x: limita(x + v * ((righe - 1) / 2 - r) * dx, 20, piano.w - 20), y: yc + (i - (riga.length - 1) / 2) * dy }; });
  }
}
/** Gli arcieri dietro ai fanti o ai loro lati. Chi è sulle mura non si muove. */
function postiTiratori(b: Battaglia, lato: Lato): void {
  const c = b.comandi[lato], v = versoDi(b, lato), gente = vivi(b, lato, 'tiratori').filter((o) => o.sopra === undefined && o.sale === undefined), fanti = vivi(b, lato, 'fanti');
  if (!gente.length) return;
  const posti = fanti.map((o) => (c.ordini[repartoDi(b, o)].che !== 'tieni' ? o : o.slot)), m = posti.length ? centroDi(posti) : centroDi(gente.map((o) => o.slot));
  const fondo = posti.length ? Math.max(...posti.map((p) => v * (m.x - p.x))) : 0, mezza = posti.length ? Math.max(...posti.map((p) => Math.abs(p.y - m.y))) : 0, h = PIANO[b.scenario].h;
  const l = [...gente].sort((a, z) => a.y - z.y);
  if (c.arcieri === 'lati' && posti.length) {
    const sopra = Math.ceil(l.length / 2);
    l.forEach((o, i) => {
      const su = i < sopra, k = su ? sopra - 1 - i : i - sopra, passo = tipo(o.tipo).montato ? 40 : 26;
      o.slot = { x: limita(m.x - v * (Math.floor(k / 4) * passo), 20, PIANO[b.scenario].w - 20), y: limita(m.y + (su ? -1 : 1) * (mezza + 44 + (k % 4) * passo), 64, h - 16) };
    });
    return;
  }
  const perFila = 14;
  l.forEach((o, i) => {
    const r = i % Math.ceil(l.length / perFila), nella = Math.floor(i / Math.ceil(l.length / perFila)), larga = Math.ceil(l.length / Math.ceil(l.length / perFila)), passo = tipo(o.tipo).montato ? 40 : 32;
    o.slot = { x: limita(m.x - v * (fondo + 58 + r * 34), 20, PIANO[b.scenario].w - 20), y: limita(m.y + (nella - (larga - 1) / 2) * passo, 64, h - 16) };
  });
}

// ---- Contesto: chi è in superiorità, chi è impegnato -------------------------

const impegnato = (b: Battaglia, o: Omino) => b.t - o.mischiaA < 1.6;
export const varcoLibero = (b: Battaglia) => b.porta.hp <= 0 || b.porta.aperta;
/** I passaggi nel fronte: la porta aperta o sfondata, e i tratti crollati. */
export const passaggi = (b: Battaglia): { y: number; mezzo: number }[] => [
  ...(varcoLibero(b) ? [{ y: PORTA_Y, mezzo: VARCO / 2 - 8 }] : []),
  ...b.tratti.filter((t) => t.hp <= 0).map((t) => ({ y: t.y, mezzo: TRATTO / 2 - 5 })),
];
/** C'è una breccia: porta sfondata o un tratto di mura a terra. */
export const breccia = (b: Battaglia) => conMura(b) && (b.porta.hp <= 0 || b.tratti.some((t) => t.hp <= 0));
function raggiungibile(b: Battaglia, o: Omino, v: Omino): boolean {
  if (!conMura(b)) return true;
  // A chi sta sul camminamento si arriva solo da dentro.
  if (o.sopra !== undefined || v.sopra !== undefined) return dentro(b, o.sopra !== undefined ? v : o) || (v.sopra !== undefined && breccia(b));
  return dentro(b, o) === dentro(b, v) || varcoLibero(b) || breccia(b) || (o.lato === b.difende && repartoDiTipo(o.tipo) === 'cavalieri');
}

/** Rapporto fra i nostri combattenti da mischia e i loro: decide fra linea e quadrato. */
export function rapporto(b: Battaglia, lato: Lato): number {
  let m = rapporti.get(b);
  if (!m || m.t !== b.t) {
    const f = { romani: 0.5, nemici: 0.5 }, p = { romani: 0.5, nemici: 0.5 };
    for (const o of b.omini) if (vivo(o)) { const r = repartoDiTipo(o.tipo); if (r === 'fanti' || r === 'cavalieri') f[o.lato] += tipo(o.tipo).hp / 90; p[o.lato] += pesoDi(o); }
    rapporti.set(b, (m = { t: b.t, romani: f.romani / f.nemici, nemici: f.nemici / f.romani, forza: p.romani / p.nemici }));
  }
  return m[lato];
}
/** Il rapporto serve a ogni colpo: si calcola una volta per istante. */
const rapporti = new WeakMap<Battaglia, { t: number; romani: number; nemici: number; forza: number }>();
/** Rapporto di forza ponderata, arcieri compresi. */
export function forze(b: Battaglia, lato: Lato): number { rapporto(b, lato); const f = rapporti.get(b)!.forza; return lato === 'romani' ? f : 1 / f; }

/** Le due scelte insieme: A, B, C o D. */
export const schema = (c: Pick<Comando, 'formazione' | 'arcieri'>): Schema => (c.arcieri === 'lati' ? (c.formazione === 'linea' ? 'A' : 'B') : c.formazione === 'linea' ? 'C' : 'D');
/** Moltiplicatore tattico dei danni di un esercito: solo in campo aperto. */
export const tattico = (b: Battaglia, lato: Lato): number => (conMura(b) ? 1 : 1 + COMBAT.matrice[schema(b.comandi[lato])][schema(b.comandi[altro(lato)])] * COMBAT.passoTattico);
/** Lo schema che rende di più contro quello nemico. */
export function contromossa(b: Battaglia, lato: Lato): Schema {
  const loro = schema(b.comandi[altro(lato)]);
  return (['A', 'B', 'C', 'D'] as const).reduce((m, s) => (COMBAT.matrice[s][loro] > COMBAT.matrice[m][loro] ? s : m));
}
export const fattoreCoesione = (coesione: number) => 0.65 + (0.35 * coesione) / 100;
/** Quanto rende chi colpisce, secondo gli animi del suo esercito. */
function vigore(b: Battaglia, lato: Lato, r: Classe): number {
  const c = b.comandi[lato], rotta = c.coesione < COMBAT.coesione.rottura;
  return tattico(b, lato) * fattoreCoesione(c.coesione) * (c.morale < 40 ? 0.85 : c.morale < 60 ? 0.95 : 1) * (b.t < c.riordinaFino ? COMBAT.cambio.attacco : 1) * (rotta && r === 'fanti' ? COMBAT.coesione.fanti : rotta && r === 'tiratori' ? COMBAT.coesione.arcieri : 1);
}

/** La testuggine si sta chiudendo, è chiusa, o non c'è. */
export function testuggine(b: Battaglia, lato: Lato): 'chiude' | 'chiusa' | undefined {
  const c = b.comandi[lato];
  return b.t >= c.testuggineFino ? undefined : b.t >= c.testuggineDa ? 'chiusa' : 'chiude';
}
/** Fanti vicini fanno blocchi di una dozzina: ognuno ha il suo posto, la prima fila guarda il nemico. */
function schieraTestuggine(b: Battaglia, lato: Lato): void {
  const v = versoDi(b, lato), liberi = new Set(vivi(b, lato, 'fanti'));
  for (const primo of liberi) {
    const gruppo = [primo];
    liberi.delete(primo);
    for (const o of gruppo) for (const v of liberi) if (dist(o, v) < 52 && dentro(b, o) === dentro(b, v)) { liberi.delete(v); gruppo.push(v); }
    gruppo.sort((p, q) => p.y - q.y);
    const blocchi = Math.ceil(gruppo.length / 14);
    for (let k = 0; k < blocchi; k++) {
      const l = gruppo.slice(Math.round((k * gruppo.length) / blocchi), Math.round(((k + 1) * gruppo.length) / blocchi)), file = Math.ceil(Math.sqrt(l.length));
      const x = l.reduce((s, o) => s + o.x, 0) / l.length, y = l.reduce((s, o) => s + o.y, 0) / l.length, righe = Math.ceil(l.length / file);
      l.sort((p, q) => v * (q.x - p.x));
      for (let r = 0; r < righe; r++) {
        const riga = l.slice(r * file, (r + 1) * file).sort((p, q) => p.y - q.y);
        riga.forEach((o, i) => { o.posto = { x: x + v * ((righe - 1) / 2 - r) * 15, y: y + (i - (riga.length - 1) / 2) * 17, scudo: r ? 'tetto' : 'muro' }; });
      }
    }
  }
}


// ---- Ordini ------------------------------------------------------------------

const segnala = (b: Battaglia) => { b.eventi.push({ tipo: 'ordine', x: 0, y: 0 }); return true; };
/** Un nuovo ordine ai fanti scioglie la testuggine. */
const sciogli = (b: Battaglia, lato: Lato) => { const c = b.comandi[lato]; c.testuggineFino = Math.min(c.testuggineFino, b.t); };

/** Un reparto addosso a un nemico: i fanti e i cavalieri ci vanno, gli arcieri lo prendono di mira. */
export function attacca(b: Battaglia, lato: Lato, r: Reparto, id: number): boolean {
  const v = b.omini[id], c = b.comandi[lato], gente = agliOrdini(b, lato, r);
  if (b.esito || !v || !vivo(v) || v.lato === lato || !gente.length || r === 'macchine') return false;
  if (r === 'tiratori') {
    c.miraArcieri = id;
    // Se nessuno ci arriva, si avvicinano; chi è sulle mura resta dov'è.
    if (!gente.some((o) => arriva(b, o, v))) c.ordini.tiratori = { che: 'attacca', id };
    for (const o of gente) o.sceglieA = b.t;
    return segnala(b);
  }
  if (aPiedi(r)) { if (b.scenario === 'fortino' && lato === 'romani' && !dentro(b, v) && !gente.some((o) => puoUscire(b, o))) return false; sciogli(b, lato); }
  c.ordini[r] = { che: 'attacca', id };
  if (r === 'cavalieri') c.caricaA = b.t;
  aggiornaFuori(b, lato);
  return segnala(b);
}
/** Un reparto in un punto, in formazione. Lì resta, e affronta chi si avvicina. */
export function manda(b: Battaglia, lato: Lato, r: Reparto, x: number, y: number): boolean {
  const c = b.comandi[lato];
  let gente = agliOrdini(b, lato, r);
  if (b.esito || r === 'macchine' || !gente.length) return false;
  const piano = PIANO[b.scenario];
  x = limita(x, 30, piano.w - 30);
  y = limita(y, 70, piano.h - 24);
  c.ordini[r] = { che: 'tieni' };
  if (aPiedi(r)) {
    sciogli(b, lato);
    if (b.scenario === 'fortino' && lato === 'romani' && !dentro(b, { x, y })) gente = gente.filter((o) => puoUscire(b, o));
    if (!gente.length) return false;
    // In città ci si raduna in piazza: fra le case non c'è posto per le file.
    if (dentro(b, { x, y })) { x = limita(x, PIAZZA.x0 + 40, PIAZZA.x1 - 20); y = PORTA_Y; }
    // Mandati accanto agli altri fanti fermi, si mettono in fila con loro invece di pestarsi i piedi.
    const altri = c.lancieri ? agliOrdini(b, lato, r === 'fanti' ? 'lancieri' : 'fanti') : [];
    if (altri.length && c.ordini[r === 'fanti' ? 'lancieri' : 'fanti'].che === 'tieni') { const m = centroDi(altri.map((o) => o.slot)); if (dist(m, { x, y }) < INSIEME && dentro(b, m) === dentro(b, { x, y })) gente = [...gente, ...altri]; }
    postiFanti(b, lato, gente, x, y);
    if (c.arcieriSeguono) postiTiratori(b, lato);
  } else {
    const perFila = r === 'cavalieri' ? 6 : 12, passo = r === 'cavalieri' ? 42 : 28, v = versoDi(b, lato);
    if (r === 'tiratori') { c.arcieriSeguono = false; c.miraArcieri = -1; gente = gente.filter((o) => o.sopra === undefined); }
    const l = [...gente].sort((a, z) => a.y - z.y), righe = Math.ceil(l.length / perFila);
    l.forEach((o, i) => { const k = Math.floor(i / righe), n = Math.ceil(l.length / righe); o.slot = { x: limita(x - v * (i % righe) * passo, 20, piano.w - 20), y: limita(y + (k - (n - 1) / 2) * passo, 62, piano.h - 14) }; });
  }
  aggiornaFuori(b, lato);
  return segnala(b);
}
/** Le macchine tirano su un'opera delle mura; i fanti vanno a battere la porta. */
export function batti(b: Battaglia, lato: Lato, r: Reparto, mira: Mira): boolean {
  const c = b.comandi[lato];
  if (b.esito || lato === b.difende || !conMura(b) || !agliOrdini(b, lato, r).length || operaDi(b, mira).hp <= 0) return false;
  if (aPiedi(r)) { mira = { che: 'porta', k: 0 }; if (b.porta.hp <= 0) return false; sciogli(b, lato); } else if (r !== 'macchine') return false;
  c.ordini[r] = { che: 'opera', mira };
  return segnala(b);
}
/** Allarga la fila o serra i ranghi: ci vuole un momento, e costa un po' di coesione. */
export function schieraFanti(b: Battaglia, lato: Lato, f: Formazione): boolean {
  const c = b.comandi[lato], gente = vivi(b, lato, 'fanti');
  if (b.esito || c.formazione === f || b.t < c.riordinaFino || !gente.length) return false;
  c.formazione = f;
  riordina(b, c);
  sciogli(b, lato);
  for (const g of blocchi(b, lato)) { const m = centroDi(g.map((o) => o.slot)); postiFanti(b, lato, g, m.x, m.y); }
  if (c.arcieriSeguono) postiTiratori(b, lato);
  return segnala(b);
}
export function schieraArcieri(b: Battaglia, lato: Lato, dove: PostoArcieri): boolean {
  const c = b.comandi[lato], gente = vivi(b, lato, 'tiratori');
  if (b.esito || (c.arcieri === dove && c.arcieriSeguono) || b.t < c.riordinaFino || !gente.length || (dove === 'mura' && lato !== b.difende)) return false;
  if (c.arcieri !== dove) riordina(b, c);
  c.arcieri = dove;
  c.arcieriSeguono = true;
  c.ordini.tiratori = { che: 'tieni' };
  if (dove === 'mura') {
    const posti = b.tratti.flatMap((t, k) => (t.hp > 0 ? [0, -20, 20].map((d) => ({ k, y: t.y + d })) : [])).filter((q) => !gente.some((o) => o.sopra === q.k && Math.abs(o.slot.y - q.y) < 5));
    for (const o of gente) if (o.sopra === undefined && !tipo(o.tipo).montato) {
      posti.sort((p, q) => Math.abs(p.y - o.y) - Math.abs(q.y - o.y));
      const q = posti.shift();
      if (q) { o.sale = q.k; o.slot = { x: MURO_X - SPESSORE - 4, y: q.y }; }
    }
  } else {
    for (const o of gente) { o.sale = undefined; if (o.sopra !== undefined) { o.sopra = undefined; o.x = MURO_X - SPESSORE - 6; } }
    postiTiratori(b, lato);
  }
  return segnala(b);
}
function riordina(b: Battaglia, c: Comando): void {
  c.riordinaFino = b.t + COMBAT.cambio.durata;
  c.coesione = Math.max(0, c.coesione - COMBAT.cambio.coesione);
}
export function faiTestuggine(b: Battaglia, lato: Lato): boolean {
  const c = b.comandi[lato];
  if (b.esito || lato !== 'romani' || b.t < c.testugginePronta || !vivi(b, lato, 'fanti').length) return false;
  c.testuggineDa = b.t + TESTUGGINE.chiude;
  c.testuggineFino = c.testuggineDa + TESTUGGINE.dura;
  c.testugginePronta = b.t + TESTUGGINE.attesa;
  schieraTestuggine(b, lato);
  return segnala(b);
}
/** L'ordine del reparto lo porta, o lo tiene, fuori dalle mura. */
function vaFuori(b: Battaglia, r: Reparto): boolean {
  const o = b.comandi.romani.ordini[r], v = o.che === 'attacca' ? b.omini[o.id] : undefined, gente = agliOrdini(b, 'romani', r);
  if (r === 'lancieri' && !gente.length) return false;
  return o.che === 'assalto' || (v ? !dentro(b, v) : gente.some((u) => !dentro(b, u.slot)));
}
/** La porta della città si apre quando l'ordine porta i fanti fuori. */
function aggiornaFuori(b: Battaglia, lato: Lato): void {
  if (b.scenario !== 'fortino' || lato !== 'romani') return;
  const c = b.comandi.romani;
  c.fuori = vaFuori(b, 'fanti') || (c.lancieri && vaFuori(b, 'lancieri'));
  if (c.fuori && b.porta.hp > 0) b.porta.aperta = true;
}

/** Caduto il bersaglio, un reparto prende il più vicino dello stesso genere, poi uno qualunque; se non c'è, si ferma lì. */
function aggiornaOrdini(b: Battaglia, lato: Lato): void {
  const c = b.comandi[lato], loro = vivi(b, altro(lato));
  if (c.miraArcieri >= 0 && !vivo(b.omini[c.miraArcieri])) c.miraArcieri = -1;
  for (const r of ['fanti', 'lancieri', 'cavalieri', 'tiratori'] as const) {
    const o = c.ordini[r];
    if (o.che === 'opera' && operaDi(b, o.mira).hp <= 0) { c.ordini[r] = breccia(b) ? { che: 'assalto' } : { che: 'tieni' }; continue; }
    if (o.che !== 'attacca' || vivo(b.omini[o.id])) continue;
    const gente = agliOrdini(b, lato, r), era = b.omini[o.id];
    if (!gente.length) continue;
    const m = centroDi(gente), stesso = repartoDiTipo(era.tipo), puo = (v: Omino) => gente.some((g) => raggiungibile(b, g, v) && (dentro(b, v) || puoUscire(b, g)));
    const v = piuVicino(era, loro, (n, d) => d < 260 && repartoDiTipo(n.tipo) === stesso && puo(n)) ?? piuVicino(m, loro, (n, d) => d < 300 && puo(n));
    if (r === 'tiratori') { c.ordini.tiratori = { che: 'tieni' }; if (v && !(b.scenario === 'conquista' && lato === 'romani')) c.miraArcieri = v.id; /* sotto un forte tornano a scegliere da soli, fra le mura e chi è dentro */ else for (const g of gente) if (g.sopra === undefined) g.slot = { x: g.x, y: g.y }; } else if (v) c.ordini[r] = { che: 'attacca', id: v.id };
    else {
      c.ordini[r] = { che: 'tieni' };
      const g = gente.filter((u) => puoUscire(b, u) || dentro(b, m));
      if (aPiedi(r)) { if (b.scenario !== 'fortino' || lato !== 'romani') postiFanti(b, lato, g, m.x, m.y); } else g.forEach((u) => { u.slot = { x: u.x, y: u.y }; });
    }
  }
  if (b.scenario === 'fortino' && lato === 'romani') aggiornaFuori(b, lato);
  // Gli arcieri tengono il passo dei fanti che avanzano.
  if (c.arcieriSeguono && c.arcieri !== 'mura' && !piediFermi(b, lato) && c.ordini.tiratori.che === 'tieni' && !(conMura(b) && lato !== b.difende)) postiTiratori(b, lato);
}
// ---- Movimento --------------------------------------------------------------

/** Prossima tappa verso (x, y), girando attorno alle mura. */
function tappa(b: Battaglia, o: Omino, x: number, y: number): Punto {
  if (b.scenario === 'campo') {
    // La cavalleria in carica corre lungo l'ala e piega sul bersaglio solo quando gli è di fianco.
    const ala = o.y < 170 || o.y > 540;
    return repartoDiTipo(o.tipo) === 'cavalieri' && b.comandi[o.lato].ordini.cavalieri.che !== 'tieni' && ala && Math.abs(x - o.x) > 130 ? { x, y: o.y } : { x, y };
  }
  const qui = dentro(b, o), la = dentro(b, { x, y }), nord = o.y <= MURO_N;
  // La cavalleria esce ed entra dalla porta nord; di lì fuggono anche i difensori in rotta.
  if (o.lato === b.difende && (repartoDiTipo(o.tipo) === 'cavalieri' || b.esito) && qui !== la) {
    if (qui) return Math.abs(o.x - POSTIERLA_X) > 14 && o.y > MURO_N + 60 ? { x: POSTIERLA_X, y: MURO_N + 45 } : { x: POSTIERLA_X, y: MURO_N - 60 };
    if (!nord || o.x > MURO_X + 40) return o.y > MURO_N - 50 ? { x: MURO_X + 80, y: MURO_N - 80 } : { x: POSTIERLA_X, y: MURO_N - 80 };
    return Math.abs(o.x - POSTIERLA_X) > 14 ? { x: POSTIERLA_X, y: MURO_N - 70 } : { x: POSTIERLA_X, y: MURO_N + 50 };
  }
  if (qui !== la) {
    if (!qui && nord && o.x < MURO_X + 40) return { x: MURO_X + 80, y: MURO_N - 80 };
    const p = passaggi(b).sort((a, c) => Math.abs(o.y - a.y) + Math.abs(y - a.y) * 0.5 - Math.abs(o.y - c.y) - Math.abs(y - c.y) * 0.5)[0];
    if (!p) return { x, y };
    const yv = limita(o.y, p.y - p.mezzo + 8, p.y + p.mezzo - 8);
    if (Math.abs(o.y - yv) > 6 && Math.abs(o.x - MURO_X) > SPESSORE) return { x: MURO_X + (qui ? -1 : 1) * (SPESSORE + 16), y: yv };
    return { x: MURO_X + (qui ? 1 : -1) * (SPESSORE + 24), y: yv };
  }
  // Fuori: per passare dal campo al lato nord si gira l'angolo.
  if (!qui && nord && o.x < MURO_X + 30 && y > MURO_N) return { x: MURO_X + 80, y: MURO_N - 80 };
  if (!qui && !nord && x < MURO_X && y <= MURO_N) return { x: MURO_X + 80, y: MURO_N - 80 };
  return { x, y };
}

function muri(b: Battaglia, o: Omino, px: number, py: number): void {
  if (b.scenario === 'campo') return;
  const era = dentro(b, { x: px, y: py });
  if (Math.abs(o.x - MURO_X) < SPESSORE && o.y > MURO_N - 20 && o.y < MURO_S + 20) {
    const p = passaggi(b).find((q) => Math.abs(o.y - q.y) < q.mezzo + 12 || Math.abs(py - q.y) < q.mezzo);
    if (!p) o.x = MURO_X + (px < MURO_X ? -1 : 1) * SPESSORE;
    // Chi era già nel varco resta nel varco, gli altri fuori dal muro.
    else if (Math.abs(o.y - p.y) > p.mezzo) { if (Math.abs(px - MURO_X) < SPESSORE) o.y = limita(o.y, p.y - p.mezzo, p.y + p.mezzo); else o.x = MURO_X + (px < MURO_X ? -1 : 1) * SPESSORE; }
  }
  const passaNord = o.lato === b.difende && (repartoDiTipo(o.tipo) === 'cavalieri' || !!b.esito) && Math.abs(o.x - POSTIERLA_X) < 34;
  if (o.x < MURO_X + SPESSORE && o.x > MURO_E && Math.abs(o.y - MURO_N) < 22 && !passaNord) {
    if (px >= MURO_X + SPESSORE) o.x = MURO_X + SPESSORE;
    else o.y = MURO_N + (py < MURO_N ? -22 : 22);
  }
  if (!era) return;
  o.x = Math.max(o.x, MURO_E + 26);
  o.y = Math.min(o.y, MURO_S - 26);
  // Le case si aggirano: chi ci finisce contro scivola di lato.
  for (const c of [...CASE, PRETORIO]) {
    const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy);
    if (d >= c.r || d < 0.01) continue;
    const s = c.r - d, verso = (o.x - px) * -dy + (o.y - py) * dx >= 0 ? 1 : -1;
    o.x += (dx / d) * s + (-dy / d) * verso * s * 0.6;
    o.y += (dy / d) * s + (dx / d) * verso * s * 0.6;
  }
}

function vai(b: Battaglia, o: Omino, x: number, y: number, dt: number, fretta = 1, corre = false): void {
  o.corre = corre;
  const p = tappa(b, o, x, y), d = Math.hypot(p.x - o.x, p.y - o.y);
  if (d < 3) { fermo(b, o); return; }
  const lento = repartoDiTipo(o.tipo) === 'fanti' && b.comandi[o.lato].formazione === 'quadrato' && !b.esito ? 0.85 : 1;
  const v = Math.min(d, tipo(o.tipo).velocita * fretta * lento * dt), px = o.x, py = o.y;
  o.x += ((p.x - o.x) / d) * v;
  o.y += ((p.y - o.y) / d) * v;
  muri(b, o, px, py);
  o.dir = Math.atan2(p.y - py, p.x - px);
  o.passi += Math.hypot(o.x - px, o.y - py);
  o.slancio += dt;
  if (o.azione !== 'cammina') { o.azione = 'cammina'; o.da = b.t; }
}
function fermo(b: Battaglia, o: Omino): void {
  o.corre = false;
  o.slancio = 0;
  if (o.azione !== 'fermo') { o.azione = 'fermo'; o.da = b.t; }
}

/** Gli omini si fanno spazio: in quadrato stanno più stretti. */
function separa(b: Battaglia, tutti: Omino[]): void {
  const vivi = tutti.filter((o) => o.sopra === undefined);
  const largo = (o: Omino) => {
    const t = tipo(o.tipo);
    if (t.classe !== 'fanti') return t.raggio * 1.05;
    return t.raggio * (testuggine(b, o.lato) ? 0.7 : b.comandi[o.lato].formazione === 'quadrato' ? 0.85 : 1.05);
  };
  const r = vivi.map(largo);
  for (let i = 0; i < vivi.length; i++) for (let j = i + 1; j < vivi.length; j++) {
    const a = vivi[i], c = vivi[j], min = a.lato === c.lato ? r[i] + r[j] : tipo(a.tipo).raggio + tipo(c.tipo).raggio;
    let dx = c.x - a.x, dy = c.y - a.y;
    if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
    let d = Math.hypot(dx, dy);
    if (d >= min) continue;
    if (d < 0.01) { dx = 0.1 * (i % 2 ? 1 : -1); dy = 0.1; d = 0.14; }
    // una macchina non si sposta a spintoni
    const s = ((min - d) / d) * 0.18, ma = eMacchina(a) ? 0 : 1, mc = eMacchina(c) ? 0 : 1, ax = a.x, ay = a.y, cx = c.x, cy = c.y;
    a.x -= dx * s * ma; a.y -= dy * s * ma; c.x += dx * s * mc; c.y += dy * s * mc;
    muri(b, a, ax, ay);
    muri(b, c, cx, cy);
  }
  for (const o of vivi) if (!b.esito) { const m = PIANO[b.scenario]; o.x = limita(o.x, 14, m.w - 14); o.y = limita(o.y, 58, m.h - 12); }
}

// ---- Combattimento ----------------------------------------------------------
const PORTA = -2;

/** L'opera che una mira indica. */
export const operaDi = (b: Battaglia, m: Mira): { x: number; y: number; hp: number } =>
  m.che === 'porta' ? { x: MURO_X, y: PORTA_Y, hp: b.porta.hp } : m.che === 'tratto' ? b.tratti[m.k] : b.torri[m.k];

/** Un colpo contro la porta, un tratto o una torre. A zero crolla, e con lei chi c'era sopra. */
export function colpisciOpera(b: Battaglia, m: Mira, danno: number, y = operaDi(b, m).y, chi?: TipoId): void {
  if (operaDi(b, m).hp <= 0) return;
  if (m.che === 'porta') {
    b.porta.hp -= danno;
    if (b.porta.hp <= 0) b.porta.giuA = b.t;
    b.eventi.push({ tipo: b.porta.hp <= 0 ? 'porta-giu' : 'porta', x: MURO_X, y, chi });
    return;
  }
  const o = m.che === 'tratto' ? b.tratti[m.k] : b.torri[m.k];
  o.hp -= danno;
  o.colpitaA = b.t;
  b.eventi.push({ tipo: o.hp <= 0 ? 'crollo' : 'muro', x: o.x, y: o.y, chi });
  if (o.hp > 0) return;
  o.giuA = b.t;
  if (m.che !== 'tratto') return;
  // Gli arcieri del tratto precipitano: chi si rialza combatte da terra.
  for (const a of b.omini) if (a.sopra === m.k && vivo(a)) {
    a.sopra = undefined;
    a.x = MURO_X - SPESSORE - 6;
    a.slot = { x: PIAZZA.x1, y: a.y };
    ferisci(b, a, 45);
  }
}

/** Le macchine: l'ariete va alla porta (il secondo a un tratto vicino), l'onagro batte mura e torri da lontano. */
function manovraMacchina(b: Battaglia, o: Omino, dt: number): void {
  const t = tipo(o.tipo);
  if (o.colpoA) {
    if (b.t < o.colpoA) return;
    o.colpoA = 0;
    const m = o.mira!, op = operaDi(b, m), danno = t.danno * (0.85 + caso(b) * 0.3);
    if (o.tipo === 'ariete') colpisciOpera(b, m, danno, op.y, o.tipo);
    else {
      b.tiri.push({ arma: 'masso', x0: o.x, y0: o.y, x1: op.x, y1: op.y + (caso(b) - 0.5) * 20, da: b.t, a: b.t + 0.6 + dist(o, op) / 420, lato: o.lato, bersaglio: -1, danno, alto: 30, opera: m });
      b.eventi.push({ tipo: 'tiro', x: o.x, y: o.y, arma: 'masso' });
    }
    return;
  }
  if (o.azione === 'colpisce' && b.t < o.prontoA) return;
  const c = b.comandi[o.lato], scelta = c.ordini.macchine;
  // L'opera indicata dal giocatore; caduta quella, la macchina torna a scegliere da sola.
  if (scelta.che === 'opera' && operaDi(b, scelta.mira).hp <= 0) c.ordini.macchine = { che: 'tieni' };
  else if (scelta.che === 'opera') o.mira = scelta.mira;
  if (!o.mira || operaDi(b, o.mira).hp <= 0) o.mira = scegliOpera(b, o);
  if (!o.mira) return fermo(b, o);
  const op = operaDi(b, o.mira), posto = o.tipo === 'ariete' ? { x: MURO_X + 62, y: op.y } : { x: MURO_X + ONAGRO_GITTATA - 40, y: o.slot.y };
  // L'ariete aspetta l'ordine d'assalto; l'onagro si mette subito in posizione.
  if (o.tipo === 'ariete' && c.ordini.fanti.che === 'tieni') return fermo(b, o);
  if (dist(o, posto) > 8) return vai(b, o, posto.x, posto.y, dt);
  colpisce(b, o, -1, op.x, op.y, false);
}
function scegliOpera(b: Battaglia, o: Omino): Mira | undefined {
  const altra = b.omini.filter((k) => k !== o && vivo(k) && k.tipo === o.tipo && k.mira).map((k) => k.mira!);
  const libera = (m: Mira) => operaDi(b, m).hp > 0 && !altra.some((a) => a.che === m.che && a.k === m.k);
  const porta: Mira = { che: 'porta', k: 0 }, tratti = b.tratti.map((_, k): Mira => ({ che: 'tratto', k })).filter(libera), torri = [0, 1, 2, 3].map((k): Mira => ({ che: 'torre', k })).filter(libera);
  const vicino = (l: Mira[]) => l.sort((p, q) => Math.abs(operaDi(b, p).y - o.y) - Math.abs(operaDi(b, q).y - o.y))[0];
  if (o.tipo === 'ariete') return libera(porta) ? porta : vicino(tratti) ?? vicino(torri);
  // Le catapulte romane cercano prima la porta; gli onagri dei barbari una torre, poi un tratto, e così via.
  if (o.lato === 'romani') return libera(porta) ? porta : breccia(b) ? vicino(torri) ?? vicino(tratti) : vicino(tratti);
  const giu = b.torri.filter((t) => t.hp <= 0).length, aperti = b.tratti.filter((t) => t.hp <= 0).length;
  return giu <= aperti ? vicino(torri) ?? vicino(tratti) : vicino(tratti) ?? vicino(torri);
}

/** L'arciere di ogni torre ancora in piedi tira su chi è a portata. */
function tirano(b: Battaglia, nemici: Omino[]): void {
  const danno = TORRE_TIRO.danno[b.scenario === 'conquista' ? 'conquista' : 'fortino'], lato = b.difende!;
  for (const t of b.torri) {
    if (t.hp <= 0 || b.t < t.prontoA) continue;
    const v = piuVicino(t, nemici, (n, d) => d < TORRE_TIRO.gittata && !eMacchina(n), (n) => (n.id * 37 + Math.round(t.y)) % 70);
    if (!v) { t.prontoA = b.t + 0.4; continue; }
    t.dir = Math.atan2(v.y - t.y, v.x - t.x);
    t.tiraDa = b.t;
    t.prontoA = b.t + TORRE_TIRO.durata;
    b.tiri.push({ arma: 'freccia', x0: t.x, y0: t.y, x1: v.x + (caso(b) - 0.5) * 16, y1: v.y + (caso(b) - 0.5) * 12, da: b.t + 0.8, a: b.t + 1.05 + dist(t, v) / 520, lato, bersaglio: v.id, danno: caso(b) < 0.78 ? danno * (0.7 + caso(b) * 0.6) : 0, alto: 140 });
    b.eventi.push({ tipo: 'tiro', x: t.x, y: t.y, arma: 'freccia' });
  }
}

/** Quanti sono caduti finora, in tutte le battaglie: dice solo se è cambiato qualcosa. */
let morti = 0;
function ferisci(b: Battaglia, v: Omino, danno: number): void {
  if (!vivo(v)) return;
  // Più forza ai Romani: colpiscono di più e reggono di più, come se fossero di più.
  v.hp -= v.lato === 'nemici' ? danno * b.forza : danno / b.forza;
  const c = b.comandi[v.lato];
  if (!eMacchina(v)) c.colpitoA = b.t;
  if (v.hp > 0) return;
  v.azione = 'morto';
  morti++;
  v.da = b.t;
  if (!eMacchina(v)) {
    c.vivi--;
    // Gli arcieri caduti pesano meno sugli animi: chi combatte davanti non li vede.
    c.persa += pesoDi(v) * (repartoDiTipo(v.tipo) !== 'tiratori' ? 1 : v.sopra !== undefined ? COMBAT.morale.arcieriMura : COMBAT.morale.arcieriCampo);
  }
  b.eventi.push({ tipo: 'morte', x: v.x, y: v.y, chi: v.tipo, id: v.id });
}
/** Il danno dopo la difesa: grezzo × 100 / (100 + difesa). La corazza di dati.ts è la stessa cosa detta in quota. */
function riduci(b: Battaglia, v: Omino, grezzo: number): number {
  const k = tipo(v.tipo).corazza, c = b.comandi[v.lato], difesa = ((100 * k) / (1 - k)) * (c.morale < 40 ? 0.85 : 1);
  const tiene = v.lato === b.difende && (v.sopra !== undefined || dentro(b, v) || forze(b, v.lato) >= COMBAT.superiori);
  return (grezzo * 100) / (100 + difesa) / (tiene ? COMBAT.tenacia[b.scenario] : 1);
}

/** Da che parte arriva una carica: di fronte a chi la riceve, o sul fianco. */
const diLato = (o: Omino, v: Omino) => Math.cos(Math.atan2(o.y - v.y, o.x - v.x) - v.dir) < 0.5;

/** I fanti stanno ancora andando all'assalto: pochi di loro sono già in mischia. */
function allAssalto(b: Battaglia, lato: Lato): boolean {
  const l = vivi(b, lato, 'fanti');
  return b.comandi[lato].ordini.fanti.che !== 'tieni' && l.filter((o) => impegnato(b, o)).length < l.length * 0.35;
}
/** I barbari che avanzavano sono presi dalla carica: chi è lì attorno si ferma, e non colpisce finché non si riprende. */
function scompiglia(b: Battaglia, v: Omino, suo: Comando, prima: boolean): void {
  const S = COMBAT.scompiglio;
  for (const k of vivi(b, v.lato, 'fanti')) if (dist(k, v) < S.raggio) { k.scossoFino = b.t + S.secondi * (0.7 + caso(b) * 0.6); k.corre = false; k.colpoA = 0; }
  if (!prima) return;
  suo.coesione = Math.max(0, suo.coesione - S.coesione);
  suo.morale = Math.max(0, suo.morale - S.morale);
}

/** Quanto vale una carica su questo bersaglio; il primo colpo dà anche lo choc a tutto l'esercito. */
function carica(b: Battaglia, o: Omino, v: Omino): number {
  const C = COMBAT.carica, mio = b.comandi[o.lato], suo = b.comandi[v.lato], cv = repartoDiTipo(v.tipo), lato = diLato(o, v), da = lato ? 'laterale' : 'frontale';
  const quale = cv === 'fanti' ? suo.formazione : cv === 'cavalieri' ? 'cavalieri' : suo.arcieri === 'lati' ? 'lati' : 'dietro';
  const saldo = quale === 'quadrato' && !lato && suo.coesione >= C.quadrato.soglia;
  if (o.caricaFino === undefined || b.t >= o.caricaFino) {
    if (o.slancio < C.rincorsa) return 1;
    o.caricaFino = b.t + C.slancio;
    // Lo choc si misura su quanti caricano rispetto a chi li riceve.
    const quanti = vivi(b, o.lato, 'cavalieri').length, peso = Math.min(1, (quanti * 3) / Math.max(1, suo.vivi));
    const prima = b.t - mio.urtoA > 8;
    if (b.scenario === 'campo' && cv === 'fanti' && siLancia(v.tipo, v.fazione) && allAssalto(b, v.lato)) scompiglia(b, v, suo, prima);
    if (prima) {
      mio.urtoA = b.t;
      if (cv === 'cavalieri' && v.slancio > 0.5) { suo.coesione = Math.max(0, suo.coesione - C.intercettata * peso); v.slancio = 0; }
      else if (saldo) mio.coesione = Math.max(0, mio.coesione - C.quadrato.coesione * Math.min(1, (quanti * 2) / Math.max(1, mio.vivi)));
      else { suo.coesione = Math.max(0, suo.coesione - C.urto[da] * peso); suo.morale = Math.max(0, suo.morale - C.urto.morale * peso); }
      b.eventi.push({ tipo: 'carica', x: v.x, y: v.y, chi: o.tipo, arma: da });
    }
    if (saldo) ferisci(b, o, C.quadrato.contraccolpo);
  }
  return C[da][quale] * (suo.coesione < COMBAT.coesione.rottura ? C.sfondamento : 1);
}

/** Lo scudo ferma il colpo? Solo in campo aperto. */
function parato(b: Battaglia, v: Omino): boolean {
  const r = repartoDiTipo(v.tipo), P = COMBAT.parata;
  if (conMura(b) || (r !== 'fanti' && r !== 'cavalieri') || tipo(v.tipo).area) return false;
  const c = b.comandi[v.lato], p = (P[r] + (r === 'fanti' && c.formazione === 'quadrato' && rapporto(b, v.lato) < 1 ? P.quadrato : 0)) * (1 - P.coesione * (1 - c.coesione / 100));
  return caso(b) < Math.min(P.max, p);
}

function colpo(b: Battaglia, o: Omino): void {
  const t = tipo(o.tipo), c = b.comandi[o.lato];
  o.colpoA = 0;
  if (o.bersaglio === PORTA) {
    if (b.porta.hp <= 0) return;
    colpisciOpera(b, { che: 'porta', k: 0 }, t.danno * (0.8 + caso(b) * 0.4) * (t.controPorta ?? 1) * A_MANO * (o.squadra ? SQUADRA.colpi : 1), o.y, o.tipo);
    return;
  }
  const v = b.omini[o.bersaglio];
  if (!v || !vivo(v)) return;
  const tv = tipo(v.tipo);
  if (o.tiro && t.tiro) {
    o.munizioni--;
    const suo = b.comandi[v.lato], A = COMBAT.arcieri[c.arcieri], nelle = o.sopra === undefined && conMura(b) ? 0.78 : A.precisione;
    const mira = Math.min(1, nelle * fattoreCoesione(c.coesione) * tattico(b, o.lato)) * (c.coesione < COMBAT.coesione.rottura ? COMBAT.coesione.arcieri : 1);
    const riparo = v.sopra !== undefined || (dentro(b, v) && !dentro(b, o)) ? 0.5 : 1;
    const esposto = tv.classe === 'tiratori' && v.sopra === undefined && !conMura(b) ? 1 / COMBAT.arcieri[suo.arcieri].protezione : 1;
    const resa = riparo * esposto * (tv.classe === 'macchine' ? 0.2 : tv.classe === 'fanti' ? A.fanti : 1) * (impegnato(b, v) ? COMBAT.nellaMischia : 1) / RESPIRO.tiri[b.scenario];
    const danno = caso(b) < mira ? t.tiro.danno * (0.7 + caso(b) * 0.6) * resa : 0, cade = { x1: v.x + (caso(b) - 0.5) * 16, y1: v.y + (caso(b) - 0.5) * 12 };
    b.eventi.push({ tipo: 'tiro', x: o.x, y: o.y, arma: t.tiro.arma });
    const sopra = oltreMura(b, o, v);
    if (o.salva) {
      o.salva = undefined;
      b.tiri.push({ arma: t.tiro.arma, x0: o.x, y0: o.y, ...cade, da: b.t, a: (b.salva?.arriva ?? b.t + SALVA.volo) + caso(b) * 0.25, lato: o.lato, bersaglio: v.id, danno: danno * SALVA.danno, salva: true, alto: o.sopra !== undefined ? 90 : undefined });
    } else b.tiri.push({ arma: t.tiro.arma, x0: o.x, y0: o.y, ...cade, da: b.t, a: b.t + (sopra ? 0.6 : 0.25) + dist(o, v) / 520, lato: o.lato, bersaglio: v.id, danno, alto: o.sopra !== undefined ? 90 : undefined, parabola: sopra || undefined });
    return;
  }
  const base = t.danno * vigore(b, o.lato, t.classe) / RESPIRO.mischia[b.scenario], N = COMBAT.numero, mio = rapporto(b, o.lato);
  const colpiti = t.area ? b.omini.filter((k) => vivo(k) && k.lato !== o.lato && dist(k, v) < 45).slice(0, t.area) : [v];
  for (const k of colpiti) {
    const tk = tipo(k.tipo), suo = b.comandi[k.lato];
    let danno = base * (0.7 + caso(b) * 0.6);
    if (tk.montato) danno *= t.controMontati ?? 1;
    if (t.classe === 'fanti') {
      if (testuggine(b, o.lato)) danno *= 0.35; // fermi e ciechi: in mischia è un guaio
      else if (c.formazione === 'linea' && mio > 1) danno *= 1 + N.avvolge * Math.min(1, mio - 1);
    }
    if (tk.classe === 'fanti') {
      if (testuggine(b, k.lato)) danno *= 1.35;
      else if (suo.formazione === 'linea' && mio > 1) danno *= 1 + N.avvolta * Math.min(1, mio - 1);
      else if (suo.formazione === 'quadrato' && mio > 1 && conMura(b)) danno *= 1 - COMBAT.parata.quadrato;
    }
    if (t.classe === 'cavalieri') danno *= carica(b, o, k);
    k.mischiaA = b.t;
    if (!parato(b, k)) ferisci(b, k, riduci(b, k, danno));
  }
  o.mischiaA = b.t;
  o.slancio = 0;
  b.eventi.push({ tipo: 'mischia', x: v.x, y: v.y, chi: o.tipo });
}

function colpisce(b: Battaglia, o: Omino, bersaglio: number, x: number, y: number, tiro: boolean): void {
  o.dir = Math.atan2(y - o.y, x - o.x);
  if (b.t < o.prontoA) { const s = o.slancio; if (o.azione !== 'colpisce') fermo(b, o); o.slancio = s; return; }
  const t = tipo(o.tipo), durata = (tiro ? t.tiro!.durata : t.durata) * (0.92 + caso(b) * 0.16);
  o.bersaglio = bersaglio;
  o.tiro = tiro;
  o.azione = 'colpisce';
  o.da = b.t;
  o.colpoA = b.t + durata * 0.5;
  o.prontoA = b.t + durata;
}

function piuVicino(o: Punto, l: Omino[], ok: (v: Omino, d: number) => boolean, peso: (v: Omino) => number = () => 0, entro = Infinity): Omino | undefined {
  let m: Omino | undefined, best = Infinity;
  for (const v of l) {
    if (Math.abs(v.x - o.x) > entro || Math.abs(v.y - o.y) > entro) continue;
    const d = dist(o, v);
    const p = d + peso(v);
    if (p < best && ok(v, d)) { best = p; m = v; }
  }
  return m;
}

/** Quanto è temibile un nemico, per i lancieri che scelgono da soli: vita e danno del suo tipo. */
const temibile = (o: Omino) => tipo(o.tipo).hp * tipo(o.tipo).danno;
/** I lancieri del giocatore, se tengono il posto in città, vanno da soli contro il più forte di chi è entrato; fra pari, il più vicino. */
function intruso(b: Battaglia, o: Omino, nemici: Omino[]): Omino | undefined {
  if (b.difende !== 'romani' || repartoDi(b, o) !== 'lancieri' || b.comandi.romani.ordini.lancieri.che !== 'tieni' || !dentro(b, o) || !dentro(b, o.slot)) return undefined;
  const entrati = nemici.filter((n) => dentro(b, n) && !eMacchina(n)), forte = Math.max(...entrati.map(temibile));
  return piuVicino(o, entrati.filter((n) => temibile(n) === forte), () => true);
}

/** `inCitta`: ci sono difensori a terra dentro le mura; chi entra va da loro, prima che dagli arcieri lassù. */
function muovi(b: Battaglia, o: Omino, nemici: Omino[], dt: number, inCitta: boolean): void {
  const t = tipo(o.tipo), c = b.comandi[o.lato], r = t.classe, difende = o.lato === b.difende, mura = conMura(b), ord = c.ordini[repartoDi(b, o)];
  if (r === 'macchine') return manovraMacchina(b, o, dt);
  if (o.colpoA) { // sta colpendo: aspetta la fine del gesto
    if (b.t >= o.colpoA) colpo(b, o);
    return;
  }
  if (o.azione === 'colpisce' && b.t < o.prontoA) return;

  if (o.scossoFino !== undefined && b.t < o.scossoFino) return fermo(b, o);

  // Chi è a contatto combatte. Chi ha avuto un punto dove andare prima si sgancia, se può.
  const preda = intruso(b, o, nemici);
  const siSgancia = !preda && ord.che === 'tieni' && r !== 'tiratori' && dist(o, o.slot) > 190 && b.t - o.mischiaA > 0.7;
  const contatto = siSgancia ? undefined : piuVicino(o, nemici, (v, d) => d < t.raggio + tipo(v.tipo).raggio + 9 && raggiungibile(b, o, v) && (v.sopra === undefined || (dentro(b, o) && !inCitta)), undefined, 90);
  if (contatto) return colpisce(b, o, contatto.id, contatto.x, contatto.y, false);

  // A testuggine ci si ferma: ognuno al suo posto, stretti sotto gli scudi.
  if (r === 'fanti' && o.posto && testuggine(b, o.lato)) {
    if (dist(o, o.posto) > 4 && b.t < c.testuggineDa + 0.6) return vai(b, o, o.posto.x, o.posto.y, dt, 1.9);
    fermo(b, o);
    o.dir = guarda(b, o.lato);
    return;
  }
  // La salva: chi ha un fante a tiro tende, e aspetta gli altri per scoccare.
  const allaSalva = o.lato === 'nemici' && t.tiro && o.munizioni > 0 && !(inCitta && !difende && coperto(b, o));
  if (allaSalva && t.tiro && b.salva && b.t < b.salva.scocca - 0.5 && b.t >= o.prontoA) {
    const v = piuVicino(o, nemici, (n, d) => d < gittataSalva(b, o) && repartoDiTipo(n.tipo) === 'fanti', (n) => (n.id * 37 + o.id * 53) % 90);
    if (v) {
      colpisce(b, o, v.id, v.x, v.y, true);
      o.salva = true;
      o.colpoA = b.salva.scocca + ((o.id * 7) % 5) * 0.03;
      o.prontoA = b.t + 2 * (o.colpoA - b.t);
      return;
    }
  }
  if (allaSalva && t.tiro && b.siAccostano && !difende) {
    const v = piuVicino(o, nemici, (n) => repartoDiTipo(n.tipo) === 'fanti');
    // Sotto le mura si fermano: di lì arrivano alla piazza.
    if (v && dist(o, v) > t.tiro.gittata - 12 && !(mura && !dentro(b, o) && o.x < MURO_X + 70)) return vai(b, o, mura && !dentro(b, o) ? MURO_X + 60 : v.x, mura ? limita(o.y, v.y - 130, v.y + 130) : o.y, dt);
  }

  // Sale sul camminamento dal piede del muro.
  if (o.sale !== undefined) {
    if (b.tratti[o.sale].hp <= 0) o.sale = undefined;
    else if (dist(o, o.slot) < 14) { o.sopra = o.sale; o.sale = undefined; o.x = MURO_X; o.y = o.slot.y; o.slot = { x: o.x, y: o.y }; return fermo(b, o); }
    else return vai(b, o, o.slot.x, o.slot.y, dt, 1.2);
  }
  // I tiratori entrati in città vengono allo scoperto prima di tirare. Chi ha un posto lontano ci va, poi tira.
  // In campo i barbari coprono i loro fanti: appena hanno qualcuno a tiro si fermano, e restano dietro.
  const copre = b.scenario === 'campo' && o.lato === 'nemici' && !!t.tiro && nemici.some((n) => dist(o, n) < t.tiro!.gittata);
  const inMarcia = !copre && r === 'tiratori' && o.sopra === undefined && ord.che === 'tieni' && dist(o, o.slot) > (o.azione === 'cammina' ? 6 : 46);
  if (t.tiro && o.munizioni > 0 && !inMarcia && !(!difende && inCitta && coperto(b, o))) {
    if (o.sceglieA <= b.t || !b.omini[o.bersaglio] || !vivo(b.omini[o.bersaglio])) {
      o.sceglieA = b.t + 2;
      // Prima chi è stato indicato; poi gli arcieri nemici e chi è più vicino; per ultimo chi è nella mischia.
      // Sotto un forte metà tira alle mura e metà in alto, su chi è dentro; poi si danno il cambio.
      const inAlto = b.scenario === 'conquista' && c.miraArcieri < 0 && (o.id + Math.floor(b.t / COMBAT.parabola.ogni)) % 2 === 0;
      o.bersaglio = piuVicino(o, nemici, (v) => arriva(b, o, v), (v) => (inAlto && oltreMura(b, o, v) && !impegnato(b, v) ? -1000 : 0) + (v.id === c.miraArcieri ? -2000 : c.miraArcieri >= 0 && dist(v, b.omini[c.miraArcieri]) < 60 ? -900 : 0) + (eMacchina(v) ? (difende ? 250 : 900) : repartoDiTipo(v.tipo) === 'tiratori' ? -60 : 0) + (impegnato(b, v) ? 300 : 0) + ((v.id * 37 + o.id * 53) % 90))?.id ?? -1;
    }
    const v = b.omini[o.bersaglio];
    // Mandati avanti, si accostano finché hanno a tiro sia il camminamento sia chi sta dentro.
    const siAccosta = b.scenario === 'conquista' && o.lato === 'romani' && ord.che !== 'tieni' && o.x > MURO_X + t.tiro.gittata - COMBAT.parabola.accosta;
    if (!siAccosta && v && vivo(v) && arriva(b, o, v)) return colpisce(b, o, v.id, v.x, v.y, true);
    if (o.sopra === undefined && ord.che !== 'tieni') {
      const meta = ord.che === 'attacca' ? b.omini[ord.id] : piuVicino(o, nemici, () => true);
      if (meta) {
        // Ognuno avanza sulla propria fila, senza accalcarsi sul bersaglio.
        if (!mura) return vai(b, o, meta.x, Math.abs(o.x - meta.x) > 120 ? o.y : meta.y, dt);
        const x = Math.max(meta.x + 40, MURO_X + 130);
        if (!difende) return vai(b, o, o.x > x + 4 ? x : meta.x, o.x > x + 4 ? o.y : meta.y, dt);
      }
    }
  }
  if (o.sopra !== undefined) return fermo(b, o); // dal camminamento si scende solo a comando

  const all = r === 'tiratori' && o.munizioni <= 0 && !difende ? 'assalto' : ord.che, carico = r === 'cavalieri' && ord.che !== 'tieni';
  let v: Omino | undefined;
  /** Dove può andare: coi legati le statiche restano dentro, e da fuori non si passa senza un varco. */
  const puo = (n: Omino) => raggiungibile(b, o, n) && (!difende || !mura || dentro(b, n) || puoUscire(b, o));
  const sulMuro = (n: Omino) => (inCitta && n.sopra !== undefined ? 2000 : 0);
  if (preda) v = preda;
  else if (all === 'assalto') v = piuVicino(o, nemici, (n, d) => puo(n) && d < 1e4, sulMuro);
  else if (all === 'attacca' && ord.che === 'attacca') {
    const f = b.omini[ord.id];
    v = piuVicino(o, nemici, (n) => puo(n) && dist(n, f) < 260, (n) => dist(n, f) * (r === 'cavalieri' ? 1.6 : 0.8) + sulMuro(n));
  } else if (all === 'tieni') {
    // Chi difende le mura affronta chi è entrato, ma aspetta che esca da dietro il fronte.
    const attorno = difende && dentro(b, o) ? 1e4 : GUARDIA[r];
    v = piuVicino(o, nemici, (n, d) => d < attorno && puo(n) && !(difende && mura && dentro(b, o) && (!dentro(b, n) || n.x > IN_VISTA - 25)) && (attorno > 999 || dist(o.slot, n) < attorno + 70));
  }
  const A = COMBAT.assalto, barbaro = o.lato === 'nemici' && siLancia(o.tipo, o.fazione), fresco = barbaro && b.t - o.mischiaA > A.riposo;
  // Chi sta sul muro si raggiunge dal piede del muro, da dentro.
  if (v) {
    const lancio = fresco && dist(o, v) < (mura ? A.parteMura : A.parte) + (o.corre ? A.continua : 0);
    return vai(b, o, v.sopra === undefined ? v.x : MURO_X - SPESSORE - 3, v.y, dt, carico ? 1.15 : lancio ? A.fretta : barbaro ? A.passo : 1, lancio);
  }

  if (mura && !difende && all !== 'tieni' && !breccia(b)) {
    // Finché una macchina lavora, i fanti aspettano al loro posto, fuori tiro; senza macchine, o in squadra, si prova la porta a mano.
    if (all !== 'opera' && !o.squadra && b.omini.some((k) => eMacchina(k) && vivo(k) && k.lato === o.lato)) {
      if (dist(o, o.slot) > (o.azione === 'cammina' ? 5 : 16)) return vai(b, o, o.slot.x, o.slot.y, dt);
      fermo(b, o);
      o.dir = Math.PI;
      return;
    }
    if (o.x < MURO_X + SPESSORE + t.raggio + 16 && Math.abs(o.y - PORTA_Y) < VARCO / 2 + 6) { o.mischiaA = b.t; return colpisce(b, o, PORTA, MURO_X, o.y, false); }
    return vai(b, o, MURO_X + SPESSORE + 8, limita(o.y, PORTA_Y - VARCO / 2 + 6, PORTA_Y + VARCO / 2 - 6), dt, fresco ? A.fretta : 1, fresco);
  }
  if (dist(o, o.slot) > (o.azione === 'cammina' ? 5 : 16)) return vai(b, o, o.slot.x, o.slot.y, dt);
  fermo(b, o);
  o.dir = guarda(b, o.lato);
}

/** Fin dove arriva la salva: in campo aperto si tira in alto, sopra i propri fanti. */
const gittataSalva = (b: Battaglia, o: Omino) => tipo(o.tipo).tiro!.gittata + (b.scenario === 'campo' ? COMBAT.copertura.salva : 0);

/** I nemici preparano una salva, se abbastanza tiratori hanno i fanti a tiro e la mischia non li copre. */
function preparaSalva(b: Battaglia, romani: Omino[], nemici: Omino[]): void {
  if (b.salva && b.t > b.salva.arriva + 0.6) b.salva = undefined;
  if (b.salva || b.t < b.salvaA) return;
  b.salvaA = b.t + 0.5;
  b.siAccostano = false;
  const fanti = romani.filter((o) => repartoDiTipo(o.tipo) === 'fanti');
  if (!fanti.length || fanti.filter((o) => impegnato(b, o)).length > fanti.length * 0.4) return;
  const tiratori = nemici.filter((o) => tipo(o.tipo).tiro && o.munizioni > 0 && !impegnato(b, o));
  if (tiratori.length < SALVA.minimo) return;
  // Aspettano di essere quasi tutti a tiro: una salva di pochi non fa paura a nessuno. Chi è nel fortino non esce: tira chi può.
  const pronti = tiratori.filter((o) => fanti.some((f) => dist(o, f) < gittataSalva(b, o))).length;
  if (pronti < Math.max(SALVA.minimo, tiratori.length * (b.difende === 'nemici' ? 0.3 : 0.6))) { b.siAccostano = (b.scenario === 'campo' && !nemici.some((o) => repartoDiTipo(o.tipo) === 'fanti')) || (b.scenario === 'fortino' && b.comandi.nemici.ordini.fanti.che !== 'tieni'); return; }
  const scocca = b.t + SALVA.preavviso;
  b.salva = { da: b.t, scocca, arriva: scocca + SALVA.volo };
  b.salvaA = b.t + SALVA.ogni[0] + caso(b) * (SALVA.ogni[1] - SALVA.ogni[0]);
}

/** Quanto di un tiro arriva a un fante; la prima freccia di una salva dice com'è andata. */
function passaScudi(b: Battaglia, v: Omino, p: Proiettile): number {
  const c = b.comandi[v.lato], fase = testuggine(b, v.lato), s = p.salva ? b.salva : undefined;
  if (s && !s.esito) {
    s.esito = fase === 'chiude' ? 'tardi' : fase !== 'chiusa' ? 'scoperti' : b.t - c.testuggineDa <= TESTUGGINE.perfetta ? 'perfetta' : 'coperti';
    if (s.esito === 'perfetta') c.testugginePronta = Math.min(c.testugginePronta, b.t + TESTUGGINE.attesaPerfetta);
    b.eventi.push({ tipo: 'salva', x: v.x, y: v.y, arma: s.esito });
  }
  if (fase) b.eventi.push({ tipo: 'scudo', x: v.x, y: v.y });
  if (fase === 'chiude') return TESTUGGINE.inChiusura;
  if (fase === 'chiusa') return s?.esito === 'perfetta' ? 0 : TESTUGGINE.passa;
  return COMBAT.frecce[c.formazione];
}

// ---- Animi: coesione, morale, rotta -------------------------------------------

/** Ogni mezzo secondo: le perdite, la pressione del numero, i reparti distrutti, la mischia che dura, il fiato ripreso. */
function animi(b: Battaglia, dt: number): void {
  for (const lato of ['romani', 'nemici'] as const) {
    const c = b.comandi[lato], suo = b.comandi[altro(lato)], M = COMBAT.morale, K = COMBAT.coesione, quota = c.persa / c.forza, f = forze(b, lato);
    c.persa = 0;
    const alRiparo = lato === b.difende && !breccia(b);
    let dm = -quota * 100 * (alRiparo ? M.mura : M.campo), dc = -quota * 100 * K.perdite;
    // Una buona formazione toglie peso alla pressione di chi è di più; così il quadrato.
    const preme = COMBAT.pressione.find(([sotto]) => f < sotto)![1] * (f < 1 ? (c.formazione === 'quadrato' ? 0.6 : 1) * (tattico(b, lato) > 1 ? 0.75 : 1) : 1) * (alRiparo ? 0 : 1);
    dm += preme * dt;
    dc += preme * 0.5 * dt;
    for (const r of ['fanti', 'tiratori', 'cavalieri'] as const) {
      if (c.distrutti.includes(r) || !b.omini.some((o) => o.lato === lato && repartoDiTipo(o.tipo) === r) || vivi(b, lato, r).length) continue;
      c.distrutti.push(r);
      dm -= M.repartoPerso;
      suo.morale = Math.min(100, suo.morale + M.repartoPreso);
    }
    const mischia = vivi(b, lato).some((o) => impegnato(b, o));
    if (mischia) dc -= K.mischia * dt;
    if (!mischia && b.t - c.colpitoA > 1) {
      // Chi si è sganciato e tiene il suo posto riprende fiato in fretta.
      const fiato = piediFermi(b, lato);
      dc += (fiato ? K.ritirata : K.recupero) * dt;
      if (fiato && c.morale < M.ritirataMax) dm += M.ritirata * dt;
    }
    const prima = c.coesione;
    c.coesione = limita(c.coesione + dc, 0, 100);
    if (prima > 0 && c.coesione === 0) dm -= K.moraleRotta;
    c.morale = limita(c.morale + dm, 0, 100);
  }
}
/** Probabilità di andare in rotta a un controllo, secondo il morale. */
export function probabilitaRotta(morale: number): number {
  const { rotta, certa } = COMBAT.morale;
  if (morale < certa) return 1;
  if (morale > rotta[0][0]) return 0;
  for (let i = 1; i < rotta.length; i++) if (morale >= rotta[i][0]) { const [m0, p0] = rotta[i - 1], [m1, p1] = rotta[i]; return p1 + ((p0 - p1) * (morale - m1)) / (m0 - m1); }
  return rotta[rotta.length - 1][1];
}

// ---- Il computer --------------------------------------------------------------

/** I barbari sotto le mura: ogni tanto alcuni fanti, i più vicini alla porta, provano a sfondarla. */
function squadraAllaPorta(b: Battaglia, fanti: Omino[]): void {
  if (b.squadra) {
    if (!breccia(b) && b.t < b.squadra.fino && fanti.filter((o) => o.squadra).length > b.squadra.uomini / 2) return;
    b.squadra = undefined;
    for (const o of fanti) o.squadra = undefined;
    b.squadraA = b.t + SQUADRA.ogni[0] + caso(b) * (SQUADRA.ogni[1] - SQUADRA.ogni[0]);
  }
  if (b.t < b.squadraA || breccia(b)) return;
  b.squadraA = b.t + SQUADRA.ogni[0];
  const n = Math.round(fanti.length * (SQUADRA.quota[0] + caso(b) * (SQUADRA.quota[1] - SQUADRA.quota[0])));
  if (n < SQUADRA.minimo || caso(b) > SQUADRA.parte) return;
  const porta = { x: MURO_X, y: PORTA_Y };
  for (const o of [...fanti].sort((p, q) => dist(p, porta) - dist(q, porta)).slice(0, n)) o.squadra = true;
  b.squadra = { uomini: n, fino: b.t + SQUADRA.dura };
}

/** La guarnigione dei barbari lascia il fortino se la breccia è aperta da un po', nessuno entra e lei è tanto più forte; se il vantaggio svanisce, rientra. */
const USCITA = { attesa: 25, forza: 1.5, rientro: 1 } as const;

/** Guida un esercito: i nemici, e i Romani quando comandano i legati. Usa gli stessi ordini del giocatore. */
function mente(b: Battaglia, lato: Lato): void {
  const c = b.comandi[lato], suo = b.comandi[altro(lato)], io = vivi(b, lato), loro = vivi(b, altro(lato));
  const di = (l: Omino[], r: Reparto) => l.filter((o) => repartoDiTipo(o.tipo) === r);
  const fanti = di(io, 'fanti'), tiratori = di(io, 'tiratori'), cavalieri = di(io, 'cavalieri'), fuori = lato !== b.difende, mura = conMura(b);
  if (b.t >= c.adattaA) {
    c.adattaA = b.t + COMBAT.numero.adattaOgni;
    const r = rapporto(b, lato), N = COMBAT.numero;
    if (r < N.adattaSotto) schieraFanti(b, lato, 'quadrato'); else if (r > N.adattaSopra) schieraFanti(b, lato, 'linea');
    if (!mura && c.arcieri === 'lati' && suo.ordini.cavalieri.che !== 'tieni' && di(loro, 'cavalieri').length >= 4) schieraArcieri(b, lato, 'dietro');
  }
  if (lato === 'romani' && b.salva && !b.salva.esito && !testuggine(b, lato) && fanti.filter((o) => impegnato(b, o)).length < fanti.length * 0.4 && caso(b) < 0.45) faiTestuggine(b, lato);
  const presi = fanti.filter((o) => impegnato(b, o)).length;
  /** La cavalleria sul bersaglio che conta: chi carica, gli arcieri scoperti, i fanti impegnati. */
  const lancia = () => {
    if (!cavalieri.length || (b.t - c.caricaA < RICARICA && c.ordini.cavalieri.che !== 'tieni')) return;
    const m = centroDi(cavalieri), puo = (n: Omino) => cavalieri.some((k) => raggiungibile(b, k, n));
    const cav = suo.ordini.cavalieri.che !== 'tieni' ? di(loro, 'cavalieri') : [], arc = !mura && suo.arcieri === 'lati' ? di(loro, 'tiratori') : [];
    for (const l of [cav, arc, di(loro, 'fanti'), loro]) { const v = piuVicino(m, l, puo); if (v) { attacca(b, lato, 'cavalieri', v.id); return; } }
  };
  if (!mura) {
    const vicini = fanti.some((o) => loro.some((n) => repartoDiTipo(n.tipo) !== 'tiratori' && Math.abs(n.x - o.x) < 280));
    if (c.ordini.tiratori.che === 'tieni' && b.t > 1 && !c.arcieriSeguono) c.ordini.tiratori = { che: 'assalto' };
    const C = COMBAT.copertura, salva = (b.salva && !b.salva.esito) || testuggine(b, lato);
    // I barbari vanno avanti coi fanti; i Romani reggono la salva sotto gli scudi, poi attaccano.
    if (c.ordini.fanti.che === 'tieni' && (lato === 'nemici' ? b.t > C.muove : !salva && (b.t > C.aspetta || vicini || c.sottoTiro > 3 || !tiratori.length))) c.ordini.fanti = { che: 'assalto' };
    // Spezzato l'assalto, la cavalleria non resta a farsi circondare: torna dietro i fanti, e ricarica quando si è in mischia.
    if (lato === 'romani' && presi < 4 && fanti.length && caricata(b)) manda(b, lato, 'cavalieri', centroDi(fanti).x - 120, centroDi(cavalieri).y < 360 ? 130 : 590);
    else if (presi >= 4 || !fanti.length || b.t > 32 || (lato === 'romani' && !c.caricaA && avanzano(b))) lancia();
    if (!fanti.length) c.ordini.tiratori = { che: 'assalto' };
    return;
  }
  if (fuori) {
    if (c.ordini.tiratori.che === 'tieni') c.ordini.tiratori = { che: 'assalto' };
    const macchine = b.omini.some((k) => k.lato === lato && eMacchina(k) && vivo(k));
    if (b.scenario === 'fortino') {
      if (c.ordini.fanti.che === 'tieni' && (b.t > 16 || suo.fuori || !tiratori.length)) c.ordini.fanti = { che: 'assalto' };
      if (macchine && c.ordini.fanti.che === 'assalto') squadraAllaPorta(b, fanti);
    } else if (c.ordini.fanti.che === 'tieni' && (breccia(b) || !macchine)) c.ordini.fanti = { che: 'assalto' };
    // La cavalleria aspetta che i fanti siano entrati, ma non per sempre.
    if (breccia(b) ? presi >= 4 || !fanti.length || b.t - Math.max(b.porta.giuA ?? 0, ...b.tratti.map((t) => t.giuA ?? 0)) > 9 : !fanti.length || suo.fuori) lancia();
    return;
  }
  const assalitori = loro.filter((n) => !dentro(b, n) && n.x < MURO_X + 420);
  if (lato === 'romani') {
    // La sortita solo in superiorità; se va male, si rientra.
    const mobili = fanti.filter((o) => puoUscire(b, o)), nemiciFanti = di(loro, 'fanti').length;
    if (!c.fuori && mobili.length >= 3 && assalitori.length && mobili.length + cavalieri.length > nemiciFanti * 1.1) attacca(b, lato, 'fanti', piuVicino({ x: MURO_X, y: PORTA_Y }, assalitori, () => true)!.id);
    else if (c.fuori && mobili.length && assalitori.filter((n) => mobili.some((o) => dist(o, n) < 160)).length > mobili.length * 1.5) manda(b, lato, 'fanti', PIAZZA.x1 - 60, PORTA_Y);
    if (di(loro, 'fanti').filter((o) => impegnato(b, o)).length >= 4 || (breccia(b) && presi)) lancia();
  } else {
    // Dal fortino la cavalleria esce una volta contro le catapulte, se sono sole; poi difende la breccia.
    const cata = b.omini.filter((k) => k.lato !== lato && eMacchina(k) && vivo(k));
    if (breccia(b)) {
      const aperta = Math.min(...[b.porta.giuA, ...b.tratti.map((t) => t.giuA)].map((t) => t ?? Infinity)), vantaggio = forze(b, 'nemici');
      if (c.ordini.fanti.che === 'tieni' ? vantaggio >= USCITA.forza && b.t - aperta > USCITA.attesa && !loro.some((n) => dentro(b, n)) : vantaggio >= USCITA.rientro) { c.ordini.fanti = { che: 'assalto' }; lancia(); } else {
        c.ordini.fanti = { che: 'tieni' };
        if (presi) lancia();
      }
    } else if (cavalieri.length >= 4 && cata.length && b.t > 22 && c.ordini.cavalieri.che === 'tieni' && (!c.caricaA || b.t - c.caricaA > 60) && caso(b) < 0.08) {
      const k = cata[0], guardie = loro.filter((n) => dist(n, k) < 340 && repartoDiTipo(n.tipo) !== 'tiratori').length;
      if (guardie < cavalieri.length * 1.5) attacca(b, lato, 'cavalieri', k.id);
      else c.caricaA = b.t - 45;
    }
  }
}

/** In campo aperto i fanti nemici vengono avanti e sono abbastanza vicini: è il momento di prenderli di fianco con la cavalleria. */
function avanzano(b: Battaglia, anticipo = 0): boolean {
  if (b.comandi.nemici.ordini.fanti.che === 'tieni') return false;
  const nostri = vivi(b, 'romani', 'fanti'), loro = vivi(b, 'nemici', 'fanti');
  return nostri.length > 0 && loro.length > 0 && centroDi(loro).x - centroDi(nostri).x < COMBAT.copertura.cavalleria + anticipo;
}

/** La cavalleria romana ha dato il suo urto ed è ancora nella calca: conviene richiamarla. */
const caricata = (b: Battaglia): boolean => { const c = b.comandi.romani; return c.ordini.cavalieri.che !== 'tieni' && c.urtoA > c.caricaA && b.t - c.urtoA > COMBAT.copertura.sgancia; };

// ---- Il consigliere -------------------------------------------------------------

/** Che cosa fare adesso, e quale pulsante lo fa. Senza niente di urgente non parla. */
/** Sotto questa parte della sua resistenza il portone sta per cadere. */
const CEDE = 0.4;
/** `mossa`: che cosa deve fare il reparto, quando è un attacco (aprendo le porte, o nella breccia) o un rientro. */
export interface Consiglio { testo: string; fai: 'testuggine' | 'linea' | 'quadrato' | PostoArcieri | Reparto; mossa?: 'attacco' | 'sortita' | 'breccia' | 'rientro' }
export function consiglio(b: Battaglia): Consiglio | undefined {
  if (b.esito) return undefined;
  const c = b.comandi.romani, suo = b.comandi.nemici, io = vivi(b, 'romani'), loro = vivi(b, 'nemici');
  const di = (l: Omino[], r: Reparto) => l.filter((o) => repartoDiTipo(o.tipo) === r);
  const fanti = di(io, 'fanti'), tiratori = di(io, 'tiratori'), cavalieri = di(io, 'cavalieri'), r = rapporto(b, 'romani'), presi = fanti.filter((o) => impegnato(b, o)).length, libero = b.t >= c.riordinaFino;
  // I fanti da muovere: i legionari, e i lancieri se quelli non ci sono o sono già partiti.
  const inAttesa = (['fanti', 'lancieri'] as const).find((q) => c.ordini[q].che === 'tieni' && agliOrdini(b, 'romani', q).length), chi: Reparto = agliOrdini(b, 'romani', 'fanti').length ? 'fanti' : 'lancieri';
  if (b.salva && !b.salva.esito && !testuggine(b, 'romani') && b.t >= c.testugginePronta && fanti.length && presi < fanti.length * 0.4) return { testo: 'Arriva una salva: testuggine!', fai: 'testuggine' };
  // Dopo l'urto i cavalieri restano nella calca: via di lì, finché il nemico è scosso.
  if (!conMura(b) && cavalieri.length && presi < 4 && fanti.length && suo.ordini.fanti.che !== 'tieni' && caricata(b) && b.t - c.urtoA < 8) return { testo: 'Li avete scossi: richiamate la cavalleria dietro i fanti', fai: 'cavalieri' };
  const addosso = loro.some((n) => repartoDiTipo(n.tipo) !== 'tiratori' && fanti.some((o) => dist(o, n) < 260 && raggiungibile(b, n, o)));
  // In città ci si schiera prima che il portone cada, non dopo.
  const cede = b.scenario === 'fortino' && b.porta.hp > 0 && b.porta.hp < PORTA_HP * CEDE;
  // Cavalieri in arrivo sui fanti: i ranghi serrati li fermano meglio, quale che sia il numero.
  const carica = suo.ordini.cavalieri.che !== 'tieni' && di(loro, 'cavalieri').filter((n) => fanti.some((o) => dist(o, n) < 420 && raggiungibile(b, n, o))).length >= 4;
  if (carica && libero && c.formazione !== 'quadrato') return { testo: 'Arriva la cavalleria: serrate i ranghi', fai: 'quadrato' };
  if (fanti.length && libero && (addosso || cede)) {
    if (r < COMBAT.numero.adattaSotto && c.formazione !== 'quadrato') return { testo: 'Siete in meno: serrate i ranghi', fai: 'quadrato' };
    if (!carica && r > COMBAT.numero.adattaSopra && c.formazione !== 'linea') return { testo: 'Siete di più: allargate la fila', fai: 'linea' };
  }
  if (!conMura(b)) {
    if (tiratori.length && c.arcieri === 'lati' && libero && suo.ordini.cavalieri.che !== 'tieni' && di(loro, 'cavalieri').length >= 4) return { testo: 'La loro cavalleria carica: arcieri dietro i fanti', fai: 'dietro' };
    // Coi loro arcieri dietro si resta come si è: i nostri rispondono da dietro i fanti.
    if (suo.arcieri === 'lati' && !addosso && libero && fanti.length && tiratori.length && r >= 0.7) {
      const m = contromossa(b, 'romani'), loroS = schema(suo), ora = schema(c), f: Formazione = m === 'A' || m === 'C' ? 'linea' : 'quadrato', a: PostoArcieri = m === 'A' || m === 'B' ? 'lati' : 'dietro';
      if (COMBAT.matrice[m][loroS] > COMBAT.matrice[ora][loroS]) { const come = `${suo.formazione === 'linea' ? 'Sono in linea' : 'Sono in quadrato'}, arcieri ${suo.arcieri === 'lati' ? 'ai lati' : 'dietro'}`; return c.formazione !== f ? { testo: `${come}: ${f === 'linea' ? 'allargate la fila' : 'serrate i ranghi'}`, fai: f } : { testo: `${come}: mettete i vostri ${a === 'lati' ? 'ai lati' : 'dietro i fanti'}`, fai: a }; }
    }
    const vicini = loro.some((n) => repartoDiTipo(n.tipo) !== 'tiratori' && fanti.some((o) => Math.abs(n.x - o.x) < 360));
    const ferma = suo.ordini.cavalieri.che !== 'tieni' && di(loro, 'cavalieri').length;
    // Prima la cavalleria sul fianco di chi avanza, coi fanti sotto gli scudi; poi i fanti.
    if (cavalieri.length && c.ordini.cavalieri.che === 'tieni' && !ferma && avanzano(b, 100)) return { testo: 'Vengono avanti: cavalleria sul loro fianco', fai: 'cavalieri', mossa: 'attacco' };
    if (inAttesa && !testuggine(b, 'romani') && !(b.salva && !b.salva.esito) && (vicini || c.sottoTiro > 3) && r > 0.8) return { testo: `${inAttesa === 'fanti' ? 'Fanti' : 'Lancieri'} all’attacco: indicate un nemico`, fai: inAttesa, mossa: 'attacco' };
    if (cavalieri.length && c.ordini.cavalieri.che === 'tieni' && (presi >= 4 || suo.ordini.cavalieri.che !== 'tieni')) return { testo: suo.ordini.cavalieri.che !== 'tieni' && di(loro, 'cavalieri').length ? 'Fermate la loro cavalleria' : suo.arcieri === 'lati' && di(loro, 'tiratori').length ? 'Cavalleria sui loro arcieri' : 'Cavalleria sul fianco dei fanti', fai: 'cavalieri', mossa: 'attacco' };
    return undefined;
  }
  if (b.scenario === 'conquista') {
    const macchine = di(b.omini.filter((o) => o.lato === 'romani' && vivo(o)), 'macchine'), aTiro = (o: Omino) => loro.some((n) => arriva(b, o, n));
    if (macchine.length && suo.ordini.cavalieri.che !== 'tieni' && loro.some((n) => repartoDiTipo(n.tipo) === 'cavalieri' && !dentro(b, n)) && !macchine.some((k) => io.some((o) => repartoDiTipo(o.tipo) !== 'tiratori' && dist(o, k) < 120))) return { testo: 'Escono contro le catapulte: difendetele', fai: cavalieri.length ? 'cavalieri' : chi, mossa: 'attacco' };
    if (breccia(b)) {
      if (inAttesa) return { testo: `La breccia è aperta: dentro i ${inAttesa}!`, fai: inAttesa, mossa: 'breccia' };
      if (cavalieri.length && c.ordini.cavalieri.che === 'tieni' && presi >= 4) return { testo: 'Cavalleria nella breccia', fai: 'cavalieri', mossa: 'attacco' };
      return undefined;
    }
    if (tiratori.length && !tiratori.some(aTiro) && c.ordini.tiratori.che === 'tieni') return { testo: 'Arcieri sotto tiro delle mura', fai: 'tiratori' };
    if (!macchine.length && inAttesa) return { testo: `Catapulte perdute: ${inAttesa} alla porta`, fai: inAttesa, mossa: 'attacco' };
    if (inAttesa && c.sottoTiro > 2) return { testo: 'Fanti fuori tiro, aspettate la breccia', fai: inAttesa };
    if (b.t < 14 && c.ordini.macchine.che === 'tieni') return { testo: 'Catapulte: scegliete porta, mura o torri', fai: 'macchine' };
    return undefined;
  }
  // La sortita la fanno i legionari; se fuori ci sono andati i lancieri, il consiglio di rientrare vale anche per loro.
  const mobili = fanti.filter((o) => o.tipo !== ROMANI.stat), fuori = loro.filter((n) => !dentro(b, n) && n.x < MURO_X + 420);
  for (const q of ['fanti', 'lancieri'] as const) {
    const gente = agliOrdini(b, 'romani', q).filter((o) => puoUscire(b, o));
    if (gente.length && vaFuori(b, q) && fuori.filter((n) => gente.some((o) => dist(o, n) < 160)).length > gente.length * 1.5) return { testo: `Fuori sono troppi: ${q === 'fanti' ? '' : 'lancieri, '}rientrate in città`, fai: q, mossa: 'rientro' };
  }
  if (!vaFuori(b, 'fanti') && !breccia(b) && mobili.length >= 3 && fuori.length && mobili.length + cavalieri.length > di(loro, 'fanti').length * COMBAT.superiori) return { testo: 'Siete di più: sortita!', fai: 'fanti', mossa: 'sortita' };
  if (cavalieri.length && c.ordini.cavalieri.che === 'tieni' && di(loro, 'fanti').filter((o) => impegnato(b, o)).length >= 4) return { testo: 'Cavalleria sul loro fianco', fai: 'cavalieri', mossa: 'attacco' };
  return undefined;
}

/** Avanza la battaglia di un passo fisso. */
export function passo(b: Battaglia, dt = PASSO): void {
  b.t += dt;
  const inPiedi = b.omini.filter(vivo);
  if (b.esito) {
    const inRotta: Lato | undefined = b.esito === 'pari' ? undefined : b.esito === 'vittoria' ? 'nemici' : 'romani';
    for (const o of inPiedi) {
      if (o.lato === inRotta && !eMacchina(o)) { // le macchine restano sul campo
        const est = versoDi(b, inRotta) < 0;
        if (o.sopra === undefined) vai(b, o, est ? PIANO[b.scenario].w + 200 : -300, est || b.scenario === 'campo' ? o.y : MURO_N - 90, dt, 1.5);
      } else if (o.azione !== 'colpisce' || b.t >= o.prontoA) fermo(b, o);
    }
    b.tiri = b.tiri.filter((p) => p.a > b.t);
    return;
  }
  if (b.t >= b.animiA) {
    animi(b, 0.5);
    b.animiA = b.t + 0.5;
    for (const l of ['romani', 'nemici'] as const) aggiornaOrdini(b, l);
  }
  if (b.t >= b.botA) {
    b.botA = b.t + 1;
    for (const l of ['nemici', 'romani'] as const) if (b.bot[l]) mente(b, l);
  }
  const lati = { romani: inPiedi.filter((o) => o.lato === 'romani'), nemici: inPiedi.filter((o) => o.lato === 'nemici') };
  preparaSalva(b, lati.romani, lati.nemici);
  const inCitta = !!b.difende && lati[b.difende].some((o) => o.sopra === undefined && dentro(b, o));
  // Le liste si rifanno solo quando qualcuno è caduto.
  let caduti = morti;
  for (const o of inPiedi) if (vivo(o)) {
    if (morti !== caduti) { caduti = morti; lati.romani = lati.romani.filter(vivo); lati.nemici = lati.nemici.filter(vivo); }
    muovi(b, o, lati[altro(o.lato)], dt, inCitta);
  }
  if (b.difende) tirano(b, lati[altro(b.difende)].filter(vivo));
  separa(b, inPiedi.filter(vivo));

  for (const l of ['romani', 'nemici'] as const) b.comandi[l].sottoTiro *= 1 - 0.4 * dt;
  b.tiri = b.tiri.filter((p) => {
    if (p.a > b.t) return true;
    if (p.opera) {
      colpisciOpera(b, p.opera, p.danno, p.y1, 'onagro');
      return false;
    }
    const v = b.omini[p.bersaglio];
    if (!vivo(v)) return false;
    const fante = repartoDiTipo(v.tipo) === 'fanti';
    if (fante) b.comandi[v.lato].sottoTiro += 1;
    const passa = fante ? passaScudi(b, v, p) : 1;
    if (p.danno && (p.salva || Math.hypot(v.x - p.x1, v.y - p.y1) < 34)) ferisci(b, v, riduci(b, v, p.danno) * passa);
    return false;
  });

  // La porta si richiude quando i legionari sono rientrati e il varco è sgombro.
  const c = b.comandi.romani;
  if (b.porta.aperta && !c.fuori && b.porta.hp > 0) {
    const mobFuori = lati.romani.some((o) => vivo(o) && repartoDiTipo(o.tipo) === 'fanti' && !dentro(b, o));
    const nelVarco = inPiedi.some((o) => vivo(o) && Math.abs(o.x - MURO_X) < SPESSORE + 8 && Math.abs(o.y - PORTA_Y) < VARCO / 2);
    if (!mobFuori && !nelVarco) b.porta.aperta = false;
  }
  if (b.comandi.nemici.vivi <= 0) b.esito = 'vittoria';
  else if (b.comandi.romani.vivi <= 0) b.esito = 'sconfitta';
  else if (b.t >= b.limite) b.esito = 'pari';
  else if (b.t >= b.rottaA) {
    b.rottaA = b.t + COMBAT.morale.controllo;
    // Va in rotta l'esercito intero. Se cedono insieme, cede chi ha meno morale.
    const cede = (['romani', 'nemici'] as const).filter((l) => caso(b) < probabilitaRotta(b.comandi[l].morale)).sort((p, q) => b.comandi[p].morale - b.comandi[q].morale)[0];
    if (cede) b.esito = cede === 'nemici' ? 'vittoria' : 'sconfitta';
  }
  if (b.esito) {
    b.fineA = b.t;
    b.porta.aperta = true;
    b.salva = undefined;
    for (const o of b.omini) { o.colpoA = 0; o.sale = undefined; }
    b.eventi.push({ tipo: 'fine', x: 0, y: 0 });
  }
}
