// Commander mode: a battle led by the legates, in the right column beside the map. Same
// choices as on the field; if it is war, the battle is played at once by the usual engine
// (src/battaglia) and its losses are then told in fifteen seconds, with one bar for each army
// and one for each kind of troops. The outcome is the same whether it is watched or skipped.

import { battagliaDiCampagna, cronaca, esitoCampagna, portoneSfondato, ritmo, type Schiera } from '../../battaglia/campagna';
import { fazione } from '../../battaglia/dati';
import { el, titoloEsito } from '../../battaglia/scontro';
import { canIntercept, maxSally } from '../../core/intercept';
import { foeCount } from '../../core/pacts';
import type { Movers } from '../../core/state';
import { PEDINE } from '../pedine';
import { empireName, foeWithArticle, provinceName, tribeName } from '../text';
import { TRIBES } from '../../data/foes';
import { abandonedText, lossesTable, muster, repairsNote, sallyText, showChoices, stillHere, type BattleSite, type CommandCallbacks } from './choicesPanel';

/** How long the battle is told, in milliseconds. */
const TOLD = 15_000;
/** The bars of an army blink when its morale is this low: below 25 it may rout at any moment, all of it together. */
const WAVERING = 35;
const TROOPS: Record<string, [string, keyof typeof PEDINE]> = {
  mob: ['Legioni mobili', 'mobili'], stat: ['Legioni statiche', 'statiche'], cav: ['Cavalleria', 'cavalleria'], aux: ['Ausiliari', 'ausiliari'],
};
const peopleName = (key: string) => (key === 'armenii' || key === 'persii' ? empireName(key) : tribeName(TRIBES.findIndex((t) => t.toLowerCase() === key)));

export interface LegateCallbacks extends CommandCallbacks {
  /** The pieces on the map fight, or stop. */
  clash(on: boolean): void;
  /** Set when the player leads: the panel only asks whether to meet the enemies in the open, then the field takes over. */
  led?: { field(sent: Movers): void; defend(): void };
}

/** Shows the battle the engine is waiting on; returns what stops it, leaving the game as it is. */
export function showLegateBattle(side: HTMLElement, cb: LegateCallbacks): () => void {
  const s = cb.state();
  const site: BattleSite = { province: s.province, year: s.year, seed: s.rngState };
  let stopped = false;
  /** Troops for a battle in the open, while that is still the question. */
  let sent: Movers | undefined = canIntercept(s, site.province) ? maxSally(s, site.province) : undefined;

  /** Last page: what happened, then on to the next battle. */
  const end = (title: string, ...content: (Node | string)[]) => {
    const go = el('button', { className: 'primary', textContent: 'Continua' });
    go.onclick = cb.done;
    side.replaceChildren(el('h2', { textContent: title }), ...content, go);
    go.focus({ preventScroll: true });
  };
  /** After an agreement: the choices left, with a line on top, or the last page when nobody is left to fight. */
  const goOn = (title: string, text: string) => {
    if (!stillHere(cb.state(), site)) return end(title, el('p', { textContent: text }));
    choices();
    side.querySelector('.testa')!.after(el('p', { className: 'notizia', role: 'status', textContent: text }));
  };
  const choices = () => showChoices(side, site, cb, {
    ...(sent ? { sally: { sent, stay() {
      sent = undefined;
      if (cb.led) cb.led.defend();
      else choices();
    } } } : {}),
    fight: () => (sent && cb.led ? cb.led.field(sent) : fight()),
    agreed(t) {
      if (t.kind === 'huns' && foeCount(cb.state().provinces[site.province], t.foe) > 0) return goOn('Unni assoldati', `Gli Unni hanno colpito ${foeWithArticle(t.foe)}. Chi resta combatte ancora.`);
      goOn('Accordo fatto', `Accordo fatto con ${foeWithArticle(t.foe)}.${t.kind === 'partition' ? ` La guarnigione si ritira in ${provinceName(t.to!)}.` : ''}`);
    },
    bribed: (foe, _coins, accepted) => goOn(accepted ? 'Generale corrotto' : 'Corruzione fallita', accepted
      ? `Accordo fatto con ${foeWithArticle(foe)}: per questo turno non combattono.`
      : `Il generale tiene il denaro: ${foeWithArticle(foe)} combattono.`),
    abandoned: (to, saved) => end(`${provinceName(site.province)} abbandonata`, el('p', { textContent: abandonedText(to, saved) })),
  });

  function fight(): void {
    const { before, prep } = muster(cb.state(), site, cb.strength, sent);
    const b = battagliaDiCampagna(before, site.seed, cb.strength, prep.scenario === 'conquista', !!sent), { schiere, quadri, morale } = cronaca(b), times = ritmo(quadri);
    const bar = (cls: string, name: string, color: string, total: number, icon?: string) => {
      const n = el('output'), fill = el('i');
      fill.style.setProperty('--c', color);
      const row = el('div', { className: cls }, el('p', {}, icon ? el('img', { src: icon, alt: '' }) : '', el('span', { textContent: name }), n), el('div', { className: 'morale' }, fill));
      return { row, set(alive: number) { n.textContent = `${alive}/${total}${cls === 'esercito' ? ' unità' : ''}`; fill.style.width = `${(100 * alive) / total}%`; row.classList.toggle('persa', !alive); } };
    };
    const armies = (['romani', 'nemici'] as const).map((lato) => {
      const mine = schiere.flatMap((x, i) => (x.lato === lato ? [{ x, i }] : []));
      const color = (x?: Schiera) => (lato === 'romani' ? '#d8463a' : fazione(x!.chi).colore);
      const all = bar('esercito', lato === 'romani' ? 'Romani' : 'Nemici', color(mine[0]?.x), mine.reduce((n, { x }) => n + x.iniziali, 0));
      const each = mine.map(({ x, i }) => {
        const [name, icon] = lato === 'romani' ? TROOPS[x.chi] : [peopleName(x.chi), x.chi as keyof typeof PEDINE];
        return { i, ...bar('reparto', name, color(x), x.iniziali, PEDINE[icon].src) };
      });
      return {
        lato,
        box: el('section', { className: 'schiera' }, all.row, ...each.map((e) => e.row)),
        set(alive: number[]) { all.set(each.reduce((n, e) => n + alive[e.i], 0)); each.forEach((e) => e.set(alive[e.i])); },
      };
    });
    const show = (i: number, over = false) => armies.forEach((a) => {
      a.set(quadri[i]);
      a.box.classList.toggle('vacilla', !over && morale[i][a.lato] <= WAVERING);
    });
    const skip = el('button', { textContent: 'Salta' });
    side.replaceChildren(el('h2', { textContent: `Battaglia in ${provinceName(site.province)}` }), ...armies.map((a) => a.box), skip);
    skip.focus({ preventScroll: true });
    cb.clash(true);
    let from: number | undefined;
    let shown = 0;
    const finish = () => {
      if (stopped) return;
      stopped = true;
      cb.clash(false);
      show(quadri.length - 1, true);
      const { dopo, esito } = esitoCampagna(b, before);
      let repairs = 0;
      if (!sent) repairs = cb.outcome(dopo, esito, portoneSfondato(b));
      else return end(`${provinceName(site.province)}: ${titoloEsito(b).toLowerCase()}`, el('p', { textContent: sallyText(esito, cb.intercepted(sent, dopo, esito)) }), ...armies.map((a) => a.box), lossesTable(before, dopo, 'In campo aperto'));
      end(`${provinceName(site.province)}: ${titoloEsito(b).toLowerCase()}`, ...(dopo.mob + dopo.stat ? [] : [el('p', { className: 'warn', textContent: 'La provincia non è più romana.' })]), ...(esito === 'won' ? [el('p', { textContent: 'I nemici superstiti lasciano la provincia.' })] : []), ...repairsNote(repairs), ...armies.map((a) => a.box), lossesTable(before, dopo));
    };
    const frame = (t: number) => {
      if (stopped || !side.isConnected) return;
      from ??= t;
      const k = (t - from) / TOLD;
      if (k >= 1) return finish();
      while (shown < quadri.length - 1 && times[shown + 1] <= k) shown++;
      show(shown);
      requestAnimationFrame(frame);
    };
    skip.onclick = finish;
    show(0);
    requestAnimationFrame(frame);
  }

  choices();
  return () => {
    stopped = true;
    cb.clash(false);
  };
}
