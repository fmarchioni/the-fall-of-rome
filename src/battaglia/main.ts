// Pagina di prova delle battaglie: si scelgono le forze, poi si combatte (scontro.ts).
import { Campo, vestiRomani } from './campo';
import { componi, FAZIONI, fazione, ROMANI, tipo, type Romano, type TipoId } from './dati';
import { LUOGHI } from './luoghi';
import { musica } from '../musica';
import { el, fermaScontro, mostraScontro, pulsanteSoldati, titoloEsito } from './scontro';
import { catapulteDi, type Preparazione, type Scenario } from './sim';

const app = document.getElementById('app')!;
const maxNemici = () => (prep.scenario === 'conquista' ? 70 : 120);
const MAX: Record<Romano, number> = { mob: 40, stat: 30, aux: 30, cav: 16 };
const NOMI: Record<Romano, string> = { mob: 'Legioni mobili', stat: 'Legioni statiche', aux: 'Ausiliari', cav: 'Cavalleria' };
const RUOLO: Record<Romano, string> = { mob: 'possono uscire', stat: 'tengono le mura', aux: 'arcieri sulle mura', cav: 'esce dalla porta nord' };
const RUOLO_CONQUISTA: Record<Romano, string> = { mob: 'entrano dalla breccia', stat: 'non lasciano le loro città', aux: 'tirano sulle mura e oltre', cav: 'carica nella breccia' };
const RUOLO_CAMPO: Record<Romano, string> = { mob: 'spade', stat: 'lance, forti contro i cavalieri', aux: 'tirano con l\'arco', cav: 'sulle ali' };

const parametri = new URLSearchParams(location.search);
const numero = (k: string, d: number) => { const v = Number(parametri.get(k)); return parametri.has(k) && Number.isFinite(v) ? v : d; };
const SCENARI: Record<Scenario, [string, string]> = {
  fortino: ['Assedio alla città', 'mura, torri e macchine'],
  conquista: ['Conquista città', 'il fortino dei barbari, con le catapulte'],
  campo: ['Campo aperto', 'due eserciti, nessun riparo'],
};
/** Chi sta nel fortino ha le mura dalla sua: ne bastano meno. */
const proposti = () => Math.round((prep.scenario === 'conquista' ? 0.5 : 1) * fazione(prep.fazione)[prep.scenario === 'fortino' ? 'proposti' : 'propostiCampo']);
const prep: Preparazione = {
  scenario: (['campo', 'conquista'] as const).find((k) => k === parametri.get('scenario')) ?? 'fortino',
  fazione: fazione(parametri.get('fazione') ?? 'visigothi').id,
  nemici: 0,
  romani: { mob: numero('mob', 14), stat: numero('stat', 10), aux: numero('aux', 12), cav: numero('cav', 6) },
  seme: 1,
};
prep.nemici = numero('nemici', proposti());

/** La provincia scelta; vuota: quella della fazione. */
let provincia = parametri.get('luogo')?.toUpperCase() ?? '';
/** Ridisegnano i ritratti dei Romani: lo scudo cambia col luogo. */
let ritratti: (() => void)[] = [];
const nomeLuogo = (p: string) => p[0] + p.slice(1).toLowerCase();

const tela = (w: number, h: number) => el('canvas', { width: w, height: h });

function campoNumero(nome: string, nota: string, max: number, valore: number, ritratto: [TipoId, string] | undefined, cambia: (n: number) => void): HTMLElement {
  const barra = el('input', { type: 'range', min: '0', max: String(max), value: String(valore), ariaLabel: nome });
  const casella = el('input', { type: 'number', min: '0', max: String(max), value: String(valore), ariaLabel: nome });
  const metti = (v: string) => {
    const n = Math.min(max, Math.max(0, Math.round(Number(v) || 0)));
    barra.value = String(n);
    if (casella.value !== '' || document.activeElement !== casella) casella.value = String(n);
    cambia(n);
  };
  barra.oninput = () => metti(barra.value);
  casella.oninput = () => metti(casella.value);
  const figura = tela(56, 56);
  if (ritratto) ritratti.push(() => Campo.ritratto(figura, ...ritratto));
  return el('div', { className: 'forza' }, figura, el('label', {}, nome, el('small', { className: 'na' }, ` ${nota}`)), casella, barra);
}

/** Alla conquista non vanno le legioni statiche. */
const schierati = (): Preparazione => (prep.scenario === 'conquista' ? { ...prep, romani: { ...prep.romani, stat: 0 } } : prep);

function preparazione(): void {
  ritratti = [];
  const catapulte = prep.scenario === 'conquista' ? el('p', { className: 'na' }) : undefined;
  const truppe = el('div', { className: 'truppe' }), errore = el('span', { className: 'errore' });
  const via = el('button', { className: 'primary', textContent: 'Alle armi!' });
  const aggiorna = () => {
    const f = fazione(prep.fazione);
    truppe.replaceChildren(...componi(f, prep.nemici).map(([id, n]) => {
      const figura = tela(100, 84);
      Campo.ritratto(figura, id, f.id);
      return el('div', {}, figura, el('br'), `${n} ${tipo(id).nome}`);
    }));
    const romani = Object.values(schierati().romani).reduce((s, n) => s + n, 0);
    errore.textContent = !romani ? 'Servono dei Romani.' : !prep.nemici ? 'Servono dei nemici.' : '';
    if (catapulte) catapulte.textContent = `Catapulte: ${romani ? catapulteDi(schierati().romani) : 0} (due da 26 soldati in su)`;
    via.disabled = !!errore.textContent;
  };
  const posto = el('div');
  const luoghi = el('select', { ariaLabel: 'Dove si combatte' });
  const disegnaLuoghi = () => {
    luoghi.replaceChildren(el('option', { value: '', textContent: `la terra dei nemici (${nomeLuogo(fazione(prep.fazione).luogo)})` }), ...Object.keys(LUOGHI).sort().map((p) => el('option', { value: p, textContent: nomeLuogo(p) })));
    luoghi.value = provincia in LUOGHI ? provincia : '';
  };
  const vesti = () => { vestiRomani(provincia in LUOGHI ? provincia : fazione(prep.fazione).luogo); ritratti.forEach((f) => f()); };
  luoghi.onchange = () => { provincia = luoghi.value; vesti(); };
  const disegnaNemici = () => {
    posto.replaceChildren(campoNumero(prep.scenario === 'conquista' ? 'Difensori' : 'Attaccanti', `(proposti: ${proposti()})`, maxNemici(), prep.nemici, undefined, (n) => { prep.nemici = n; aggiorna(); }));
  };
  const fazioni = el('div', { className: 'fazioni' }, ...FAZIONI.map((f) => {
    const b = el('button', { textContent: f.nome, ariaPressed: String(f.id === prep.fazione) });
    b.style.setProperty('--c', f.colore);
    b.onclick = () => {
      prep.fazione = f.id;
      prep.nemici = proposti();
      fazioni.querySelectorAll('button').forEach((x) => { x.ariaPressed = String(x === b); });
      disegnaNemici();
      disegnaLuoghi();
      vesti();
      aggiorna();
    };
    return b;
  }));
  const scenari = el('div', { className: 'scenari' }, ...(Object.keys(SCENARI) as Scenario[]).map((k) => {
    const b = el('button', { ariaPressed: String(k === prep.scenario) }, SCENARI[k][0], el('small', { textContent: SCENARI[k][1] }));
    b.onclick = () => { prep.scenario = k; prep.nemici = proposti(); preparazione(); };
    return b;
  }));
  via.onclick = () => { prep.seme = (Math.random() * 2 ** 31) | 0; battaglia(); };
  disegnaNemici();
  disegnaLuoghi();
  aggiorna();
  app.replaceChildren(
    el('div', { className: 'testata' }, el('h1', { textContent: 'Battaglie' }), scenari),
    el('div', { className: 'prep' },
      el('section', {}, el('h2', { textContent: { campo: 'I nemici (bot)', fortino: 'Gli assedianti (bot)', conquista: 'I difensori del fortino (bot)' }[prep.scenario] }), fazioni, truppe, posto, el('div', { className: 'scelta-luogo' }, el('label', {}, 'Dove si combatte: ', luoghi))),
      el('section', {}, el('h2', { textContent: { campo: 'I Romani (tu)', fortino: 'I difensori romani (tu)', conquista: 'I Romani all’assalto (tu)' }[prep.scenario] }),
        ...(Object.keys(ROMANI) as Romano[]).filter((k) => k !== 'stat' || prep.scenario !== 'conquista').map((k) => campoNumero(NOMI[k], { campo: RUOLO_CAMPO, fortino: RUOLO, conquista: RUOLO_CONQUISTA }[prep.scenario][k], MAX[k], prep.romani[k], [ROMANI[k], 'romani'], (n) => { prep.romani[k] = n; aggiorna(); })),
        catapulte ?? '',
        el('div', { className: 'via' }, via, pulsanteSoldati(preparazione), musica.pulsante(el('button')), errore))),
  );
  vesti();
  musica.vai('preparazione');
}

function battaglia(): void {
  musica.vai(musica.avvio ? 'silenzio' : 'battaglia'); // subito, al clic: il campo arriva appena caricato
  const ancora = () => { prep.seme = (Math.random() * 2 ** 31) | 0; battaglia(); };
  const cambia = () => { fermaScontro(); preparazione(); };
  // ?via&bot&prova=20: salta ai 20 secondi, per i controlli
  void mostraScontro(app, schierati(), {
    titolo: titoloEsito, comando: { testo: 'Cambia forze', fai: cambia }, botRomani: parametri.has('bot'), luogo: provincia in LUOGHI ? provincia : undefined, prova: numero('prova', 0),
    azioni: [{ testo: 'Di nuovo', fai: ancora }, { testo: 'Cambia forze', fai: cambia }],
  });
}

musica.inProva();
if (parametri.has('prova')) Object.assign(window, { __musica: musica });
if (parametri.has('via')) battaglia();
else preparazione();
