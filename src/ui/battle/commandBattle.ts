// Commander mode: the player fights the battle on the field (src/battaglia) and the
// forces left go back to the engine. The two armies face each other, a panel on the right
// offers battle or talks (choicesPanel.ts). A people that signs marches off and leaves the
// panel; the talks go on with the others. Then battle, losses; the engine is told as soon as
// the battle ends, so a reload cannot undo it.

import { affidaAiLegati, battagliaDiCampagna, esitoCampagna, portoneSfondato } from '../../battaglia/campagna';
import { mostraMessaggero } from '../../battaglia/messaggero';
import { el, mostraScontro, titoloEsito } from '../../battaglia/scontro';
import type { Battaglia } from '../../battaglia/sim';
import { bribesFor } from '../../core/diplomacy';
import { fieldFoes, foeCount } from '../../core/pacts';
import type { Movers } from '../../core/state';
import { PROVINCES } from '../../data/provinces';
import { foeWithArticle, provinceName } from '../text';
import { fieldOffers } from '../treaties';
import { abandonedText, factionOf, lossesTable, muster, repairsNote, sallyText, showChoices, stillHere, type BattleSite, type CommandCallbacks } from './choicesPanel';

/** True when the locally extracted graphics are there: the distributed build has none. */
export function commanderAvailable(): Promise<boolean> {
  return new Promise((done) => {
    const i = new Image();
    i.onload = () => done(true);
    i.onerror = () => done(false);
    i.src = 'aoe-locale/pretorio.png';
  });
}

/** A battle in the open against newcomers: the talks are over, straight to the field with the troops sent out. */
export function showInterceptBattle(root: HTMLElement, cb: CommandCallbacks, sent: Movers): void {
  const s = cb.state(), site: BattleSite = { province: s.province, year: s.year, seed: s.rngState }, now = muster(s, site, cb.strength, sent);
  root.innerHTML = '<div class="battle-screen" role="dialog" aria-modal="true" aria-label="Battaglia in campo aperto"><div class="cmd-field"></div></div>';
  root.hidden = false;
  void mostraScontro(root.querySelector<HTMLElement>('.cmd-field')!, now.prep, {
    titolo: titoloEsito,
    luogo: PROVINCES[site.province].name,
    comando: { testo: 'Affidati ai legati', fai: affidaAiLegati },
    esito(b) {
      const { dopo, esito } = esitoCampagna(b, now.before);
      const pursuit = cb.intercepted(sent, dopo, esito);
      return el('div', { className: 'dopo-sortita' }, el('p', { textContent: sallyText(esito, pursuit) }), lossesTable(now.before, dopo, 'In campo aperto'));
    },
    azioni: [{ testo: 'Continua', fai() {
      root.hidden = true;
      root.innerHTML = '';
      cb.done();
    } }],
  });
}

/** The battle the engine is waiting on. */
export function showCommandBattle(root: HTMLElement, cb: CommandCallbacks): void {
  const s = cb.state();
  const site: BattleSite = { province: s.province, year: s.year, seed: s.rngState };
  let now = muster(s, site, cb.strength);
  const place = PROVINCES[site.province].name;
  const talking = fieldFoes(s, site.province).filter((f) => fieldOffers(s, site.province, f).length + bribesFor(s, site.province, f).length > 0).map(factionOf);
  root.innerHTML = '<div class="battle-screen" role="dialog" aria-modal="true" aria-label="Battaglia"><div class="cmd-field"></div></div>';
  root.hidden = false;
  const field = root.querySelector<HTMLElement>('.cmd-field')!;
  const here = (): boolean => field.isConnected;

  const close = () => {
    root.hidden = true;
    root.innerHTML = '';
    cb.done();
  };
  /** Closing panel, for what does not end on the field. */
  const panel = (title: string, text: string, extra: Node | string = '') => {
    const go = el('button', { className: 'primary', textContent: 'Continua' });
    go.onclick = close;
    field.replaceChildren(el('div', { className: 'esito' }, el('div', {}, el('h2', { textContent: title }), el('p', { textContent: text }), extra, el('div', { className: 'azioni' }, go))));
    go.focus();
  };
  const settle = (b: Battaglia) => {
    const { dopo, esito } = esitoCampagna(b, now.before);
    const repairs = cb.outcome(dopo, esito, portoneSfondato(b));
    return el('div', {}, ...repairsNote(repairs), lossesTable(now.before, dopo));
  };

  const fight = () => void mostraScontro(field, now.prep, {
    titolo: titoloEsito,
    luogo: place,
    comando: { testo: 'Affidati ai legati', fai: affidaAiLegati },
    esito: settle,
    azioni: [{ testo: 'Continua', fai: close }],
  });

  void mostraMessaggero(field, now.prep, place, talking).then((embassy) => {
    if (!here()) return embassy.ferma();
    const side = embassy.pannello;
    embassy.angolo.innerHTML = '<button type="button" data-action="new-game">Nuova partita</button>';
    /** Runs a choice once: the scene stops, then what follows. */
    const leave = (then: () => void) => { embassy.ferma(); if (here()) then(); };

    /** After an agreement or a bribe: the panel as things stand now, and a small notice. */
    const notice = (label: string, ...content: (Node | string)[]) => {
      embassy.scrivi('');
      const goesOn = stillHere(cb.state(), site);
      if (goesOn) { now = muster(cb.state(), site, cb.strength); choices(); } else side.hidden = true;
      side.inert = true;
      const ok = el('button', { className: 'primary', textContent: 'Continua' });
      const box = el('div', { className: 'esito accordo', role: 'alertdialog', ariaLabel: label }, el('div', {}, ...content, ok));
      ok.onclick = () => {
        if (!goesOn) return leave(close);
        box.remove();
        side.inert = false;
        side.querySelector<HTMLButtonElement>('.primary')!.focus();
      };
      embassy.scena.append(box);
      ok.focus();
    };

    const choices = () => showChoices(side, site, cb, {
      fight: () => leave(fight),
      legates: () => leave(() => {
        const b = battagliaDiCampagna(now.before, site.seed, cb.strength, now.prep.scenario === 'conquista');
        affidaAiLegati(b);
        panel(titoloEsito(b), `${provinceName(site.province)}: hanno comandato i legati.`, settle(b));
      }),
      // A people has signed: it leaves the field and the panel, the others stay.
      agreed(t, price) {
        if (t.kind === 'huns' && foeCount(cb.state().provinces[site.province], t.foe) > 0) {
          // They are fewer, but still there.
          notice('Unni assoldati', el('p', { textContent: `Gli Unni hanno colpito ${foeWithArticle(t.foe)}. Chi resta è ancora in campo.` }));
          return;
        }
        embassy.congeda(factionOf(t.foe), price);
        notice('Accordo fatto', el('p', { textContent: `Accordo fatto con ${foeWithArticle(t.foe)}.` }),
          t.kind === 'partition' ? el('p', { textContent: `La guarnigione si ritira in ${provinceName(t.to!)}.` }) : '');
      },
      bribed(foe, coins, accepted) {
        if (accepted) embassy.congeda(factionOf(foe), coins);
        else embassy.respingi(factionOf(foe));
        notice(accepted ? 'Generale corrotto' : 'Corruzione fallita', el('p', { textContent: accepted
          ? `Accordo fatto con ${foeWithArticle(foe)}: per questo turno non combattono.`
          : `Il generale tiene il denaro: ${foeWithArticle(foe)} combattono.` }));
      },
      abandoned: (to, saved) => leave(() => panel(`${provinceName(site.province)} abbandonata`, abandonedText(to, saved))),
    });
    choices();
  });
}
