import { describe, expect, it } from 'vitest';
import { nuovaBattaglia, passo, attacca, manda } from '../src/battaglia/sim';
import { alterna, Generale, livelli, Orda, Scontro, Urto, variaGrido, voceDi, URLA_ATTESA } from '../src/battaglia/suoni';

const nuova = (cav: number) => nuovaBattaglia({ scenario: 'campo', fazione: 'visigothi', nemici: 40, romani: { mob: 20, stat: 0, aux: 8, cav }, seme: 7 }, { romani: true, nemici: true });

describe('suoni continui della battaglia', () => {
  it('le urla partono a volume medio, arrivano al massimo nello scontro e tacciono alla fine', () => {
    const b = nuova(6);
    expect(livelli(b).urla).toBe(URLA_ATTESA);
    let urla = 0, marcia = 0, cavalli = 0;
    while (!b.esito && b.t < 300) {
      passo(b);
      const l = livelli(b);
      for (const v of Object.values(l)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
      urla = Math.max(urla, l.urla); marcia = Math.max(marcia, l.marcia); cavalli = Math.max(cavalli, l.cavalli);
    }
    expect(urla).toBe(1);
    expect(marcia).toBeGreaterThan(0.7);
    expect(cavalli).toBeGreaterThan(0.5);
    expect(livelli(b)).toEqual({ marcia: 0, cavalli: 0, urla: 0 });
  });

  it('ogni grido è diverso e resta dentro il file', () => {
    const l = Array.from({ length: 200 }, () => variaGrido());
    expect(new Set(l.map((v) => v.tono.toFixed(3))).size).toBeGreaterThan(50);
    for (const v of l) { expect(v.a).toBeLessThan(2); expect(v.a - v.da).toBeGreaterThan(0.5); expect(v.sfuma).toBeLessThan(v.a - v.da); expect(v.volume).toBeLessThanOrEqual(1); }
  });

  it('i colpi alternano tutti i file senza ripetersi di fila', () => {
    const visti = new Set<number>();
    for (let i = 0, k: number | undefined; i < 200; i++) { const n = alterna(3, k); expect(n).not.toBe(k); visti.add(n); k = n; }
    expect([...visti].sort()).toEqual([0, 1, 2]);
    expect(alterna(1, 0)).toBe(0);
  });

  it('chi sta fermo non marcia', () => {
    const b = nuova(6);
    for (const o of b.omini) o.azione = 'fermo';
    expect(livelli(b)).toMatchObject({ marcia: 0, cavalli: 0 });
  });
});

describe('la voce del generale', () => {
  it('ogni voce ha il suo file', () => {
    const file = Object.keys(import.meta.glob('../sounds/*.mp3', { query: '?url' }));
    for (const v of ['testuggine', 'allargate_la_linea', 'tenete_la_linea', 'cavalleria_all_attacco', 'lancieri_all_attacco', 'aprite_le_porte_annientateli', 'soldati_avanzate', 'breccia_entrate', 'rientrate_in_citta', 'stanno_cedendo', 'roma_ha_vinto']) expect(file).toContain(`../sounds/${v}.mp3`);
  });

  it('dice l’ordine che lampeggia, e non "all’attacco" a chi deve rientrare', () => {
    expect(voceDi({ testo: '', fai: 'linea' })).toBe('allargate_la_linea');
    expect(voceDi({ testo: '', fai: 'quadrato' })).toBe('tenete_la_linea');
    expect(voceDi({ testo: '', fai: 'lancieri', mossa: 'attacco' })).toBe('lancieri_all_attacco');
    expect(voceDi({ testo: '', fai: 'fanti', mossa: 'sortita' })).toBe('aprite_le_porte_annientateli');
    expect(voceDi({ testo: '', fai: 'fanti', mossa: 'attacco' })).toBe('soldati_avanzate');
    expect(voceDi({ testo: '', fai: 'fanti', mossa: 'breccia' })).toBe('breccia_entrate');
    expect(voceDi({ testo: '', fai: 'lancieri', mossa: 'rientro' })).toBe('rientrate_in_citta');
    expect(voceDi({ testo: 'fuori tiro', fai: 'fanti' })).toBeUndefined();
  });

  it('una battuta per volta, senza ripetersi di continuo; la salva e la vittoria non aspettano', () => {
    const b = nuova(6), g = new Generale(), cav = { testo: '', fai: 'cavalieri', mossa: 'attacco' } as const, test = { testo: '', fai: 'testuggine' } as const;
    b.t = 10;
    expect(g.prossima(b, cav, undefined)).toBe('cavalleria_all_attacco');
    expect(g.prossima(b, { testo: '', fai: 'linea' }, 'cavalleria_all_attacco')).toBeUndefined();
    expect(g.prossima(b, test, 'cavalleria_all_attacco')).toBe('testuggine');
    b.t = 15;
    expect(g.prossima(b, cav, undefined)).toBeUndefined();
    b.t = 40;
    expect(g.prossima(b, cav, undefined)).toBe('cavalleria_all_attacco');
    b.comandi.nemici.morale = 20;
    expect(g.prossima(b, undefined, undefined)).toBe('stanno_cedendo');
    expect(g.prossima(b, undefined, undefined)).toBeUndefined();
    b.esito = 'vittoria';
    expect(g.prossima(b, undefined, undefined)).toBeUndefined(); // prima del riquadro finale tace
    expect(g.prossima(b, undefined, 'stanno_cedendo', true)).toBe('roma_ha_vinto');
    expect(g.prossima(b, undefined, undefined, true)).toBeUndefined();
  });

  it('se Roma perde, tace', () => {
    const b = nuova(6);
    b.esito = 'sconfitta';
    expect(new Generale().prossima(b, undefined, undefined, true)).toBeUndefined();
  });
});

describe('assalto e carica', () => {
  it('l’orda urla mentre corre, tace quando metà è fermata, e riprende solo con un’altra ondata', () => {
    const o = new Orda();
    expect([0, 3, 18, 40, 44, 30, 21, 18, 10, 2, 9].map((n) => o.conta(n))).toEqual([false, false, true, true, true, true, false, false, false, false, true]);
    expect(Object.keys(import.meta.glob('../sounds/urlo_*.mp3', { query: '?url' }))).toHaveLength(5);
  });

  it('ogni carica della nostra cavalleria conta una volta sola', () => {
    const u = new Urto(), colpo = { tipo: 'mischia', x: 0, y: 0, chi: 'cavalry' } as const;
    expect(u.nuovo([{ ...colpo, chi: 'scout' }], 9)).toBe(false);
    expect([10, 11, 17, 20, 40].map((t) => u.nuovo([colpo], t))).toEqual([true, false, false, false, true]);
  });
});

describe('lo scontro', () => {
  it('si annuncia una volta sola, quando i due eserciti sono in mischia', () => {
    const b = nuova(6), s = new Scontro(), viste: number[] = [];
    while (!b.esito && b.t < 300) { passo(b); if (s.nuovo(b)) viste.push(b.t); }
    expect(viste).toHaveLength(1);
    expect(viste[0]).toBeGreaterThan(3);
  });

  it('parte anche se i fanti vengono mandati sul terreno accanto ai nemici, ma non per uno spostamento fra i nostri', () => {
    const b = nuovaBattaglia({ scenario: 'campo', fazione: 'visigothi', nemici: 40, romani: { mob: 20, stat: 0, aux: 8, cav: 6 }, seme: 7 }), s = new Scontro(), nemico = b.omini.find((o) => o.lato === 'nemici')!, nostro = b.omini.find((o) => o.lato === 'romani')!;
    manda(b, 'romani', 'fanti', nostro.x, nostro.y + 120);
    for (let t = 0; t < 3; t++) expect(s.nuovo(b, 1, 2)).toBe(false);
    manda(b, 'romani', 'fanti', nemico.x, nemico.y);
    expect(s.nuovo(b, 1, 2)).toBe(false);
    expect(s.nuovo(b, 1, 2)).toBe(true);
  });

  it('parte due secondi dopo il primo ordine d’attacco, prima dell’urto, anche se il reparto viene richiamato', () => {
    const b = nuovaBattaglia({ scenario: 'campo', fazione: 'visigothi', nemici: 40, romani: { mob: 20, stat: 0, aux: 8, cav: 6 }, seme: 7 }), s = new Scontro(), nemico = b.omini.find((o) => o.lato === 'nemici')!;
    attacca(b, 'romani', 'tiratori', nemico.id);
    for (let t = 0; t < 3; t += 0.1) expect(s.nuovo(b, 0.1, 2)).toBe(false); // gli arcieri non contano
    attacca(b, 'romani', 'fanti', nemico.id);
    expect(s.nuovo(b, 1, 2)).toBe(false);
    manda(b, 'romani', 'fanti', 400, 340);
    expect(s.nuovo(b, 1, 2)).toBe(true);
    expect(s.nuovo(b, 1, 2)).toBe(false);
  });

  it('a eserciti fermi non succede niente', () => {
    expect(new Scontro().nuovo(nuova(6))).toBe(false);
  });
});
