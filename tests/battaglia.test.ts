import { Vista } from '../src/battaglia/vista';
import { describe, expect, it } from 'vitest';
import { componi, FAZIONI } from '../src/battaglia/dati';
import { attacca, batti, breccia, catapulteDi, colpisciOpera, consiglio, contromossa, coperto, dentro, eMacchina, faiTestuggine, manda, MURO_X, nuovaBattaglia, passo, PORTA_HP, probabilitaRotta, rapporto, repartoDiTipo, schema, schieraArcieri, schieraFanti, tattico, testuggine, type Battaglia, type Preparazione } from '../src/battaglia/sim';

const prep = (p: Partial<Preparazione> = {}): Preparazione => ({ scenario: 'fortino', fazione: 'visigothi', nemici: 40, romani: { mob: 10, stat: 8, aux: 8, cav: 4 }, seme: 7, ...p });
const avanti = (b: Battaglia, s: number, ogni?: () => void) => { for (const fine = b.t + s; b.t < fine;) { passo(b); ogni?.(); } return b; };

describe('demo assedio', () => {
  it('compone le truppe col totale esatto', () => {
    for (const f of FAZIONI) for (const n of [1, 7, 40, 120]) expect(componi(f, n).reduce((s, [, k]) => s + k, 0)).toBe(n);
  });

  it('a parità di seme e di ordini la battaglia è identica', () => {
    const gioca = () => { const b = nuovaBattaglia(prep()); avanti(b, 5); schieraFanti(b, 'romani', 'quadrato'); return avanti(b, 25); };
    expect(JSON.stringify(gioca())).toBe(JSON.stringify(gioca()));
  });

  it('nessun nemico entra in città finché mura e porta reggono', () => {
    const b = nuovaBattaglia(prep());
    avanti(b, 60, () => {
      if (!breccia(b) && !b.porta.aperta && !b.esito) for (const o of b.omini) if (o.lato === 'nemici' && o.azione !== 'morto') expect(dentro(b, o)).toBe(false);
    });
    expect(b.porta.hp).toBeLessThan(PORTA_HP);
  });

  it('la battaglia finisce sempre, e i conti dei vivi tornano', () => {
    for (const f of ['scoti', 'hunni', 'persii']) {
      const b = nuovaBattaglia(prep({ fazione: f }), { romani: true, nemici: true });
      while (!b.esito && b.t < 300) passo(b);
      expect(b.esito).toBeDefined();
      for (const l of ['romani', 'nemici'] as const) expect(b.comandi[l].vivi).toBe(b.omini.filter((o) => o.lato === l && !eMacchina(o) && o.azione !== 'morto').length);
    }
  });

  it('le macchine sfondano: ogni popolo apre una breccia, e non contano fra i soldati', () => {
    for (const f of FAZIONI) {
      const b = nuovaBattaglia(prep({ fazione: f.id, nemici: 60 }));
      expect(b.omini.some(eMacchina)).toBe(true);
      expect(b.comandi.nemici.iniziali).toBe(60);
      while (!b.esito && !breccia(b) && b.t < 200) passo(b);
      expect(breccia(b), f.id).toBe(true);
    }
  });

  it('l’arciere della torre tira finché la torre è in piedi, e solo allora', () => {
    const b = nuovaBattaglia(prep());
    const tiri = (s: number) => { let ultimo = b.torri[2].tiraDa, n = 0; avanti(b, s, () => { if (b.torri[2].tiraDa !== ultimo) { ultimo = b.torri[2].tiraDa; n++; } }); return n; };
    const vieneSotto = () => { const o = b.omini.find((k) => k.lato === 'nemici' && k.azione !== 'morto' && repartoDiTipo(k.tipo) === 'fanti')!; o.x = MURO_X + 200; o.y = 300; };
    avanti(b, 22);
    vieneSotto();
    expect(tiri(6)).toBeGreaterThan(0);
    const vivi = b.comandi.romani.vivi, morti = b.omini.filter((o) => o.azione === 'morto').length;
    colpisciOpera(b, { che: 'torre', k: 2 }, 1e5);
    expect(b.torri[2].giuA).toBeDefined();
    // Non è un soldato dell'esercito: le perdite non cambiano.
    expect(b.comandi.romani.vivi).toBe(vivi);
    expect(b.omini.filter((o) => o.azione === 'morto').length).toBe(morti);
    vieneSotto();
    expect(tiri(6)).toBe(0);
  });

  it('i fanti barbari aspettano la breccia fuori tiro, e ogni tanto una squadra corre alla porta', () => {
    let squadre = 0, colpi = 0;
    for (let seme = 1; seme <= 4; seme++) {
      const b = nuovaBattaglia(prep({ seme, nemici: 60 }));
      let prima = b.squadra, esposti = 0, tutti = 0;
      while (!b.esito && !breccia(b) && b.t < 80) {
        passo(b);
        if (b.squadra && b.squadra !== prima) squadre++;
        prima = b.squadra;
        colpi += b.eventi.filter((e) => e.tipo === 'porta' && e.chi !== 'ariete').length;
        b.eventi.length = 0;
        for (const o of b.omini) if (o.lato === 'nemici' && o.azione !== 'morto' && repartoDiTipo(o.tipo) === 'fanti') {
          tutti++;
          if (o.azione === 'fermo' && !o.squadra && o.x < MURO_X + 470) esposti++;
        }
      }
      expect(esposti / tutti, `seme ${seme}`).toBeLessThan(0.05);
    }
    expect(squadre).toBeGreaterThan(1);
    expect(colpi).toBeGreaterThan(10);
  });

  it('gli arcieri del tratto che crolla cadono, gli altri restano sul camminamento', () => {
    const b = nuovaBattaglia(prep({ romani: { mob: 5, stat: 5, aux: 16, cav: 0 } })), k = b.omini.find((o) => o.sopra !== undefined)!.sopra!;
    const suoi = b.omini.filter((o) => o.sopra === k), altri = b.omini.filter((o) => o.sopra !== undefined && o.sopra !== k);
    colpisciOpera(b, { che: 'tratto', k }, 1e5);
    expect(breccia(b)).toBe(true);
    for (const o of suoi) { expect(o.sopra).toBeUndefined(); expect(o.hp).toBeLessThan(b.omini.find((x) => altri.includes(x))!.hp); expect(dentro(b, o)).toBe(true); }
    expect(altri.length).toBeGreaterThan(0);
    for (const o of altri) expect(o.sopra).toBeDefined();
  });

  it('dalla breccia si entra davvero, e nessuno attraversa le mura intere', () => {
    const b = nuovaBattaglia(prep({ fazione: 'saxones', nemici: 110, romani: { mob: 6, stat: 8, aux: 0, cav: 0 } }));
    let entrati = 0;
    const era = new Map<number, boolean>();
    avanti(b, 120, () => {
      for (const o of b.omini) if (o.lato === 'nemici') {
        const d = dentro(b, o);
        if (d && era.get(o.id) === false) { entrati++; expect(Math.abs(o.x - 620)).toBeLessThan(40); }
        era.set(o.id, d);
      }
    });
    expect(entrati).toBeGreaterThan(0);
    expect(b.esito).toBe('sconfitta');
  });

  it('sfondata la porta, i fanti aspettano in piazza e lo scontro avviene in vista, non dietro le mura', () => {
    for (const fazione of ['visigothi', 'armenii']) {
      let nascosti = 0, inVista = 0;
      // Da una battaglia all'altra la quota cambia parecchio: si guarda la somma.
      for (const seme of [7, 8, 9]) {
        const b = nuovaBattaglia(prep({ fazione, seme, nemici: 70, romani: { mob: 14, stat: 10, aux: 12, cav: 0 } }));
        while (!b.esito && b.t < 300) {
          passo(b);
          for (const e of b.eventi.splice(0)) if (e.tipo === 'mischia' && dentro(b, e)) { if (coperto(b, e)) nascosti++; else inVista++; }
        }
        expect(b.esito, fazione).toBeDefined();
      }
      expect(inVista, fazione).toBeGreaterThan(100);
      expect(nascosti / inVista, fazione).toBeLessThan(0.1);
    }
  });

  it('le quattro formazioni si battono in cerchio, e solo in campo aperto', () => {
    const b = nuovaBattaglia(prep({ scenario: 'campo' })), metti = (l: 'romani' | 'nemici', s: string) => Object.assign(b.comandi[l], { formazione: s === 'A' || s === 'C' ? 'linea' : 'quadrato', arcieri: s === 'A' || s === 'B' ? 'lati' : 'dietro' });
    for (const [vince, perde] of ['AD', 'DB', 'BC', 'CA']) {
      metti('romani', vince); metti('nemici', perde);
      expect(schema(b.comandi.romani)).toBe(vince);
      expect(tattico(b, 'romani')).toBeGreaterThan(1);
      expect(tattico(b, 'nemici')).toBeLessThan(1);
      metti('romani', contromossa(b, 'romani'));
      expect(tattico(b, 'romani')).toBeGreaterThan(1);
    }
    expect(tattico(nuovaBattaglia(prep()), 'romani')).toBe(1);
  });

  it('cambiare formazione costa coesione e tempo', () => {
    const b = nuovaBattaglia(prep());
    expect(schieraFanti(b, 'romani', 'quadrato')).toBe(true);
    expect(b.comandi.romani.coesione).toBeLessThan(100);
    expect(schieraFanti(b, 'romani', 'linea')).toBe(false);
    avanti(b, 4.2);
    expect(schieraFanti(b, 'romani', 'linea')).toBe(true);
  });

  it('il morale: sopra 25 nessuno fugge, sotto 10 si fugge di certo, e in mezzo il rischio cresce', () => {
    expect(probabilitaRotta(30)).toBe(0);
    expect(probabilitaRotta(5)).toBe(1);
    const p = [25, 22, 18, 14, 11].map(probabilitaRotta);
    expect(p).toEqual([...p].sort((a, z) => a - z));
    // L'esercito che cede lascia il campo coi vivi che restano.
    const b = nuovaBattaglia(prep({ scenario: 'campo' }));
    avanti(b, 4.9);
    b.comandi.nemici.morale = 1;
    avanti(b, 0.3);
    expect(b.esito).toBe('vittoria');
    expect(b.comandi.nemici.vivi).toBeGreaterThan(20);
  });

  it('consiglia di serrare i ranghi a chi è in inferiorità quando il nemico arriva', () => {
    const b = nuovaBattaglia(prep({ fazione: 'saxones', nemici: 80 }));
    let visto = false;
    avanti(b, 100, () => { if (consiglio(b)?.fai === 'quadrato') { visto = true; expect(rapporto(b, 'romani')).toBeLessThan(0.95); } });
    expect(visto).toBe(true);
  });

  it('chi attacca fuori dalle mura sono i legionari mobili, non gli statici', () => {
    const b = nuovaBattaglia(prep()), v = b.omini.find((o) => o.lato === 'nemici')!;
    expect(attacca(b, 'romani', 'fanti', v.id)).toBe(true);
    const fuori = new Set<string>();
    avanti(b, 18, () => { for (const o of b.omini) if (o.lato === 'romani' && o.sopra === undefined && !dentro(b, o)) fuori.add(o.tipo); });
    expect([...fuori]).toContain('longsword');
    expect([...fuori]).not.toContain('hoplite');
    const solo = nuovaBattaglia(prep({ romani: { mob: 0, stat: 9, aux: 0, cav: 0 } }));
    expect(attacca(solo, 'romani', 'fanti', solo.omini.find((o) => o.lato === 'nemici')!.id)).toBe(false);
  });

  const assalto = (p: Partial<Preparazione> = {}) => prep({ scenario: 'conquista', nemici: 30, romani: { mob: 24, stat: 0, aux: 10, cav: 5 }, ...p });
  it('conquista: i barbari stanno nel fortino, i Romani fuori con una o due catapulte', () => {
    const b = nuovaBattaglia(assalto());
    for (const o of b.omini) expect(dentro(b, o) || o.sopra !== undefined).toBe(o.lato === 'nemici');
    expect(b.omini.some((o) => o.lato === 'nemici' && o.sopra !== undefined)).toBe(true);
    expect(b.omini.filter((o) => eMacchina(o)).map((o) => [o.lato, o.tipo])).toEqual([['romani', 'onagro'], ['romani', 'onagro']]);
    expect(catapulteDi({ mob: 10, stat: 0, aux: 4, cav: 2 })).toBe(1);
    expect(b.torri.length).toBeGreaterThan(0);
  });
  it('conquista: le catapulte battono il bersaglio indicato e aprono la breccia; prima non entra nessuno', () => {
    const b = nuovaBattaglia(assalto());
    expect(batti(b, 'romani', 'macchine', { che: 'tratto', k: 5 })).toBe(true);
    avanti(b, 90, () => { if (!breccia(b)) for (const o of b.omini) if (o.lato === 'romani' && o.azione !== 'morto') expect(dentro(b, o)).toBe(false); });
    expect(b.tratti[5].hp).toBeLessThanOrEqual(0);
    // Si può cambiare bersaglio anche mentre la catapulta sta tirando.
    const c = nuovaBattaglia(assalto());
    for (let k = 0; k < 40; k++) { batti(c, 'romani', 'macchine', k % 2 ? { che: 'porta', k: 0 } : { che: 'torre', k: 0 }); avanti(c, 0.7); }
    expect(c.t).toBeGreaterThan(27);
  });
  it('conquista: coi legati si vince in forze, non in pochi, e finisce sempre', () => {
    const esito = (p: Partial<Preparazione>) => { const b = nuovaBattaglia(assalto(p), { romani: true, nemici: true }); while (!b.esito && b.t < 400) passo(b); return b.esito; };
    expect(esito({ nemici: 14 })).toBe('vittoria');
    expect(esito({ nemici: 70, romani: { mob: 16, stat: 0, aux: 6, cav: 3 } })).toBe('sconfitta');
  });

  it('punta e attacca: un reparto va dove si clicca e ci resta', () => {
    const b = nuovaBattaglia(prep({ scenario: 'campo', nemici: 12 }), { romani: false, nemici: false });
    expect(manda(b, 'romani', 'cavalieri', 700, 200)).toBe(true);
    avanti(b, 12);
    for (const o of b.omini) if (o.lato === 'romani' && repartoDiTipo(o.tipo) === 'cavalieri') expect(Math.hypot(o.x - 700, o.y - 200)).toBeLessThan(140);
    expect(schieraArcieri(b, 'romani', 'mura')).toBe(false);
    expect(schieraArcieri(b, 'romani', 'lati')).toBe(true);
  });

  it('caduto il bersaglio, il reparto ne prende un altro vicino', () => {
    const b = nuovaBattaglia(prep({ scenario: 'campo' })), v = b.omini.find((o) => o.lato === 'nemici' && repartoDiTipo(o.tipo) === 'fanti')!;
    attacca(b, 'romani', 'fanti', v.id);
    v.azione = 'morto'; v.hp = 0; b.comandi.nemici.vivi--;
    avanti(b, 1);
    const o = b.comandi.romani.ordini.fanti;
    expect(o.che === 'attacca' && o.id !== v.id && b.omini[o.id].azione !== 'morto').toBe(true);
  });

  it('campo aperto: finisce sempre, senza porta né mura', () => {
    for (const f of ['picti', 'hunni', 'persii']) {
      const b = nuovaBattaglia(prep({ scenario: 'campo', fazione: f }), { romani: true, nemici: true });
      while (!b.esito && b.t < 300) passo(b);
      expect(b.esito).toBeDefined();
      expect(b.omini.some((o) => dentro(b, o))).toBe(false);
      expect(b.eventi.some((e) => e.tipo === 'porta' || e.tipo === 'porta-giu')).toBe(false);
    }
  });

  it('campo aperto: all’attacco avanzano tutti i fanti, statiche comprese', () => {
    const b = nuovaBattaglia(prep({ scenario: 'campo' }));
    const x = (t: string) => { const l = b.omini.filter((o) => o.tipo === t); return l.reduce((s, o) => s + o.x, 0) / l.length; };
    const prima = [x('longsword'), x('hoplite')];
    attacca(b, 'romani', 'fanti', b.omini.find((o) => o.lato === 'nemici')!.id);
    avanti(b, 4);
    expect(x('longsword')).toBeGreaterThan(prima[0] + 60);
    expect(x('hoplite')).toBeGreaterThan(prima[1] + 60);
  });

  /** Hunni in campo aperto, Romani fermi; la testuggine parte `prima` secondi prima che la prima salva arrivi. */
  const salva = (prima?: number) => {
    const b = nuovaBattaglia(prep({ scenario: 'campo', fazione: 'hunni', nemici: 50, romani: { mob: 14, stat: 10, aux: 0, cav: 0 } }));
    while (!b.salva && b.t < 60) passo(b);
    const arriva = b.salva!.arriva;
    let dato = false, esito = '';
    while (!esito && b.t < arriva + 1) {
      if (prima !== undefined && !dato && b.t >= arriva - prima) dato = faiTestuggine(b, 'romani');
      b.eventi.length = 0;
      passo(b);
      esito = b.eventi.find((e) => e.tipo === 'salva')?.arma ?? '';
    }
    const vita = () => b.omini.reduce((s, o) => s + (o.lato === 'romani' ? Math.max(0, o.hp) : 0), 0);
    const attesa = b.comandi.romani.testugginePronta - b.t;
    avanti(b, 0.4);
    return { b, esito, vita: vita(), attesa };
  };

  it('testuggine: conta il momento', () => {
    const [mai, tardi, perfetta, presto] = [undefined, 0.3, 1.3, 3.1].map(salva);
    expect([mai, tardi, perfetta, presto].map((x) => x.esito)).toEqual(['scoperti', 'tardi', 'perfetta', 'coperti']);
    expect(perfetta.vita).toBeGreaterThan(presto.vita);
    expect(presto.vita).toBeGreaterThan(tardi.vita);
    expect(tardi.vita).toBeGreaterThan(mai.vita);
    expect(perfetta.attesa).toBeLessThan(presto.attesa);
  });

  it('testuggine: tutti i fanti si fermano, stretti, poi si sciolgono; un nuovo ordine la rompe', () => {
    const b = nuovaBattaglia(prep({ scenario: 'campo', nemici: 20 }));
    const vai = () => attacca(b, 'romani', 'fanti', b.omini.find((o) => o.lato === 'nemici' && o.azione !== 'morto')!.id);
    vai();
    avanti(b, 1);
    expect(faiTestuggine(b, 'romani')).toBe(true);
    expect(faiTestuggine(b, 'romani')).toBe(false);
    avanti(b, 1.6);
    const fanti = b.omini.filter((o) => o.lato === 'romani' && ['longsword', 'hoplite'].includes(o.tipo)), dove = fanti.map((o) => o.x);
    expect(testuggine(b, 'romani')).toBe('chiusa');
    expect(new Set(fanti.map((o) => o.posto!.scudo)).size).toBe(2);
    avanti(b, 1);
    fanti.forEach((o, i) => expect(Math.abs(o.x - dove[i])).toBeLessThan(12));
    vai();
    expect(testuggine(b, 'romani')).toBeUndefined();
    avanti(b, 2);
    expect(fanti[0].x).toBeGreaterThan(dove[0] + 20);
  });

  it('la vista non cambia la battaglia e rende il moto fluido', () => {
    const a = nuovaBattaglia(prep({ scenario: 'campo' })), b = nuovaBattaglia(prep({ scenario: 'campo' })), vista = new Vista();
    let salto = 0, giri = 0;
    const prima = new Map<number, { x: number; y: number; giro: number }>();
    for (let q = 0; q < 60 * 25; q++) {
      if (q % 3 === 0) { passo(a); vista.ricorda(b); passo(b); }
      vista.aggiorna(b, ((q % 3) + 1) / 3, 1 / 60);
      for (const o of b.omini) {
        const v = vista.di(o), p = prima.get(o.id);
        if (p) { salto = Math.max(salto, Math.hypot(v.x - p.x, v.y - p.y)); if (p.giro !== v.giro) giri++; }
        prima.set(o.id, { x: v.x, y: v.y, giro: v.giro });
      }
    }
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect(salto).toBeLessThan(5); // px a quadro: niente scatti
    expect(giri / b.omini.length / (25 / 60)).toBeLessThan(8); // voltate al minuto per omino
  });
});
