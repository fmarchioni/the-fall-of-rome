// Musica di sottofondo: tre scalette scritte in musica/musica.js.
// I cambi sono in dissolvenza: il brano che esce cala mentre l'altro sale. Campagna e guerra riprendono
// da dove erano, la battaglia ricomincia ogni volta. Un brano di battaglia può avere un'attesa: i primi secondi suonano
// mentre il giocatore decide, poi silenzio; quando si combatte si parte da lì. Senza file, o senza audio, il gioco è muto.

/**
 * `guerra`: la fase dei combattimenti, con le marce e le battaglie dei legati. `attesa` e `battaglia`: quelle che guida il
 * giocatore, prima (trattative) e durante lo scontro; usano la stessa scaletta. `preparazione`, `avvio`, `silenzio` e `picco`: solo nella pagina di prova.
 */
export type Scena = 'campagna' | 'guerra' | 'attesa' | 'battaglia' | 'preparazione' | 'avvio' | 'silenzio' | 'picco';

/** Le musiche della pagina di prova: mentre si compone l'esercito, mentre i nemici battono gli scudi (`avvio`), in battaglia, e dall'attacco (`picco`, che sale poco per volta); `silenzio` mentre si carica il campo. */
interface Prova { preparazione: string[]; battaglia: string[]; volumePreparazione: number; volumeBattaglia: number; esce: number; entra: number; picco: string[]; primaDelPicco: number; ritardoPicco: number; volumePicco: number; suoniPicco: number; spinta: number; spintaDura: number; sfumaPreparazione: number; partePicco: number; crescePicco: number; avvio: string[]; volumeAvvio: number; avvioDura: number; avvioSfuma: number }
interface Config { prova: Prova; campagna: string[]; guerra: string[]; battaglia: string[]; attesa: Record<string, number>; volumeCampagna: number; volumeGuerra: number; volumeBattaglia: number; dissolvenza: number }

/** Quota di volume (0-1) dopo `dt` secondi, verso l'obiettivo. */
export function sfuma(quota: number, su: boolean, dt: number, durata: number): number {
  const passo = durata > 0 ? dt / durata : 1;
  return su ? Math.min(1, quota + passo) : Math.max(0, quota - passo);
}

/** La salita del picco, da `parte` a 1 in `durata` secondi: di tanti decibel uguali ogni secondo, così l'orecchio non sente scatti. */
export const salita = (secondi: number, parte: number, durata: number): number => (secondi >= durata ? 1 : parte ** (1 - Math.max(0, secondi) / durata));

/** Legge la configurazione, tollerando voci mancanti o sbagliate. */
export function leggiConfig(c: unknown): Config {
  const o = (c ?? {}) as Record<string, unknown>;
  const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x !== '') : []);
  const numero = (v: unknown, base: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : base);
  const attesa = Object.fromEntries(Object.entries((o.attesa ?? {}) as Record<string, unknown>).filter((x): x is [string, number] => typeof x[1] === 'number' && Number.isFinite(x[1]) && x[1] > 0));
  const p = (o.prova ?? {}) as Record<string, unknown>;
  return {
    prova: { preparazione: lista(p.preparazione), battaglia: lista(p.battaglia), volumePreparazione: numero(p.volumePreparazione, 0.5, 1), volumeBattaglia: numero(p.volumeBattaglia, 0.35, 1), esce: numero(p.esce, 6, 15), entra: numero(p.entra, 4, 15), picco: lista(p.picco), primaDelPicco: numero(p.primaDelPicco, 0, 3600), ritardoPicco: numero(p.ritardoPicco, 2, 30), volumePicco: numero(p.volumePicco, 0.7, 1), suoniPicco: numero(p.suoniPicco, 0.7, 1), spinta: Math.max(1, numero(p.spinta, 1, 5)), spintaDura: numero(p.spintaDura, 5, 60), sfumaPreparazione: numero(p.sfumaPreparazione, 1.8, 15), partePicco: Math.max(0.01, numero(p.partePicco, 0.3, 1)), crescePicco: numero(p.crescePicco, 10, 60), avvio: lista(p.avvio), volumeAvvio: numero(p.volumeAvvio, 0.7, 1), avvioDura: numero(p.avvioDura, 6, 60), avvioSfuma: numero(p.avvioSfuma, 2, 15) },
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
/** Al picco i due brani si incrociano in tanto, allo stesso volume; poi, mentre il generale parla, la musica scende a questa quota. */
const TAGLIO = 1.2, SOTTO = 0.75;

const CHIAVE = 'fall-of-rome-musica';
const BATTITO = 50;

class Musica {
  private cfg = leggiConfig((globalThis as { MUSICA?: unknown }).MUSICA);
  /** I brani che suonano o stanno sfumando; al massimo uno per scena resta in pausa. */
  private voci: Voce[] = [];
  private indice = { campagna: 0, guerra: 0, battaglia: 0, preparazione: 0, avvio: 0, silenzio: 0, picco: 0 };
  /** Il brano di cui si è sentita l'attesa: è quello che continua se si combatte. */
  private annunciato?: string;
  /** Secondi di salita del prossimo brano, se non sono i soliti. */
  private salita?: number;
  /** I brani che devono partire all'istante, già caricati. */
  private pronti = new Map<string, HTMLAudioElement>();
  private provando = false;
  private sotto = false;
  private velo = 1;
  private spintaFino = 0;
  /** secondi passati dall'inizio del picco */
  private daPicco = 0;
  private forza = 1;
  private rotti = new Set<string>();
  private scena?: Scena;
  private timer = 0;
  private prima = 0;
  attiva = true;

  constructor() {
    try { this.attiva = localStorage.getItem(CHIAVE) !== 'no'; } catch { /* preferenza facoltativa */ }
  }
  /** La pagina di prova ha le sue musiche: quella di battaglia prende il posto di quella del gioco. */
  inProva(): void {
    this.provando = true;
    const { battaglia, volumeBattaglia } = this.cfg.prova;
    if (battaglia.length) this.cfg = { ...this.cfg, battaglia, volumeBattaglia, attesa: {} };
  }
  /** C'è almeno un brano da suonare. */
  get presente(): boolean { return this.cfg.campagna.length + this.cfg.guerra.length + this.cfg.battaglia.length > 0; }

  /** Cambia scena; se è già quella, il brano continua. */
  vai(scena: Scena): void {
    // Senza un brano con l'attesa, mentre si decide resta la musica di guerra.
    if (scena === 'attesa' && !this.scaletta('attesa').length) scena = 'guerra';
    if (scena === 'preparazione' && !this.scaletta('preparazione').length) scena = 'campagna';
    if (scena === this.scena || ((scena === 'picco' || scena === 'silenzio') && !this.scaletta('picco').length)) return;
    this.salita = scena === 'picco' ? TAGLIO : scena === 'avvio' ? 0 : (this.scena === 'preparazione' || this.scena === 'avvio') && scena === 'battaglia' ? this.cfg.prova.entra : undefined;
    for (const v of this.voci) if (v.scena !== 'campagna' && v.scena !== 'guerra') {
      v.via = true;
      v.cala = scena === 'picco' ? TAGLIO : scena === 'silenzio' ? this.cfg.prova.sfumaPreparazione : v.scena === 'preparazione' && scena === 'battaglia' ? this.cfg.prova.esce : v.scena === 'avvio' ? this.cfg.prova.avvioSfuma : v.scena === 'attesa' && scena === 'battaglia' ? STACCO : this.cfg.dissolvenza;
    }
    this.scena = scena;
    if (scena === 'picco') this.daPicco = this.spintaFino = 0;
    this.avvia();
    if (scena === 'avvio') this.passo(); // già forte dal primo istante
    for (const nome of [this.scaletta('avvio')[0], this.scaletta('picco')[0]]) if (nome && !this.pronti.has(nome)) {
      const a = new Audio(`musica/${encodeURIComponent(nome)}`);
      a.preload = 'auto';
      this.pronti.set(nome, a);
    }
  }

  /** Secondi in cui i nemici battono gli scudi prima di cominciare; 0 se non c'è il rumore, o a musica spenta. */
  get avvio(): number { return this.attiva && this.scaletta('avvio').length ? this.cfg.prova.avvioDura : 0; }
  /** Secondi fra l'ordine d'attacco e l'inizio del picco. */
  get ritardo(): number { return this.cfg.prova.ritardoPicco; }
  /** La musica del picco sta ancora salendo. */
  private get sale(): boolean { return this.scena === 'picco' && this.daPicco < this.cfg.prova.crescePicco; }
  /** Quanto devono restare forti i rumori della battaglia: un po' meno da quando la musica sale fino alla fine dello scontro. */
  rumori(finito: boolean): number { return this.attiva && this.scena === 'picco' && !finito ? this.cfg.prova.suoniPicco : 1; }
  /** Al picco, finita la salita: la musica si fa da parte mentre qualcuno parla. */
  vela(si: boolean): void { this.sotto = si; }
  /** La cavalleria urta: la musica di battaglia sale per qualche secondo, poi torna com'era. Non mentre sta già salendo da sé. */
  spingi(): void { if (this.provando && this.scena === 'picco' && !this.sale) this.spintaFino = performance.now() + this.cfg.prova.spintaDura * 1000; }

  private scaletta(scena: Scena): string[] {
    if (scena === 'silenzio') return [];
    const buoni = (scena === 'picco' || scena === 'avvio' ? (this.provando ? this.cfg.prova[scena] : []) : scena === 'preparazione' ? this.cfg.prova.preparazione : this.cfg[scena === 'attesa' ? 'battaglia' : scena]).filter((f) => !this.rotti.has(f));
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
    const audio = this.pronti.get(nome) || new Audio(`musica/${encodeURIComponent(nome)}${tratto}`);
    this.pronti.delete(nome);
    audio.volume = 0;
    const v: Voce = { audio, nome, scena, quota: 0, su: true, sale: scena === 'attesa' ? Math.min(d, ENTRA) : scena === 'battaglia' && attesa ? Math.min(d, STACCO) : this.salita ?? d, cala: d, fine: scena === 'attesa' ? attesa : undefined };
    this.salita = undefined;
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
    if (this.scena === 'picco' && this.voci.some((v) => v.scena === 'picco' && !v.audio.paused)) this.daPicco += dt;
    const spinge = ora < this.spintaFino && (this.scena === 'battaglia' || this.scena === 'picco');
    this.forza += ((spinge ? this.cfg.prova.spinta : 1) - this.forza) * (1 - Math.exp(-dt / (spinge ? 0.7 : 1)));
    this.velo += ((this.sotto && !spinge && !this.sale ? SOTTO : 1) - this.velo) * (1 - Math.exp(-dt / 0.2));
    for (const v of [...this.voci]) {
      const a = v.audio;
      if (v.fine && !v.finita && a.currentTime >= v.fine - 0.02) { v.finita = true; a.pause(); }
      if (v.su && a.paused && !a.ended) continue; // aspetta il primo clic
      // Verso la fine del brano entra il successivo.
      const capo = v.scena === 'battaglia' && this.cfg.prova.primaDelPicco && this.scaletta('picco').length ? this.cfg.prova.primaDelPicco : Infinity;
      const resta = Math.min(a.duration, capo) - a.currentTime;
      if (v.su && !v.fine && (a.ended || (Number.isFinite(resta) && resta <= d))) { v.su = false; this.prossimo(v.scena); }
      v.quota = sfuma(v.quota, v.su, dt, v.su ? v.sale : v.cala);
      // Radice: a metà dissolvenza la somma dei due brani suona piena, senza un buco.
      a.volume = Math.min(1, Math.sqrt(v.quota) * (v.scena === 'battaglia' || v.scena === 'picco' ? this.forza : 1) * { campagna: this.cfg.volumeCampagna, guerra: this.cfg.volumeGuerra, attesa: this.cfg.volumeBattaglia, battaglia: this.cfg.volumeBattaglia, preparazione: this.cfg.prova.volumePreparazione, avvio: this.cfg.prova.volumeAvvio, silenzio: 0, picco: this.cfg.prova.volumePicco * this.velo * salita(this.daPicco, this.cfg.prova.partePicco, this.cfg.prova.crescePicco) }[v.scena]);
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
