// Musica di sottofondo: tre scalette scritte in musica/musica.js.
// I cambi sono in dissolvenza: il brano che esce cala mentre l'altro sale. Campagna e guerra riprendono
// da dove erano, la battaglia ricomincia ogni volta. Un brano di battaglia può avere un'attesa: i primi secondi suonano
// mentre il giocatore decide, poi silenzio; quando si combatte si parte da lì. Senza file, o senza audio, il gioco è muto.

/**
 * `guerra`: la fase dei combattimenti, con le marce e le battaglie dei legati. `attesa` e `battaglia`: quelle che guida il
 * giocatore, prima (trattative) e durante lo scontro; usano la stessa scaletta.
 */
export type Scena = 'campagna' | 'guerra' | 'attesa' | 'battaglia';

interface Config { campagna: string[]; guerra: string[]; battaglia: string[]; attesa: Record<string, number>; volumeCampagna: number; volumeGuerra: number; volumeBattaglia: number; dissolvenza: number }

/** Quota di volume (0-1) dopo `dt` secondi, verso l'obiettivo. */
export function sfuma(quota: number, su: boolean, dt: number, durata: number): number {
  const passo = durata > 0 ? dt / durata : 1;
  return su ? Math.min(1, quota + passo) : Math.max(0, quota - passo);
}

/** Legge la configurazione, tollerando voci mancanti o sbagliate. */
export function leggiConfig(c: unknown): Config {
  const o = (c ?? {}) as Record<string, unknown>;
  const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x !== '') : []);
  const numero = (v: unknown, base: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : base);
  const attesa = Object.fromEntries(Object.entries((o.attesa ?? {}) as Record<string, unknown>).filter((x): x is [string, number] => typeof x[1] === 'number' && Number.isFinite(x[1]) && x[1] > 0));
  return {
    campagna: lista(o.campagna), guerra: lista(o.guerra), battaglia: lista(o.battaglia), attesa,
    volumeCampagna: numero(o.volumeCampagna, 0.5, 1), volumeGuerra: numero(o.volumeGuerra, 0.4, 1), volumeBattaglia: numero(o.volumeBattaglia, 0.35, 1), dissolvenza: numero(o.dissolvenza, 2.5, 15),
  };
}

interface Voce {
  audio: HTMLAudioElement;
  nome: string;
  scena: Scena;
  quota: number;
  su: boolean;
  /** Secondi per salire a pieno volume e per spegnersi. */
  sale: number;
  cala: number;
  /** L'attesa si ferma qui, in secondi. */
  fine?: number;
  finita?: boolean;
  /** Non riprenderà: la prossima battaglia ricomincia dall'inizio. */
  via?: boolean;
}

/** Secondi in cui entra l'attesa, e in cui le subentra il combattimento: pochi, perché è lo stesso brano. */
const ENTRA = 1, STACCO = 0.5;

const CHIAVE = 'fall-of-rome-musica';
const BATTITO = 50;

class Musica {
  private cfg = leggiConfig((globalThis as { MUSICA?: unknown }).MUSICA);
  /** I brani che suonano o stanno sfumando; al massimo uno per scena resta in pausa. */
  private voci: Voce[] = [];
  private indice = { campagna: 0, guerra: 0, battaglia: 0 };
  /** Il brano di cui si è sentita l'attesa: è quello che continua se si combatte. */
  private annunciato?: string;
  private rotti = new Set<string>();
  private scena?: Scena;
  private timer = 0;
  private prima = 0;
  attiva = true;

  constructor() {
    try { this.attiva = localStorage.getItem(CHIAVE) !== 'no'; } catch { /* preferenza facoltativa */ }
  }
  /** C'è almeno un brano da suonare. */
  get presente(): boolean { return this.cfg.campagna.length + this.cfg.guerra.length + this.cfg.battaglia.length > 0; }

  /** Cambia scena; se è già quella, il brano continua. */
  vai(scena: Scena): void {
    // Senza un brano con l'attesa, mentre si decide resta la musica di guerra.
    if (scena === 'attesa' && !this.scaletta('attesa').length) scena = 'guerra';
    if (scena === this.scena) return;
    for (const v of this.voci) if (v.scena === 'attesa' || v.scena === 'battaglia') {
      v.via = true;
      v.cala = v.scena === 'attesa' && scena === 'battaglia' ? STACCO : this.cfg.dissolvenza;
    }
    this.scena = scena;
    this.avvia();
  }

  private scaletta(scena: Scena): string[] {
    const buoni = this.cfg[scena === 'attesa' ? 'battaglia' : scena].filter((f) => !this.rotti.has(f));
    return scena === 'attesa' ? buoni.filter((f) => this.cfg.attesa[f]) : buoni;
  }

  accendi(si: boolean): void {
    this.attiva = si;
    try { localStorage.setItem(CHIAVE, si ? 'si' : 'no'); } catch { /* solo per questa volta */ }
    this.avvia();
  }

  private avvia(): void {
    const voluta = this.attiva ? this.scena : undefined;
    for (const v of this.voci) v.su = v.su && v.scena === voluta;
    if (voluta && !this.voci.some((v) => v.su)) {
      // Il brano lasciato a metà riprende; altrimenti si passa al prossimo della scaletta.
      const ferma = this.voci.find((v) => v.scena === voluta && !v.via && !v.audio.ended);
      if (ferma) { ferma.su = true; this.suona(ferma); } else this.prossimo(voluta);
    }
    if (!this.timer) { this.prima = performance.now(); this.timer = window.setInterval(() => this.passo(), BATTITO); }
  }

  private prossimo(scena: Scena): void {
    const lista = this.scaletta(scena), d = this.cfg.dissolvenza;
    if (!lista.length) return;
    const seguito = scena === 'battaglia' && this.annunciato && lista.includes(this.annunciato) ? this.annunciato : undefined;
    const nome = seguito ?? lista[this.indice[scena === 'attesa' ? 'battaglia' : scena]++ % lista.length], attesa = this.cfg.attesa[nome];
    this.annunciato = scena === 'attesa' ? nome : undefined;
    // Il tratto da suonare sta nell'indirizzo: così il browser si ferma da solo al secondo giusto.
    const tratto = !attesa ? '' : scena === 'attesa' ? `#t=0,${attesa}` : scena === 'battaglia' ? `#t=${attesa}` : '';
    const audio = new Audio(`musica/${encodeURIComponent(nome)}${tratto}`);
    audio.volume = 0;
    const v: Voce = { audio, nome, scena, quota: 0, su: true, sale: scena === 'attesa' ? Math.min(d, ENTRA) : scena === 'battaglia' && attesa ? Math.min(d, STACCO) : d, cala: d, fine: scena === 'attesa' ? attesa : undefined };
    audio.addEventListener('error', () => {
      console.warn(`Musica: non riesco a leggere musica/${nome}`);
      this.rotti.add(nome);
      this.voci = this.voci.filter((x) => x !== v);
      if (v.su) this.avvia();
    });
    this.voci.push(v);
    this.suona(v);
  }

  private suona(v: Voce): void {
    if (v.finita) return;
    v.audio.play().catch((e: Error) => {
      // I browser non fanno partire l'audio prima di un clic o di un tasto: si riprova allora.
      if (e.name !== 'NotAllowedError') return;
      const riprova = () => {
        removeEventListener('pointerdown', riprova);
        removeEventListener('keydown', riprova);
        if (v.su) this.suona(v);
      };
      addEventListener('pointerdown', riprova);
      addEventListener('keydown', riprova);
    });
  }

  private passo(): void {
    const ora = performance.now(), dt = Math.min(1, (ora - this.prima) / 1000), d = this.cfg.dissolvenza;
    this.prima = ora;
    for (const v of [...this.voci]) {
      const a = v.audio;
      if (v.fine && !v.finita && a.currentTime >= v.fine - 0.02) { v.finita = true; a.pause(); }
      if (v.su && a.paused && !a.ended) continue; // aspetta il primo clic
      // Verso la fine del brano entra il successivo.
      const resta = a.duration - a.currentTime;
      if (v.su && !v.fine && (a.ended || (Number.isFinite(resta) && resta <= d))) { v.su = false; this.prossimo(v.scena); }
      v.quota = sfuma(v.quota, v.su, dt, v.su ? v.sale : v.cala);
      // Radice: a metà dissolvenza la somma dei due brani suona piena, senza un buco.
      a.volume = Math.sqrt(v.quota) * { campagna: this.cfg.volumeCampagna, guerra: this.cfg.volumeGuerra, attesa: this.cfg.volumeBattaglia, battaglia: this.cfg.volumeBattaglia }[v.scena];
      if (v.su || v.quota > 0) continue;
      const quasiFinito = v.via || a.ended || !(a.duration - a.currentTime > d + 1);
      a.pause();
      if (quasiFinito) { a.removeAttribute('src'); this.voci = this.voci.filter((x) => x !== v); }
    }
    if (!this.voci.some((v) => v.su || v.quota > 0)) { clearInterval(this.timer); this.timer = 0; }
  }

  /** Pulsante "Musica: sì/no", nascosto se non ci sono brani. */
  pulsante(b: HTMLButtonElement): HTMLButtonElement {
    const scrivi = () => { b.textContent = this.attiva ? 'Musica: sì' : 'Musica: no'; };
    b.hidden = !this.presente;
    b.addEventListener('click', () => { this.accendi(!this.attiva); scrivi(); b.blur(); });
    scrivi();
    return b;
  }
  /** Stato, per i controlli nel browser. */
  stato(): { brano: string; volume: number; suona: boolean; tempo: number }[] {
    return this.voci.map((v) => ({ brano: `${v.nome} (${v.scena})`, volume: +v.audio.volume.toFixed(2), suona: !v.audio.paused, tempo: +v.audio.currentTime.toFixed(2) }));
  }
}

export const musica = new Musica();
