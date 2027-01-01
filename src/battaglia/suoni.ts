// Suoni della battaglia. I colpi singoli seguono gli eventi del motore: spade, frecce e grida dei caduti da sounds/, gli altri da
// aoe-locale/suoni; il corno è sintetizzato. Sotto girano tre suoni continui (sounds/): marcia, cavalli e
// urla, col volume che segue quello che succede sul campo. Elementi <audio>, perché si gioca anche da file://.
import { SUONI } from './aoeManifest';
import { tipo } from './dati';
import { repartoDi, type Battaglia, type Consiglio, type Evento, type Omino, type Reparto } from './sim';
import type { Punto } from './vedute';

export type Fondo = 'marcia' | 'cavalli' | 'urla';
/**
 * I suoni continui: `max` è il volume pieno; `incrocio` i secondi di dissolvenza fra la fine e l'inizio del file
 * (le urla si spengono in coda; marcia e cavalli sono già a ciclo).
 */
const FONDI: Record<Fondo, { file: string; max: number; incrocio: number }> = {
  marcia: { file: 'marcia', max: 0.7, incrocio: 0 },
  cavalli: { file: 'cavalli', max: 0.6, incrocio: 0 },
  urla: { file: 'shout', max: 0.8, incrocio: 2.5 },
};
/** Le urla prima del contatto, in quota del massimo. */
export const URLA_ATTESA = 0.45;
/** Quota dei vivi in mischia che porta le urla al massimo; un uomo conta per MISCHIA secondi dopo un colpo. */
const PIENA = 0.25, MISCHIA = 2;
/** Uomini a piedi e a cavallo in movimento per il volume pieno. */
const TANTI = { marcia: 20, cavalli: 8 };

/** Quanto si deve sentire ciascun suono continuo adesso, da 0 a 1. */
export function livelli(b: Battaglia): Record<Fondo, number> {
  if (b.esito) return { marcia: 0, cavalli: 0, urla: 0 };
  let vivi = 0, inMischia = 0, piedi = 0, cavalli = 0;
  for (const o of b.omini) {
    const t = tipo(o.tipo);
    if (o.azione === 'morto' || t.classe === 'macchine') continue;
    vivi++;
    if (b.t - o.mischiaA < MISCHIA) inMischia++;
    else if (o.azione !== 'cammina' || o.tipo === 'armored_elephant') continue;
    else if (t.montato) cavalli++;
    else piedi++;
  }
  const scontro = vivi ? Math.min(1, inMischia / (vivi * PIENA)) : 0;
  return {
    // Nel pieno dello scontro il passo si perde sotto le urla.
    marcia: Math.sqrt(Math.min(1, piedi / TANTI.marcia)) * (1 - 0.6 * scontro),
    cavalli: Math.sqrt(Math.min(1, cavalli / TANTI.cavalli)),
    urla: URLA_ATTESA + (1 - URLA_ATTESA) * scontro,
  };
}

/** La voce del generale (sounds/<nome>.mp3, 2-3 s l'una). */
export type Voce = 'testuggine' | 'allargate_la_linea' | 'tenete_la_linea' | 'cavalleria_all_attacco' | 'lancieri_all_attacco' | 'aprite_le_porte_annientateli' | 'soldati_avanzate' | 'breccia_entrate' | 'rientrate_in_citta' | 'stanno_cedendo' | 'roma_ha_vinto';
/** `volume` delle voci, quanto restano i suoni di fondo mentre il generale parla, e secondi prima di ripetere lo stesso ordine (la testuggine prima: ogni salva è nuova). */
const GENERALE = { volume: 1, fondo: 0.5, ripete: 20, salva: 8 };
/** Sotto questo morale i nemici "stanno per cedere" (lo dice anche la barra in alto). */
export const CEDONO = 25;

/** Che cosa grida il generale per il consiglio che lampeggia; niente, se per quell'ordine non c'è una voce. */
export function voceDi(c: Consiglio): Voce | undefined {
  if (c.fai === 'testuggine') return 'testuggine';
  if (c.fai === 'linea') return 'allargate_la_linea';
  if (c.fai === 'quadrato') return 'tenete_la_linea';
  if (c.mossa === 'sortita') return 'aprite_le_porte_annientateli';
  if (c.mossa === 'breccia') return 'breccia_entrate';
  if (c.mossa === 'rientro') return 'rientrate_in_citta';
  if (!c.mossa) return undefined;
  return c.fai === 'cavalieri' ? 'cavalleria_all_attacco' : c.fai === 'lancieri' ? 'lancieri_all_attacco' : 'soldati_avanzate';
}

/** Decide che cosa dire e quando: una battuta per volta, e lo stesso ordine non prima di un po'. */
export class Generale {
  private detto = new Map<Voce, number>();
  /** `parla`: la voce che si sta ancora sentendo. `finale`: sullo schermo c'è il riquadro con l'esito. */
  prossima(b: Battaglia, c: Consiglio | undefined, parla: Voce | undefined, finale = false): Voce | undefined {
    const v = this.scelta(b, c, finale);
    // La vittoria copre tutto; la salva non aspetta; il resto attende che la frase finisca.
    if (!v || v === parla || (parla && v !== 'roma_ha_vinto' && v !== 'testuggine')) return undefined;
    this.detto.set(v, b.t);
    return v;
  }
  private scelta(b: Battaglia, c: Consiglio | undefined, finale: boolean): Voce | undefined {
    if (b.esito) return finale && b.esito === 'vittoria' && !this.detto.has('roma_ha_vinto') ? 'roma_ha_vinto' : undefined;
    const ordine = c && voceDi(c);
    if (ordine && b.t - (this.detto.get(ordine) ?? -1e9) >= (ordine === 'testuggine' ? GENERALE.salva : GENERALE.ripete)) return ordine;
    return b.comandi.nemici.morale < CEDONO && !this.detto.has('stanno_cedendo') ? 'stanno_cedendo' : undefined;
  }
}

const BATTITO = 50;
/** Un suono che gira di continuo e insegue il volume voluto. */
class Ciclo {
  volume = 0;
  private voci: HTMLAudioElement[] = [];
  private rotto = false;
  private riprovaA = 0;

  constructor(private f: { file: string; max: number; incrocio: number }) {}

  private avvia(a: HTMLAudioElement): void {
    const ora = performance.now();
    if (ora < this.riprovaA) return;
    // Prima di un clic il browser rifiuta: si riprova fra poco.
    a.play().catch(() => { this.riprovaA = performance.now() + 500; });
  }

  passo(voluto: number, dt: number, inFretta: boolean): void {
    if (this.rotto || (!voluto && !this.volume)) return;
    // Sale in fretta, cala piano; in pausa o a suoni spenti tace subito.
    const tau = inFretta ? 0.08 : voluto > this.volume ? 0.35 : 1.2;
    this.volume += (voluto - this.volume) * (1 - Math.exp(-dt / tau));
    if (!voluto && this.volume < 0.01) {
      this.volume = 0;
      for (const v of this.voci) v.pause();
      return;
    }
    if (!this.voci.length) this.voci.push(this.nuova());
    const { incrocio, max } = this.f, a = this.voci[0], resta = a.duration - a.currentTime;
    if (incrocio && resta <= incrocio && this.voci.length < 2) this.voci.push(this.nuova());
    if (a.ended) { this.voci.shift(); a.removeAttribute('src'); }
    for (const v of this.voci) {
      if (v.paused && !v.ended) this.avvia(v);
      // Chi esce cala e chi entra sale, a potenza costante.
      const u = this.voci.length < 2 ? 1 : Math.min(1, Math.max(0, resta / incrocio));
      v.volume = Math.min(1, this.volume * max * Math.sqrt(v === a ? u : 1 - u));
    }
  }

  private nuova(): HTMLAudioElement {
    const a = new Audio(`sounds/${this.f.file}.mp3`);
    a.loop = !this.f.incrocio;
    a.volume = 0;
    a.addEventListener('error', () => {
      if (!a.getAttribute('src')) return; // tolto da noi, a fine giro
      this.rotto = true;
      console.warn(`Suoni: non riesco a leggere sounds/${this.f.file}.mp3`);
    });
    return a;
  }
}

const VOLUME: Record<string, number> = { pietra: 0.25, clava: 0.3, cavallo: 0.35, crollo: 0.8 };
/** I colpi con file nostri, in sounds/: più file si alternano. `da` salta il silenzio in testa (secondi). */
const NOSTRI: Record<string, { file: string; volume: number; da: number }[]> = {
  spada: [{ file: 'sword', volume: 0.55, da: 0 }, { file: 'sword2', volume: 0.45, da: 0.1 }, { file: 'thud', volume: 0.65, da: 0.09 }],
  freccia: [{ file: 'arrow', volume: 0.35, da: 0.1 }],
};
/** Il prossimo file di un giro di `n`: a caso, ma mai due volte lo stesso di fila. */
export function alterna(n: number, prima: number | undefined, caso: () => number = Math.random): number {
  if (n < 2 || prima === undefined) return Math.floor(caso() * n);
  return (prima + 1 + Math.floor(caso() * (n - 1))) % n;
}
/** Millisecondi minimi fra due suoni dello stesso tipo. */
const PAUSA: Record<string, number> = { freccia: 90, pietra: 110, spada: 110, clava: 110, cavallo: 160, crollo: 500 };

/** Il grido di chi cade (sounds/scream.mp3, 2 s circa): volume, voci insieme al più, secondi di ritardo massimo quando cadono in molti. */
const GRIDO = { volume: 0.6, voci: 10, coda: 1.5 };
/** Un grido sempre diverso dallo stesso file: tono, volume, da dove parte, dove finisce e quanto ci mette a spegnersi (secondi del file). */
export function variaGrido(caso: () => number = Math.random): { tono: number; volume: number; da: number; a: number; sfuma: number } {
  const da = caso() * 0.15, dura = 0.6 + caso() * 1.1;
  return { tono: 0.78 + caso() * 0.5, volume: GRIDO.volume * (0.45 + caso() * 0.55), da, a: da + dura, sfuma: dura * (0.25 + caso() * 0.35) };
}

/** Le urla dei barbari che si lanciano: quante voci insieme, di quanto cambia il tono, e secondi per tacere all'urto. */
const ORDA = { brevi: ['urlo_barbari', 'urlo_barbari2'], lunghi: ['urlo_barbari_lungo', 'urlo_barbari2_lungo', 'urlo_barbari_lunghissimo'], voci: 4, tono: [0.86, 1.14], volume: [0.4, 1], tace: 0.6 };
/** Dal numero di barbari in corsa: urlano da quando si lanciano finché circa metà è stata fermata; poi serve un'altra ondata. */
export class Orda {
  private massimo = 0;
  private minimo = 0;
  urla = false;
  conta(n: number): boolean {
    if (this.urla) {
      this.massimo = Math.max(this.massimo, n);
      if (n < this.massimo * 0.5) { this.urla = false; this.minimo = n; }
    } else {
      this.minimo = Math.min(this.minimo, n);
      if (n >= this.minimo + 5) { this.urla = true; this.massimo = n; }
    }
    return this.urla;
  }
}
/** Un reparto romano è in marcia verso un punto vicino ai nemici: per chi guarda è un attacco, anche se si è cliccato il terreno. */
function incontro(b: Battaglia, r: Reparto): boolean {
  const gente = b.omini.filter((o) => o.lato === 'romani' && o.azione !== 'morto' && o.sopra === undefined && repartoDi(b, o) === r);
  if (!gente.length) return false;
  const m = (k: 'x' | 'y', di: (o: Omino) => Punto) => gente.reduce((s, o) => s + di(o)[k], 0) / gente.length, qui = { x: m('x', (o) => o), y: m('y', (o) => o) }, la = { x: m('x', (o) => o.slot), y: m('y', (o) => o.slot) };
  const nemico = (p: Punto) => b.omini.reduce((d, o) => (o.lato === 'nemici' && o.azione !== 'morto' ? Math.min(d, Math.hypot(o.x - p.x, o.y - p.y)) : d), Infinity);
  return Math.hypot(la.x - qui.x, la.y - qui.y) > 60 && nemico(la) < 220 && nemico(la) < nemico(qui);
}
/**
 * Riconosce l'inizio dello scontro, una volta sola per battaglia: `ritardo` secondi dopo che fanti, lancieri o cavalieri romani
 * hanno avuto il primo ordine d'attacco, o sono stati mandati incontro al nemico, o quando i due eserciti si urtano, se succede prima. `dt`: secondi veri dall'ultima chiamata.
 */
export class Scontro {
  private urtato = false;
  private daOrdine = 0;
  nuovo(b: Battaglia, dt = 0, ritardo = Infinity): boolean {
    if (this.urtato || b.esito) return false;
    const o = b.comandi.romani.ordini;
    // Conta dal primo ordine, anche se poi il reparto viene richiamato.
    if (this.daOrdine || (['fanti', 'lancieri', 'cavalieri'] as const).some((r) => o[r].che !== 'tieni' || incontro(b, r))) this.daOrdine += dt;
    if (this.daOrdine >= ritardo) return (this.urtato = true);
    const combatte = (o: Omino) => ['fanti', 'cavalieri'].includes(tipo(o.tipo).classe) && o.azione !== 'morto', mischia = (o: Omino) => b.t - o.mischiaA < 0.5;
    // Chi batte una porta non è ancora allo scontro: ci vuole gente in mischia da tutte e due le parti.
    const lati = new Set(b.omini.filter((o) => combatte(o) && mischia(o)).map((o) => o.lato));
    return (this.urtato = lati.size === 2);
  }
}
/** Secondi senza colpi dopo i quali un nuovo urto della cavalleria conta come un'altra carica. */
const NUOVA_CARICA = 8;
/** Riconosce il primo colpo di ogni carica della cavalleria romana. */
export class Urto {
  private ultimo = -1e9;
  nuovo(l: Evento[], t: number): boolean {
    if (!l.some((e) => e.tipo === 'mischia' && e.chi === 'cavalry')) return false;
    const primo = t - this.ultimo > NUOVA_CARICA;
    this.ultimo = t;
    return primo;
  }
}

export class Suoni {
  attivi = true;
  /** Quanto restano forti i rumori (non le voci del generale) mentre la musica sale. */
  quota = 1;
  private ultimo: Record<string, number> = {};
  private scelto: Record<string, number> = {};
  private scorta = new Map<string, HTMLAudioElement[]>();
  private audio?: AudioContext;
  private gole: HTMLAudioElement[] = [];
  /** quando parte l'ultimo grido messo in coda */
  private gridoA = 0;
  private cicli = Object.entries(FONDI).map(([nome, f]) => [nome as Fondo, new Ciclo(f)] as const);
  private voluti: Record<Fondo, number> = { marcia: 0, cavalli: 0, urla: 0 };
  private fermi = true;
  private vistoA = 0;
  private tromba?: HTMLAudioElement;
  private voci = new Map<Voce, HTMLAudioElement>();
  private voce?: Voce;
  private generale = new Generale();
  private orda = new Orda();
  /** Le voci dell'orda: quando può ripartire ognuna, e il suo volume. */
  private gridano: { a: HTMLAudioElement; file: Map<string, HTMLAudioElement>; daA: number; volume: number }[] = [];
  private ordaVolume = 0;
  private ordaA = 0;
  /** la battaglia seguita, e se i nemici stavano già attaccando */
  private seguita?: Battaglia;
  private attaccavano = false;
  private timer = 0;

  /** A ogni quadro della battaglia: aggiorna i suoni continui. Se le chiamate cessano (battaglia chiusa, scheda nascosta) tacciono. */
  segui(b: Battaglia, pausa: boolean): void {
    this.vistoA = performance.now();
    this.fermi = pausa;
    this.voluti = livelli(b);
    for (const k of Object.keys(this.voluti) as Fondo[]) this.voluti[k] *= this.quota * (this.parla() ? GENERALE.fondo : 1);
    if (this.seguita !== b) { this.seguita = b; this.attaccavano = false; this.tromba?.pause(); this.taci(); this.generale = new Generale(); this.orda = new Orda(); }
    this.urlaOrda(b, pausa);
    const attaccano = b.comandi.nemici.fuori && !b.esito;
    if (attaccano && !this.attaccavano) this.cornoNemico();
    this.attaccavano = attaccano;
    if (this.tromba && !this.tromba.ended && !this.tromba.error) {
      this.tromba.muted = !this.attivi;
      this.tromba.volume = 0.7 * this.quota;
      if (pausa) this.tromba.pause();
      else if (this.tromba.paused) this.tromba.play().catch(() => undefined);
    }
    if (this.timer || pausa || !this.attivi || b.esito) return;
    let prima = this.vistoA;
    this.timer = window.setInterval(() => {
      const ora = performance.now(), dt = Math.min(0.5, (ora - prima) / 1000), zitti = !this.attivi || this.fermi || ora - this.vistoA > 500;
      prima = ora;
      if (ora - this.vistoA > 500) this.tromba?.pause();
      for (const [nome, c] of this.cicli) c.passo(zitti ? 0 : this.voluti[nome], dt, zitti);
      if (this.cicli.every(([nome, c]) => !c.volume && (zitti || !this.voluti[nome]))) { clearInterval(this.timer); this.timer = 0; }
    }, BATTITO);
  }

  /** Mentre i barbari corrono all'assalto urlano in quattro per volta, sfalsati e ognuno col suo tono; all'urto tacciono. */
  private urlaOrda(b: Battaglia, pausa: boolean): void {
    const ora = performance.now(), dt = Math.min(0.1, (ora - this.ordaA) / 1000);
    this.ordaA = ora;
    const n = b.omini.reduce((s, o) => s + (o.corre && o.lato === 'nemici' && o.azione === 'cammina' ? 1 : 0), 0);
    const urla = this.orda.conta(b.esito ? 0 : n) && this.attivi && !pausa;
    if (urla && !this.ordaVolume) for (const g of this.gridano) g.daA = ora + Math.random() * 500;
    this.ordaVolume = urla ? 1 : Math.max(0, this.ordaVolume - dt / ORDA.tace);
    if (urla && !this.gridano.length) for (let k = 0; k < ORDA.voci; k++) this.gridano.push({ a: new Audio(), file: new Map([...ORDA.brevi, ...ORDA.lunghi].map((f) => [f, new Audio(`sounds/${f}.mp3`)])), daA: ora + k * 130, volume: 1 });
    for (const [k, g] of this.gridano.entries()) {
      if (!this.ordaVolume) { if (!g.a.paused) g.a.pause(); continue; }
      g.a.volume = g.volume * this.ordaVolume * Math.sqrt(this.quota);
      if (!urla || ora < g.daA || !(g.a.paused || g.a.ended)) continue;
      // Due voci tengono l'urlo lungo, le altre pescano a caso: brevi e lunghi si accavallano sempre.
      const [basso, alto] = ORDA.tono, [piano, forte] = ORDA.volume, giro = k % 2 || Math.random() < 0.3 ? ORDA.lunghi : ORDA.brevi;
      g.a = g.file.get(giro[Math.floor(Math.random() * giro.length)])!;
      g.a.preservesPitch = false; // più veloce = più acuto
      g.a.playbackRate = basso + Math.random() * (alto - basso);
      g.volume = piano + Math.random() * (forte - piano);
      g.a.volume = g.volume * this.ordaVolume * Math.sqrt(this.quota);
      g.a.currentTime = 0;
      g.a.play().catch(() => undefined);
      g.daA = ora + 300 + Math.random() * 500;
    }
  }

  private parla(): Voce | undefined {
    const a = this.voce && this.voci.get(this.voce);
    return a && !a.paused && !a.ended ? this.voce : undefined;
  }
  private taci(): void {
    if (this.voce) this.voci.get(this.voce)?.pause();
    this.voce = undefined;
  }
  /** Il generale dà a voce l'ordine che lampeggia sulla pulsantiera, e annuncia la vittoria. Da chiamare dopo `segui`. */
  ordina(b: Battaglia, c: Consiglio | undefined, finale = false): void {
    if (!this.attivi) return this.taci();
    const v = this.fermi ? undefined : this.generale.prossima(b, c, this.parla(), finale);
    if (!v) return;
    this.taci();
    let a = this.voci.get(v);
    if (!a) this.voci.set(v, a = new Audio(`sounds/${v}.mp3`));
    this.voce = v;
    a.volume = GENERALE.volume;
    a.currentTime = 0;
    a.play().catch(() => undefined);
  }

  /** Volumi dei suoni continui, per i controlli nel browser. */
  stato(): Record<string, number> { return { ...Object.fromEntries(this.cicli.map(([n, c]) => [n, +c.volume.toFixed(2)])), corno: +(this.tromba?.currentTime ?? 0).toFixed(1) }; }
  /** La battuta in corso, per i controlli nel browser. */
  battuta(): string { return this.parla() ?? ''; }
  /** Quante voci dell'orda si sentono, e con che volume. */
  ordaOra(): string { return this.gridano.filter((g) => !g.a.paused && !g.a.ended).map((g) => `${g.a.src.replace(/.*urlo_|\.mp3/g, '')} ${g.a.volume.toFixed(2)}`).join(', '); }

  private suona(nome: string): void {
    const ora = performance.now(), giro = NOSTRI[nome], n = giro?.length ?? SUONI[nome];
    if (!this.attivi || !n || ora - (this.ultimo[nome] ?? -1e9) < PAUSA[nome]) return;
    this.ultimo[nome] = ora;
    const k = this.scelto[nome] = alterna(n, this.scelto[nome]), nostro = giro?.[k];
    const file = nostro ? `sounds/${nostro.file}.mp3` : `aoe-locale/suoni/${nome}${k}.wav`;
    const lista = this.scorta.get(file) ?? [];
    this.scorta.set(file, lista);
    let a = lista.find((x) => x.ended || x.paused);
    if (!a) {
      if (lista.length >= (nostro ? 6 : 4)) return;
      a = new Audio(file);
      lista.push(a);
    }
    a.volume = nostro?.volume ?? VOLUME[nome];
    if (nostro) {
      // Pochi file per tanti colpi: ogni colpo un po' più acuto o più grave, più forte o più piano.
      a.preservesPitch = false;
      a.playbackRate = 0.85 + Math.random() * 0.35;
      a.volume *= 0.6 + Math.random() * 0.4;
    }
    a.volume *= this.quota;
    a.currentTime = nostro?.da ?? 0;
    a.play().catch(() => undefined);
  }

  /** Uno cade e grida. Se cadono insieme (una salva) le grida si sgranano, invece di partire tutte in un colpo. */
  private grido(): void {
    const ora = performance.now(), quando = Math.max(ora, this.gridoA + 60 + Math.random() * 140);
    if (!this.attivi || quando - ora > GRIDO.coda * 1000) return;
    this.gridoA = quando;
    setTimeout(() => {
      let a = this.gole.find((x) => x.ended || x.paused);
      if (!this.attivi || (!a && this.gole.length >= GRIDO.voci)) return;
      if (!a) this.gole.push(a = new Audio('sounds/scream.mp3'));
      const voce = a, v = variaGrido();
      voce.preservesPitch = false; // più veloce = più acuto
      voce.playbackRate = v.tono;
      v.volume *= this.quota;
      voce.volume = v.volume;
      voce.currentTime = v.da;
      voce.play().then(() => {
        const timer = setInterval(() => {
          const resta = v.a - voce.currentTime;
          if (resta <= 0 || voce.ended || !this.attivi) { clearInterval(timer); voce.pause(); return; }
          voce.volume = v.volume * Math.min(1, resta / v.sfuma);
        }, 30);
      }).catch(() => undefined);
    }, quando - ora);
  }

  /** Il corno dei nemici che vanno all'attacco (sounds/horn.mp3). */
  private cornoNemico(): void {
    this.tromba ??= new Audio('sounds/horn.mp3');
    this.tromba.volume = 0.7;
    this.tromba.currentTime = 0;
  }

  /** Il corno romano degli ordini. */
  corno(note: number[] = [147, 196]): void {
    if (!this.attivi) return;
    try {
      const x = (this.audio ??= new AudioContext());
      note.forEach((hz, k) => {
        const o = x.createOscillator(), f = x.createBiquadFilter(), g = x.createGain(), t = x.currentTime + k * 0.55;
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(hz * 0.97, t);
        o.frequency.linearRampToValueAtTime(hz, t + 0.12);
        f.type = 'lowpass';
        f.frequency.value = 750;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.16 * this.quota, t + 0.1);
        g.gain.linearRampToValueAtTime(0, t + 0.75);
        o.connect(f).connect(g).connect(x.destination);
        o.start(t);
        o.stop(t + 0.8);
      });
    } catch { /* senza audio si gioca lo stesso */ }
  }

  /** Monete che cadono in una borsa (sintetizzate come il corno). */
  monete(): void {
    if (!this.attivi) return;
    try {
      const x = (this.audio ??= new AudioContext());
      for (let k = 0; k < 9; k++) {
        const o = x.createOscillator(), g = x.createGain(), t = x.currentTime + k * 0.13 + Math.random() * 0.05;
        o.type = 'triangle';
        o.frequency.value = 2300 + Math.random() * 1500;
        g.gain.setValueAtTime(0.07, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.2);
        o.connect(g).connect(x.destination);
        o.start(t);
        o.stop(t + 0.22);
      }
    } catch { /* senza audio si gioca lo stesso */ }
  }

  eventi(l: Evento[]): void {
    for (const e of l) {
      if (e.tipo === 'tiro') this.suona(e.arma === 'pietra' || e.arma === 'masso' ? 'pietra' : 'freccia');
      else if (e.tipo === 'mischia') this.suona(e.chi === 'clubman' || e.chi === 'axeman' ? 'clava' : e.chi === 'longsword' || e.chi === 'hoplite' || e.chi === 'shortsword' ? 'spada' : 'cavallo');
      else if (e.tipo === 'porta' || e.tipo === 'muro' || e.tipo === 'scudo') this.suona('clava');
      else if (e.tipo === 'morte') { if (tipo(e.chi!).classe === 'macchine') this.suona('clava'); else this.grido(); }
      else if (e.tipo === 'porta-giu' || e.tipo === 'crollo') this.suona('crollo');
    }
  }
}
