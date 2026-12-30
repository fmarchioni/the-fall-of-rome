// La scena del messaggero: l'esercito arriva, un cavaliere per popolo passa la porta e il
// comandante lo riceve. Solo messa in scena: prezzi ed effetti li decide src/core/diplomacy.ts.
import { Campo, precarica } from './campo';
import { COMANDANTE, fazione, messaggeroDi, type TipoId } from './dati';
import { campoPieno, el, liberaVista } from './scontro';
import { MURO_N, MURO_X, nuovaBattaglia, PASSO, PORTA_Y, POSTIERLA_X, type Omino, type Preparazione } from './sim';
import { Suoni } from './suoni';

export interface Ambasciata {
  /** Patto fatto: il messaggero (con le monete, se `denari` > 0) torna dai suoi e tutto il popolo se ne va. Gli altri restano. */
  congeda(popolo: string, denari: number): void;
  /** Trattativa fallita: il messaggero torna fra i suoi, che restano a combattere. */
  respingi(popolo: string): void;
  /** Il pannello a destra: ci mette le scelte chi chiama. */
  pannello: HTMLElement;
  /** La scena intera, e l'angolo in alto a destra della barra. */
  scena: HTMLElement;
  angolo: HTMLElement;
  /** Le parole in alto. */
  scrivi(testo: string): void;
  ferma(): void;
}

const MAX_MESSAGGERI = 3;
interface Viaggio { mete: { x: number; y: number }[]; v: number; guarda: number }

/** Mostra i due eserciti dentro `radice` e fa partire i messaggeri; si risolve subito, si può scegliere mentre arrivano. */
export async function mostraMessaggero(radice: HTMLElement, prep: Preparazione, provincia: string, popoli: string[]): Promise<Ambasciata> {
  const schiere = prep.schiere ?? [[prep.fazione, prep.nemici] as [string, number]];
  const mandati = popoli.slice(0, MAX_MESSAGGERI), altri: [TipoId, string][] = [[COMANDANTE, 'comandante'], ...mandati.map((p): [TipoId, string] => [messaggeroDi(p), p])];
  if (!radice.childElementCount) radice.replaceChildren(el('p', { textContent: 'Gli eserciti si avvicinano...' }));
  await precarica(schiere.map(([id]) => fazione(id)), provincia, altri);

  const b = nuovaBattaglia({ ...prep, limite: undefined }), forte = b.scenario === 'fortino', conquista = b.scenario === 'conquista', suoni = new Suoni();
  const corsia = b.scenario === 'campo' ? 360 : PORTA_Y, viaggi = new Map<Omino, Viaggio>();
  const nemici = b.omini.filter((o) => o.lato === 'nemici');
  // I Romani aprono un corridoio per il messaggero e il comandante.
  for (const o of b.omini) if (o.lato === 'romani' && Math.abs(o.y - corsia) < 42) o.y = corsia + (o.y < corsia ? -1 : 1) * (42 + Math.abs(o.y - corsia) * 0.3);
  // Nel fortino i barbari sono già al loro posto: arriva l'esercito romano.
  if (conquista) for (const o of b.omini.filter((q) => q.lato === 'romani')) { viaggi.set(o, { mete: [{ x: o.x, y: o.y }], v: 66, guarda: Math.PI }); o.x += 300; }
  else for (const o of nemici) {
    viaggi.set(o, { mete: [{ x: o.x, y: o.y }], v: 66, guarda: Math.PI });
    o.x += 300;
  }
  const attore = (tipo: TipoId, chi: string, lato: Omino['lato'], x: number, y: number): Omino => {
    const o: Omino = { ...b.omini[0], id: b.omini.length, tipo, fazione: chi, lato, x, y, slot: { x, y }, dir: (lato === 'romani') !== conquista ? 0 : Math.PI, sopra: undefined, da: 0, passi: 0 };
    b.omini.push(o);
    return o;
  };
  const casa = conquista ? { x: 1190, y: corsia } : forte ? { x: 268, y: corsia } : { x: 300, y: corsia };
  /** l'ariete sta davanti alla porta: i messaggeri gli passano di fianco */
  const pista = corsia + (forte ? 62 : 0);
  const comandante = mandati.length ? attore(COMANDANTE, 'comandante', 'romani', casa.x, casa.y) : undefined;
  const messaggeri = mandati.map((p, k) => {
    if (conquista) {
      const o = attore(messaggeroDi(p), p, 'nemici', 420 - k * 44, corsia);
      viaggi.set(o, { mete: [{ x: MURO_X + 60, y: corsia }, { x: 1080, y: corsia + (k - (mandati.length - 1) / 2) * 46 }], v: 128, guarda: 0 });
      return o;
    }
    const o = attore(messaggeroDi(p), p, 'nemici', 1400 + k * 60, pista + (k % 2 ? 26 : 0));
    const sosta = forte ? { x: 362 + k * 40, y: corsia } : { x: 780, y: corsia + (k - (mandati.length - 1) / 2) * 56 };
    viaggi.set(o, { mete: [{ x: (forte ? 980 : 1160) + k * 50, y: pista }, ...(forte ? [{ x: MURO_X + 60, y: corsia }] : []), sosta], v: 128, guarda: Math.PI });
    return o;
  });

  const testo = el('p', { className: 'didascalia', ariaLive: 'polite' } as Partial<HTMLParagraphElement>);
  const angolo = el('div', { className: 'nemico' }), pannello = el('aside', { className: 'pannello', ariaLabel: 'Trattative' });
  const barra = el('div', { className: 'barra' }, el('div'), testo, angolo);
  const { radice: scena, schermo } = campoPieno(barra, pannello), campo = new Campo(schermo, provincia, b.scenario);
  radice.replaceChildren(scena);

  let attiva = true, monete: { o: Omino; fino: number } | undefined;
  const attese: { quando: () => boolean; fatto: () => void }[] = [];
  const attendi = (quando: () => boolean) => new Promise<void>((fatto) => attese.push({ quando, fatto }));
  const fermi = (l: Omino[]) => () => l.every((o) => !viaggi.has(o));
  function avanza(): void {
    campo.vista.ricorda(b);
    b.t += PASSO;
    let alVarco = false;
    for (const [o, v] of viaggi) {
      const m = v.mete[0], dx = m.x - o.x, dy = m.y - o.y, d = Math.hypot(dx, dy), passo = v.v * PASSO;
      if (d <= passo) {
        o.x = m.x;
        o.y = m.y;
        v.mete.shift();
        if (!v.mete.length) { viaggi.delete(o); o.azione = 'fermo'; o.dir = v.guarda; }
      } else {
        o.x += (dx / d) * passo;
        o.y += (dy / d) * passo;
        o.dir = Math.atan2(dy, dx);
        o.azione = 'cammina';
      }
      if (messaggeri.includes(o) && Math.abs(o.x - MURO_X) < 130) alVarco = true;
    }
    if ((forte || conquista) && alVarco !== b.porta.aperta) b.porta.aperta = alVarco;
    if (monete && b.t < monete.fino) { if (Math.round(b.t / PASSO) % 3 === 0) campo.monete(b.t, monete.o.x, monete.o.y); } else monete = undefined;
    for (const a of attese.splice(0)) if (a.quando()) a.fatto(); else attese.push(a);
  }
  let prima = performance.now(), avanzo = 0;
  const quadro = (ora: number) => {
    if (!attiva || !schermo.isConnected) { attiva = false; return; }
    const dt = Math.max(0, Math.min(0.1, (ora - prima) / 1000));
    prima = ora;
    avanzo += dt;
    while (avanzo >= PASSO) { avanza(); avanzo -= PASSO; }
    liberaVista(campo, barra, undefined, pannello);
    campo.disegna(b, avanzo / PASSO, dt);
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);

  /** Chi è ancora in città, o ci sta arrivando, e aspetta una risposta. */
  const inAttesa = new Set(messaggeri);
  /** I messaggeri tornano davanti ai loro. */
  const rientro = (l: Omino[]) => {
    if (conquista) l.forEach((o, k) => viaggi.set(o, { mete: [{ x: MURO_X + 60, y: corsia }, { x: 400 - k * 44, y: corsia }], v: 165, guarda: 0 }));
    else l.forEach((o, k) => viaggi.set(o, { mete: [...(forte && o.x < MURO_X + 60 ? [{ x: MURO_X + 60, y: corsia }] : []), { x: (forte ? 1010 : 1160) + k * 50, y: pista }], v: 165, guarda: Math.PI }));
    return attendi(fermi(l));
  };
  const scrivi = (s: string) => { testo.textContent = s; };
  /** L'incontro in piazza; salta se nel frattempo si è già deciso con tutti. */
  async function incontro(): Promise<void> {
    if (!comandante) return scrivi('Gli eserciti sono di fronte.');
    scrivi(mandati.length > 1 ? 'I messaggeri vengono avanti.' : 'Un messaggero viene avanti.');
    suoni.corno([147, 196]);
    await attendi(() => fermi([...inAttesa])());
    if (!inAttesa.size) return;
    scrivi(inAttesa.size > 1 ? 'Il comandante va loro incontro.' : 'Il comandante gli va incontro.');
    viaggi.set(comandante, { mete: [conquista ? { x: 1140, y: corsia } : forte ? { x: 312, y: corsia } : { x: 705, y: corsia }], v: 70, guarda: conquista ? Math.PI : 0 });
  }
  void incontro();
  return {
    pannello,
    scena,
    angolo,
    scrivi,
    ferma: () => { attiva = false; },
    respingi(popolo) {
      const suoi = messaggeri.filter((o) => o.fazione === popolo);
      for (const o of suoi) inAttesa.delete(o);
      if (comandante && !inAttesa.size) viaggi.set(comandante, { mete: [casa], v: 70, guarda: conquista ? Math.PI : 0 });
      suoni.corno([147, 196]);
      void rientro(suoi);
    },
    congeda(popolo, denari) {
      const suoi = messaggeri.filter((o) => o.fazione === popolo), gente = nemici.filter((o) => o.fazione === popolo);
      for (const o of suoi) inAttesa.delete(o);
      void (async () => {
        if (denari > 0 && suoi[0]) {
          const mie = (monete = { o: suoi[0], fino: b.t + 1.5 });
          suoni.monete();
          await attendi(() => monete !== mie);
        }
        // Il comandante rientra solo quando non c'è più nessuno da ascoltare.
        if (comandante && !inAttesa.size) viaggi.set(comandante, { mete: [casa], v: 70, guarda: conquista ? Math.PI : 0 });
        suoni.corno([196, 147]);
        if (conquista) {
          // Lasciano il fortino dalla porta di fondo.
          for (const o of [...gente, ...suoi]) { if (o.sopra !== undefined) { o.sopra = undefined; o.x -= 34; } viaggi.set(o, { mete: [...(suoi.includes(o) ? [{ x: MURO_X + 60, y: corsia }, { x: 540, y: corsia }] : []), { x: POSTIERLA_X, y: MURO_N + 40 }, { x: POSTIERLA_X, y: MURO_N - 60 }, { x: POSTIERLA_X - 40, y: -900 }], v: 130, guarda: -Math.PI / 2 }); }
          return;
        }
        for (const o of gente) viaggi.set(o, { mete: [{ x: o.x + 1100, y: o.y }], v: 105, guarda: 0 });
        await rientro(suoi);
        for (const o of suoi) viaggi.set(o, { mete: [{ x: o.x + 1100, y: o.y }], v: 140, guarda: 0 });
      })();
    },
  };
}
