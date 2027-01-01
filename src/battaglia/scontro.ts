// La battaglia sullo schermo: campo, pulsanti degli ordini, riquadro finale. La usano la
// pagina di prova (main.ts) e la campagna in modalità comandante (src/ui/battle/commandBattle.ts).
import { cambiaSoldati, Campo, precarica, stileSoldati } from './campo';
import { fazione } from './dati';
import { attacca, batti, breccia, consiglio, dentro, faiTestuggine, manda, nuovaBattaglia, passo, PASSO, repartoDi, repartoDiTipo, separaLancieri, schieraArcieri, schieraFanti, testuggine, TESTUGGINE, type Battaglia, type Comando, type Formazione, type Mira, type Omino, type PostoArcieri, type Preparazione, type Reparto } from './sim';
import { musica } from '../musica';
import { Scontro, Suoni, Urto } from './suoni';
import type { Punto } from './vedute';

const suoni = new Suoni();

/** I reparti della pulsantiera, coi tasti 1-5, e che cosa fa un clic sul campo quando sono scelti. */
const REPARTI: [Reparto, string, string][] = [
  ['fanti', 'Fanti', 'cliccate un nemico per attaccarlo, il terreno per spostarvi'],
  ['tiratori', 'Arcieri', 'cliccate chi colpire, o il terreno per spostarli'],
  ['cavalieri', 'Cavalleria', 'cliccate un nemico per caricarlo: ai lati e alle spalle fa più male'],
  ['macchine', 'Catapulte', 'cliccate la porta, un tratto di mura o una torre'],
  ['lancieri', 'Lancieri', 'le legioni statiche: cliccate un nemico per attaccarlo, il terreno per spostarvi'],
];
const aPiedi = (r: Reparto | undefined) => r === 'fanti' || r === 'lancieri';
const FORMAZIONI: [Formazione, string, string][] = [['linea', 'Allarga la fila', 'se siete di più'], ['quadrato', 'Serra i ranghi', 'se siete di meno, o contro i cavalieri']];
const POSTI: [PostoArcieri, string, string][] = [['mura', 'Sulle mura', 'al riparo dei merli'], ['dietro', 'Dietro i fanti', 'protetti, tirano peggio'], ['lati', 'Ai lati', 'tirano meglio, ma scoperti']];
/** Com'è andata la salva. */
const SALVE: Record<string, string> = { perfetta: 'Testuggine perfetta!', coperti: 'Gli scudi reggono', tardi: 'Tardi: scudi ancora aperti!', scoperti: 'La salva va a segno!' };
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...figli: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...figli);
  return e;
}
/** Gli animi di un esercito, a parole. */
const animo = (c: Comando) => `${c.morale >= 60 ? 'saldi' : c.morale >= 40 ? 'incerti' : c.morale >= 25 ? 'vacillano' : 'stanno per cedere'}${c.coesione < 30 ? ', in disordine' : ''}`;
/** Titolo del riquadro finale. */
export function titoloEsito(b: Battaglia): string {
  if (b.esito === 'pari') return 'Cala la notte';
  if (b.scenario === 'campo') return b.esito === 'vittoria' ? 'Vittoria sul campo!' : 'I Romani sono in rotta';
  if (b.scenario === 'conquista') return b.esito === 'vittoria' ? 'Il fortino è preso!' : 'L’assalto è respinto';
  return b.esito === 'vittoria' ? 'La città resiste!' : 'La città è caduta';
}

/** L'opzione "Soldati originali": sì, i disegni di questo progetto; no, gli sprite di AoE. */
export function pulsanteSoldati(dopo = () => {}, b = el('button')): HTMLButtonElement {
  b.title = 'Sì: soldati disegnati per questo gioco. No: sprite di Age of Empires';
  const scrivi = () => { b.textContent = `Soldati originali: ${stileSoldati() === 'aoe' ? 'no' : 'sì'}`; };
  b.onclick = async () => { b.blur(); b.disabled = true; await cambiaSoldati(stileSoldati() === 'aoe' ? 'originali' : 'aoe'); b.disabled = false; scrivi(); dopo(); };
  scrivi();
  return b;
}

/** Il campo a tutto schermo; barre, ordini e pannelli ci stanno sopra. */
export function campoPieno(...sopra: Node[]): { radice: HTMLElement; schermo: HTMLCanvasElement } {
  const schermo = el('canvas', { className: 'schermo' });
  return { schermo, radice: el('div', { className: 'battaglia' }, schermo, ...sopra) };
}
/** Tiene la battaglia centrata nello spazio che barre e pannello lasciano libero. */
export function liberaVista(campo: Campo, su: HTMLElement, giu?: HTMLElement, destra?: HTMLElement): void {
  const d = destra?.isConnected && !destra.hidden ? destra.getBoundingClientRect() : undefined, basso = !!d && d.width > innerWidth * 0.7;
  campo.camera.margini = { su: su.offsetHeight, giu: basso ? d.height : giu?.offsetHeight ?? 0, sinistra: 0, destra: d && !basso ? d.width + 12 : 0 };
}

let ferma = () => {};
/** Interrompe la battaglia in corso, se c'è, senza esito. */
export const fermaScontro = () => ferma();

export interface OpzioniScontro {
  titolo(b: Battaglia): string;
  /** il pulsante in alto a destra: cambia forze, o lascia fare ai legati */
  comando: { testo: string; fai(b: Battaglia): void };
  /** contenuto in più nel riquadro finale, calcolato una volta sola */
  esito?(b: Battaglia): Node | undefined;
  azioni: { testo: string; fai(): void }[];
  /** la provincia, che dà terreno e sfondo (luoghi.ts); se manca, quella della fazione */
  luogo?: string;
  botRomani?: boolean;
  /** salta ai secondi indicati, per i controlli */
  prova?: number;
}

/** Gioca una battaglia dentro `radice`, fino al riquadro finale. */
export async function mostraScontro(radice: HTMLElement, prep: Preparazione, opz: OpzioniScontro): Promise<void> {
  ferma();
  let attiva = true;
  ferma = () => { attiva = false; };
  const f = fazione(prep.fazione), schiere = prep.schiere ?? [[prep.fazione, prep.nemici] as [string, number]];
  const nomeNemici = schiere.length > 2 ? 'Nemici' : schiere.map(([id]) => fazione(id).nome).join(' e ');
  if (!radice.childElementCount) radice.replaceChildren(el('p', { textContent: 'Gli eserciti si schierano...' }));
  const provincia = opz.luogo ?? f.luogo;
  await precarica(schiere.map(([id]) => fazione(id)), provincia);
  if (!attiva) return;
  const b: Battaglia = nuovaBattaglia(prep, { romani: !!opz.botRomani, nemici: true });
  if (!opz.botRomani) separaLancieri(b);
  while (b.t < (opz.prova ?? 0)) passo(b);

  const { radice: scena, schermo } = campoPieno(), campo = new Campo(schermo, provincia, b.scenario);
  const testaR = el('b'), testaN = el('b'), umoreR = el('small'), umoreN = el('small'), moraleR = el('i'), moraleN = el('i');
  moraleR.style.setProperty('--c', '#d8463a');
  moraleN.style.setProperty('--c', f.colore);
  let velocita = 1, pausa = false;
  /** Secondi che mancano all'inizio: intanto i nemici battono le armi sugli scudi, e niente si muove. */
  let prologo = b.t === 0 && !opz.botRomani ? musica.avvio : 0;
  const bPausa = el('button', { textContent: 'Pausa', title: 'Spazio' });
  const bVelocita = el('button', { textContent: '1x' });
  const bSuoni = el('button', { textContent: suoni.attivi ? 'Suoni: sì' : 'Suoni: no' });
  const bEsci = el('button', { textContent: opz.comando.testo });
  const mettiPausa = () => { pausa = !pausa; bPausa.textContent = pausa ? 'Riprendi' : 'Pausa'; };
  bPausa.onclick = mettiPausa;
  bVelocita.onclick = () => { velocita = velocita === 1 ? 2 : 1; bVelocita.textContent = `${velocita}x`; };
  bSuoni.onclick = () => { suoni.attivi = !suoni.attivi; bSuoni.textContent = suoni.attivi ? 'Suoni: sì' : 'Suoni: no'; };

  // La pulsantiera: si sceglie un reparto, poi si clicca sul campo. Sopra, i comandi del reparto scelto.
  const ha = (r: Reparto) => b.omini.some((o) => o.lato === 'romani' && repartoDi(b, o) === r);
  const quanti = (r: Reparto) => b.omini.reduce((s, o) => s + (o.lato === 'romani' && o.azione !== 'morto' && repartoDi(b, o) === r ? 1 : 0), 0);
  let scelto: Reparto | undefined, parla = '', parlaFino = 0;
  const righe = el('div', { className: 'riga comandi' }), reparti = el('div', { className: 'riga reparti' });
  const suggerimento = el('button', { className: 'consiglio', type: 'button' }), ordini = el('div', { className: 'ordini' }, suggerimento, righe, reparti);
  /** Una risposta breve al posto del consiglio: perché un ordine non si può dare. */
  const avvisa = (t: string) => { parla = t; parlaFino = performance.now() + 2600; aggiorna(); };
  const scegli = (r: Reparto | undefined) => { scelto = campo.scelto = r && quanti(r) ? r : undefined; aggiorna(); };
  const fatto = (ok: boolean, ...note: number[]) => { if (ok) { suoni.corno(note); parlaFino = 0; } aggiorna(); return ok; };
  const testuggineOra = () => { fatto(faiTestuggine(b, 'romani'), 131); };

  interface Tasto { b: HTMLButtonElement; nota: HTMLElement; barra: HTMLElement }
  const tasto = (riga: HTMLElement, chiave: string, nome: string, nota: string, fai: () => void): Tasto => {
    const n = el('small', { textContent: nota }), barra = el('i'), bt = el('button', { type: 'button' }, `${chiave} ${nome}`, n, barra);
    bt.onclick = () => { fai(); bt.blur(); };
    riga.append(bt);
    return { b: bt, nota: n, barra };
  };
  const tReparto = new Map<Reparto, Tasto>(), tFanti = new Map<Formazione, Tasto>(), tPosti = new Map<PostoArcieri, Tasto>();
  REPARTI.forEach(([r, nome], i) => { if (ha(r)) tReparto.set(r, tasto(reparti, String(i + 1), nome, '', () => scegli(scelto === r ? undefined : r))); });
  const tTest = ha('fanti') || ha('lancieri') ? tasto(reparti, 'T', 'Testuggine', 'contro le salve', testuggineOra) : undefined;
  tTest?.b.classList.add('testuggine');
  FORMAZIONI.forEach(([f, nome, nota], i) => tFanti.set(f, tasto(righe, 'QW'[i], nome, nota, () => fatto(schieraFanti(b, 'romani', f), 175))));
  POSTI.filter(([p]) => p !== 'mura' || b.difende === 'romani').forEach(([p, nome, nota], i) => tPosti.set(p, tasto(righe, 'QWE'[i], nome, nota, () => fatto(schieraArcieri(b, 'romani', p), 175))));

  /** Fa quello che il consiglio dice, o sceglie il reparto che deve muoversi. */
  suggerimento.onclick = () => {
    suggerimento.blur();
    if (prologo) return comincia();
    const c = consiglio(b);
    if (!c) return;
    if (c.fai === 'testuggine') testuggineOra();
    else if (c.fai === 'linea' || c.fai === 'quadrato') fatto(schieraFanti(b, 'romani', c.fai), 175);
    else if (c.fai === 'lati' || c.fai === 'dietro' || c.fai === 'mura') fatto(schieraArcieri(b, 'romani', c.fai), 175);
    else scegli(c.fai);
  };

  /** Che cosa farebbe un clic in quel punto: lo usano sia il clic sia la forma del puntatore, così dicono sempre la stessa cosa. */
  type Intento = { che: 'scegli'; r: Reparto } | { che: 'attacca'; id: number } | { che: 'batti'; mira: Mira } | { che: 'manda'; punto: Punto } | { che: 'no'; perche: string };
  const intento = (x: number, y: number): Intento => {
    const no = (perche: string): Intento => ({ che: 'no', perche });
    const { omino, quasi, opera, punto } = campo.sotto(b, x, y), nostro = omino?.lato === 'romani' ? omino : undefined;
    if (nostro && repartoDi(b, nostro) !== scelto) return { che: 'scegli', r: repartoDi(b, nostro) };
    if (!scelto) return no('Prima scegliete un reparto: un pulsante qui sotto, o un clic sui vostri');
    if (scelto === 'macchine') return opera ? { che: 'batti', mira: opera } : no('Le catapulte tirano alla porta, alle mura e alle torri');
    const gente = b.omini.filter((o) => o.lato === 'romani' && o.azione !== 'morto' && repartoDi(b, o) === scelto);
    const nemico: Omino | undefined = nostro ? undefined : omino ?? (opera || scelto === 'tiratori' ? undefined : quasi);
    if (nemico) {
      const chiuso = b.scenario === 'conquista' && scelto !== 'tiratori' && dentro(b, nemico.sopra === undefined ? nemico : { x: nemico.x - 40, y: nemico.y }) && !breccia(b);
      if (!chiuso) return { che: 'attacca', id: nemico.id };
      if (scelto === 'cavalieri' || opera?.che !== 'porta') return no('Sono chiusi dentro: prima aprite una breccia');
    }
    if (opera && b.scenario === 'conquista' && aPiedi(scelto)) return opera.che === 'porta' ? { che: 'batti', mira: opera } : no('A mano si batte solo la porta: per le mura ci sono le catapulte');
    if (b.scenario === 'conquista' && dentro(b, punto) && !breccia(b)) return no('Prima aprite una breccia');
    if (scelto === 'tiratori' && gente.every((o) => o.sopra !== undefined)) return no('Sono sulle mura: scelgono solo il bersaglio, o scendono con W ed E');
    return { che: 'manda', punto };
  };

  /** Punta e attacca. */
  campo.onClic = (x, y) => {
    if (b.esito) return;
    const i = intento(x, y);
    if (i.che === 'scegli') return scegli(i.r);
    if (i.che === 'no') return avvisa(i.perche);
    if (i.che === 'attacca') return void fatto(attacca(b, 'romani', scelto!, i.id), ...(scelto === 'cavalieri' ? [196, 247] : [147, 196]));
    if (i.che === 'batti') return void fatto(batti(b, 'romani', scelto!, i.mira), 147, ...(aPiedi(scelto) ? [196] : []));
    if (fatto(manda(b, 'romani', scelto!, i.punto.x, i.punto.y), 175)) campo.segna(i.punto);
  };
  /** Spada: si attacca. Bandiera: ci si va. A ogni quadro, perché anche a mano ferma gli omini passano sotto il puntatore. */
  const CURSORI = { scegli: 'scegli', attacca: 'spada', batti: 'spada', manda: 'bandiera', no: 'vietato' } as const;
  const puntatore = () => {
    const p = campo.puntatore, i = p && !b.esito && !opz.botRomani ? intento(p.x, p.y).che : undefined;
    campo.cursore(!i || (i === 'no' && !scelto) ? '' : CURSORI[i]);
  };

  function aggiorna(): void {
    const c = b.comandi.romani, n = b.comandi.nemici;
    if (scelto && !quanti(scelto)) scelto = campo.scelto = undefined;
    testaR.textContent = `Romani ${c.vivi}/${c.iniziali} unità`;
    testaN.textContent = `${nomeNemici} ${n.vivi}/${n.iniziali} unità`;
    umoreR.textContent = animo(c);
    umoreN.textContent = `${animo(n)} · ${n.formazione === 'linea' ? 'in linea' : 'in quadrato'}${b.scenario === 'campo' && b.omini.some((o) => o.lato === 'nemici' && o.azione !== 'morto' && repartoDiTipo(o.tipo) === 'tiratori') ? `, arcieri ${n.arcieri === 'lati' ? 'ai lati' : 'dietro'}` : ''}`;
    moraleR.style.width = `${(100 * c.vivi) / Math.max(1, c.iniziali)}%`;
    moraleN.style.width = `${(100 * n.vivi) / Math.max(1, n.iniziali)}%`;
    const cons = opz.botRomani || prologo ? undefined : consiglio(b), riordina = Math.max(0, c.riordinaFino - b.t);
    for (const [r, t] of tReparto) {
      const q = quanti(r);
      t.b.classList.toggle('scelto', scelto === r);
      t.b.setAttribute('aria-pressed', String(scelto === r));
      t.b.disabled = !q || !!b.esito;
      const o = c.ordini[r], nota = !q ? 'perduti' : `${q} · ${r === 'macchine' ? (o.che === 'opera' ? 'sul bersaglio scelto' : 'scelgono loro') : r === 'tiratori' ? (c.miraArcieri >= 0 ? 'mirano al bersaglio' : 'tirano a chi è vicino') : o.che === 'tieni' ? 'tengono il posto' : 'all’attacco'}`;
      if (t.nota.textContent !== nota) t.nota.textContent = nota;
      // Lampeggia anche il reparto che ha dentro il comando consigliato.
      const suo = cons && (cons.fai === r || (r === (quanti('fanti') ? 'fanti' : 'lancieri') && !aPiedi(scelto) && (cons.fai === 'linea' || cons.fai === 'quadrato')) || (r === 'tiratori' && scelto !== r && (cons.fai === 'lati' || cons.fai === 'dietro' || cons.fai === 'mura')));
      t.b.classList.toggle('acceso', !!suo && !(scelto === r && cons!.fai === r));
    }
    righe.hidden = !aPiedi(scelto) && scelto !== 'tiratori';
    for (const [k, t] of tFanti) { t.b.hidden = !aPiedi(scelto); t.b.disabled = !!b.esito || riordina > 0 || c.formazione === k; t.b.classList.toggle('scelto', c.formazione === k); t.b.classList.toggle('acceso', cons?.fai === k); t.barra.style.width = `${riordina * 25}%`; }
    for (const [k, t] of tPosti) { const qui = c.arcieri === k && c.arcieriSeguono; t.b.hidden = scelto !== 'tiratori'; t.b.disabled = !!b.esito || riordina > 0 || qui; t.b.classList.toggle('scelto', qui); t.b.classList.toggle('acceso', cons?.fai === k); t.barra.style.width = `${riordina * 25}%`; }
    if (tTest) {
      const attesa = Math.max(0, c.testugginePronta - b.t), ora = !!testuggine(b, 'romani');
      tTest.b.disabled = !!b.esito || attesa > 0 || !(quanti('fanti') + quanti('lancieri'));
      tTest.b.classList.toggle('scelto', ora);
      tTest.b.classList.toggle('acceso', cons?.fai === 'testuggine');
      tTest.barra.style.width = `${Math.min(100, attesa * 8)}%`;
    }
    const mio = REPARTI.find(([r]) => r === scelto), dice = performance.now() < parlaFino ? parla : prologo && !scelto ? 'Il nemico batte le armi sugli scudi... (Spazio: cominciate subito)' : cons ? cons.testo : mio ? `${mio[1]}: ${mio[2]}` : 'Scegliete un reparto, poi cliccate sul campo';
    if (suggerimento.textContent !== dice) suggerimento.textContent = dice;
    suggerimento.classList.toggle('acceso', !!cons && performance.now() >= parlaFino);
    suggerimento.hidden = !!b.esito || !!opz.botRomani;
    if (!prologo) suoni.ordina(b, cons, finito);
  }

  function finale(): void {
    const extra = opz.esito?.(b);
    const riga = (nome: string, lato: 'romani' | 'nemici') => {
      const c = b.comandi[lato];
      return el('tr', {}, el('td', { textContent: nome }), el('td', { textContent: String(c.iniziali) }), el('td', { textContent: String(c.iniziali - c.vivi) }), el('td', { textContent: String(c.vivi) }));
    };
    const azioni = opz.azioni.map((a, i) => {
      const bt = el('button', { className: i ? '' : 'primary', textContent: a.testo });
      bt.onclick = () => { ferma(); a.fai(); };
      return bt;
    });
    bEsci.hidden = bPausa.hidden = bVelocita.hidden = true;
    scena.append(el('div', { className: 'esito' }, el('div', {},
      el('h2', { textContent: opz.titolo(b) }),
      el('table', {}, el('tr', {}, ...['Unità', 'Schierate', 'Cadute', 'Superstiti'].map((t) => el('th', { textContent: t }))), riga('Romani', 'romani'), riga(nomeNemici, 'nemici')), extra ?? '',
      el('div', { className: 'azioni' }, ...azioni))));
    azioni[0]?.focus();
  }
  bEsci.onclick = () => { bEsci.blur(); if (!b.esito) opz.comando.fai(b); };

  const tasti = (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space') { e.preventDefault(); if (prologo) comincia(); else mettiPausa(); return; }
    const k = e.key.toUpperCase(), i = Number(k) - 1;
    if (e.key === 'Escape') return scegli(undefined);
    if (k === 'T') return void tTest?.b.click();
    if (REPARTI[i] && tReparto.has(REPARTI[i][0])) return scegli(REPARTI[i][0]);
    const q = 'QWE'.indexOf(k);
    if (q >= 0) [...(aPiedi(scelto) ? tFanti : scelto === 'tiratori' ? tPosti : new Map<string, Tasto>()).values()][q]?.b.click();
  };
  addEventListener('keydown', tasti);
  ferma = () => { attiva = false; removeEventListener('keydown', tasti); ferma = () => {}; };

  const barra = el('div', { className: 'barra scontro' },
      el('div', { className: 'eserciti' }, el('div', {}, testaR, umoreR, el('div', { className: 'morale' }, moraleR)), el('div', {}, testaN, umoreN, el('div', { className: 'morale' }, moraleN))),
      el('div', { className: 'comandi-tempo' }, bPausa, bVelocita, bSuoni, musica.pulsante(el('button')), pulsanteSoldati(), bEsci));
  // La salva in arrivo: il segno corre verso l'impatto; premere nel tratto d'oro dà la testuggine perfetta.
  const avvisoTesto = el('b'), avvisoSegno = el('i'), avvisoOro = el('u'), avviso = el('div', { className: 'salva', hidden: true }, avvisoTesto, el('div', {}, avvisoOro, avvisoSegno));
  let verdetto = '', verdettoFino = 0;
  const mostraSalva = () => {
    const s = b.salva, arriva = s && !s.esito && !b.esito, dopo = verdetto && b.t < verdettoFino;
    avviso.hidden = !arriva && !dopo;
    if (avviso.hidden) return;
    avviso.className = `salva ${arriva ? '' : verdetto}`;
    avvisoTesto.textContent = arriva ? (b.t < s.scocca ? 'Tendono gli archi!' : 'Frecce in arrivo!') : SALVE[verdetto];
    if (!arriva) return;
    const u = (t: number) => `${Math.min(100, Math.max(0, ((t - s.da) / (s.arriva - s.da)) * 100))}%`, tardi = s.arriva - TESTUGGINE.chiude;
    avvisoOro.style.left = u(tardi - TESTUGGINE.perfetta);
    avvisoOro.style.right = `calc(100% - ${u(tardi)})`;
    avvisoSegno.style.left = u(b.t);
  };
  scena.append(barra, ordini, ...(tTest ? [avviso] : []));
  radice.replaceChildren(scena);
  liberaVista(campo, barra, ordini);
  // Appiglio per le prove automatiche (tools e pagina di prova).
  if (opz.prova !== undefined) Object.assign(window, { __scontro: { b, campo, suoni } });
  /** Gli scudi tacciono, entra la musica e si combatte. */
  const comincia = () => { prologo = 0; campo.batte = undefined; musica.vai('battaglia'); suoni.corno(); aggiorna(); };
  if (prologo) { campo.batte = 0; musica.vai('avvio'); }
  else { musica.vai('battaglia'); suoni.corno(); }
  b.eventi.length = 0;
  let prima = performance.now(), avanzo = 0, pannelloA = 0, finito = false;
  const urto = new Urto(), scontro = new Scontro();
  suoni.quota = 1;
  const quadro = (ora: number) => {
    if (!attiva) return;
    // Dopo un rallentamento (scheda nascosta) non si recupera: la battaglia riprende da dov'era.
    const dt = pausa ? 0 : Math.max(0, Math.min(0.1, (ora - prima) / 1000)) * velocita;
    const attimo = Math.max(0, (ora - prima) / 1000);
    if (prologo) {
      // Il tempo vero, non quello della battaglia: la velocità 2x non c'entra col rumore.
      const q = pausa ? 0 : Math.min(0.1, attimo);
      campo.batte = (campo.batte ?? 0) + q;
      prologo = Math.max(0, prologo - q);
      if (!prologo) comincia();
    } else avanzo += dt;
    prima = ora;
    while (avanzo >= PASSO) { campo.vista.ricorda(b); passo(b); avanzo -= PASSO; }
    // Due secondi dopo l'ordine d'attacco la musica comincia a salire, e i rumori restano più bassi finché si combatte (nella pagina di prova).
    if (!prologo && scontro.nuovo(b, pausa ? 0 : Math.min(0.1, attimo), musica.ritardo)) musica.vai('picco');
    suoni.quota += (musica.rumori(!!b.esito) - suoni.quota) * (1 - Math.exp(-Math.min(0.1, attimo) / 1));
    musica.vela(finito || !!suoni.battuta());
    const eventi = b.eventi.splice(0);
    campo.effetti(b, eventi);
    suoni.eventi(eventi);
    if (urto.nuovo(eventi, b.t)) musica.spingi();
    suoni.segui(b, pausa || prologo > 0);
    for (const e of eventi) if (e.tipo === 'salva') { verdetto = e.arma!; verdettoFino = b.t + 1.8; }
    mostraSalva();
    campo.disegna(b, avanzo / PASSO, dt);
    puntatore();
    if (ora - pannelloA > 120) { pannelloA = ora; aggiorna(); liberaVista(campo, barra, ordini); }
    if (b.esito && !finito && b.t > b.fineA + 4) { finito = true; aggiorna(); finale(); }
    requestAnimationFrame(quadro);
  };
  aggiorna();
  requestAnimationFrame(quadro);
}
