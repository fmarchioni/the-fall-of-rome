// Musica di sottofondo: due scalette (campagna e battaglia) scritte in musica/musica.js.
// I cambi sono in dissolvenza: il brano che esce cala mentre l'altro sale. Tornando alla
// campagna la musica riprende da dove era. Un brano di battaglia può avere un'attesa: i primi secondi
// suonano mentre si decide (trattative), poi silenzio; se si combatte il brano prosegue da lì. Senza file, o senza audio, il gioco è muto.

/** `legati`: le battaglie guidate dai legati, viste dalla mappa; hanno una scaletta loro. */
export type Scena = 'campagna' | 'attesa' | 'battaglia' | 'legati';

interface Config { campagna: string[]; battaglia: string[]; legati: string[]; attesa: Record<string, number>; volumeCampagna: number; volumeBattaglia: number; dissolvenza: number }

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
    campagna: lista(o.campagna), battaglia: lista(o.battaglia), legati: lista(o.legati), attesa,
    volumeCampagna: numero(o.volumeCampagna, 0.5, 1), volumeBattaglia: numero(o.volumeBattaglia, 0.35, 1), dissolvenza: numero(o.dissolvenza, 2.5, 15),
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

/** Secondi in cui entra l'attesa, e in cui le subentra la battaglia: pochi, perché è lo stesso brano. */
const ENTRA = 1, STACCO = 0.5;

const CHIAVE = 'fall-of-rome-musica';
const BATTITO = 50;

class Musica {
  private cfg = leggiConfig((globalThis as { MUSICA?: unknown }).MUSICA);
  /** I brani che suonano o stanno sfumando; al massimo uno per scena resta in pausa. */
  private voci: Voce[] = [];
  private indice = { campagna: 0, battaglia: 0, legati: 0 };
  /** Il brano di cui si è sentita l'attesa: è quello che continua se si combatte. */
  private annunciato?: string;
  private rotti = new Set<string>();
  private scena?: Scena;
  private attesa = 0;
  private timer = 0;
  private prima = 0;
  attiva = true;

  constructor() {
    try { this.attiva = localStorage.getItem(CHIAVE) !== 'no'; } catch { /* preferenza facoltativa */ }
  }
  /** C'è almeno un brano da suonare. */
  get presente(): boolean { return this.cfg.campagna.length + this.cfg.battaglia.length > 0; }

  /** Cambia scena. Fra due battaglie di fila non torna alla musica di campagna: aspetta un attimo. */
  vai(scena: Scena): void {
    clearTimeout(this.attesa);
    // Senza un brano con l'attesa, durante le trattative resta la musica di campagna.
    if (scena === 'attesa' && !this.scaletta('attesa').length) scena = 'campagna';
    const cambia = () => {
      if (scena === 'attesa' || scena !== this.scena) for (const v of this.voci) if (this.cfg.attesa[v.nome]) {
        v.via = true;
        v.su = false;
        if (v.scena === 'attesa' && scena === 'battaglia') v.cala = STACCO;
      }
      this.scena = scena;
      this.avvia();
    };
    if (this.scena && this.scena !== 'campagna' && scena === 'campagna') this.attesa = window.setTimeout(cambia, 1200);
    else cambia();
  }

  /** Un'altra battaglia sta per cominciare: non tornare intanto alla musica di campagna. */
  trattieni(): void { clearTimeout(this.attesa); }

  private scaletta(scena: Scena): string[] {
    const buoni = (scena === 'campagna' ? this.cfg.campagna : scena === 'legati' && this.cfg.legati.length ? this.cfg.legati : this.cfg.battaglia).filter((f) => !this.rotti.has(f));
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
    const lista = this.scaletta(scena), quale = scena === 'attesa' ? 'battaglia' : scena;
    if (!lista.length) return;
    const seguito = scena === 'battaglia' && this.annunciato && lista.includes(this.annunciato) ? this.annunciato : undefined;
    const nome = seguito ?? lista[this.indice[quale]++ % lista.length], attesa = this.cfg.attesa[nome];
    this.annunciato = scena === 'attesa' ? nome : undefined;
    // Il tratto da suonare sta nell'indirizzo: così il browser si ferma da solo al secondo giusto.
    const audio = new Audio(`musica/${encodeURIComponent(nome)}${!attesa || scena === 'campagna' || scena === 'legati' ? '' : scena === 'attesa' ? `#t=0,${attesa}` : `#t=${attesa}`}`);
    audio.volume = 0;
    const d = this.cfg.dissolvenza;
    const v: Voce = { audio, nome, scena, quota: 0, su: true, sale: scena === 'attesa' ? Math.min(d, ENTRA) : seguito ? Math.min(d, STACCO) : d, cala: d, fine: scena === 'attesa' ? attesa : undefined };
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
      a.volume = Math.sqrt(v.quota) * (v.scena === 'campagna' ? this.cfg.volumeCampagna : this.cfg.volumeBattaglia);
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
