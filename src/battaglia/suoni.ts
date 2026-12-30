// Suoni della battaglia. I colpi singoli seguono gli eventi del motore: spade, frecce e grida dei caduti da sounds/, gli altri da
// aoe-locale/suoni; il corno è sintetizzato. Sotto girano tre suoni continui (sounds/): marcia, cavalli e
// urla, col volume che segue quello che succede sul campo. Elementi <audio>, perché si gioca anche da file://.
import { SUONI } from './aoeManifest';
import { tipo } from './dati';
import type { Battaglia, Evento } from './sim';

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

export class Suoni {
  attivi = true;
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
  /** la battaglia seguita, e se i nemici stavano già attaccando */
  private seguita?: Battaglia;
  private attaccavano = false;
  private timer = 0;

  /** A ogni quadro della battaglia: aggiorna i suoni continui. Se le chiamate cessano (battaglia chiusa, scheda nascosta) tacciono. */
  segui(b: Battaglia, pausa: boolean): void {
    this.vistoA = performance.now();
    this.fermi = pausa;
    this.voluti = livelli(b);
    if (this.seguita !== b) { this.seguita = b; this.attaccavano = false; this.tromba?.pause(); }
    const attaccano = b.comandi.nemici.fuori && !b.esito;
    if (attaccano && !this.attaccavano) this.cornoNemico();
    this.attaccavano = attaccano;
    if (this.tromba && !this.tromba.ended && !this.tromba.error) {
      this.tromba.muted = !this.attivi;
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

  /** Volumi dei suoni continui, per i controlli nel browser. */
  stato(): Record<string, number> { return { ...Object.fromEntries(this.cicli.map(([n, c]) => [n, +c.volume.toFixed(2)])), corno: +(this.tromba?.currentTime ?? 0).toFixed(1) }; }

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
        g.gain.linearRampToValueAtTime(0.16, t + 0.1);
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
