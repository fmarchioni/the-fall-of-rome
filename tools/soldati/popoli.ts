// Chi è chi: l'aspetto di ogni unità, popolo per popolo, verso il 395. Interpretazione libera, disegni inventati.
import { FAZIONI, messaggeroDi, batteLoScudo, siLancia } from '../../src/battaglia/dati';
import { per, tra, type Materia, type V } from './render';
import { CUOIO, FERRO, LINO, maglia, ORO, OTTONE, PANNA, pelo, rgb, squame, stoffa, tunica, type AzioneId, type Stile } from './mattoni';

export type UnitaId = 'longsword' | 'hoplite' | 'composite_bowman' | 'cavalry' | 'heavy_cavalry' | 'clubman' | 'axeman' | 'shortsword' | 'bowman' | 'slinger' | 'scout' | 'horse_archer' | 'camel_rider' | 'chariot_archer' | 'armored_elephant';

const ROSSO = rgb('#b8281e'), PORPORA = rgb('#7c2a92'), SCURO = rgb('#5a1410');
/** Scudi: disegni inventati, nello spirito dei cataloghi di insegne tardo-antichi. */
const scudo = (campo: V, segno: (r: number, a: number) => V | null): Materia => ({ colore: campo, lucido: 0.12, trama: (x, y, z, b) => {
  if (x < 0) return Math.abs(y) < 0.07 ? rgb('#4a2e1a') : per(rgb('#9a7142'), Math.floor(z * 6) & 1 ? 1 : 0.86); // il retro è di assi
  const r = Math.hypot(y, z);
  if (r > 0.88) return PANNA;
  return segno(r, Math.atan2(y, z)) ?? b;
} });
const RUOTA = (c: V) => scudo(c, (r, a) => (r > 0.62 && r < 0.74) ? ORO : r < 0.62 && Math.abs(Math.sin(a * 3)) < 0.26 ? ORO : null);
const STELLA = (c: V) => scudo(c, (r, a) => (r < 0.42 + 0.3 * Math.abs(Math.cos(a * 4)) ** 3 ? PANNA : null));
const SPICCHI = (c: V) => scudo(c, (r, a) => (r > 0.3 && Math.sin(a * 4) > 0.35 ? SCURO : r <= 0.3 ? ORO : null));

/** Lo scudo rettangolare dei Romani d'Occidente. `segno` riceve alto e largo, da -1 a 1. */
const quadro = (campo: V, segno: (y: number, z: number) => V | null): NonNullable<Stile['scudo']> => ({ largo: 0.34, alto: 0.53, curvo: 0.46, m: { colore: campo, lucido: 0.12, trama: (x, y, z, b) => {
  if (x < 0) return Math.abs(y) < 0.05 || Math.abs(z) < 0.07 ? rgb('#4a2e1a') : per(rgb('#9a7142'), Math.floor(z * 5) & 1 ? 1 : 0.86);
  if (Math.abs(y) > 0.92 || Math.abs(z) > 0.88) return ORO;
  return segno(y, z) ?? b;
} } });
/** Le ali e le saette dei legionari; i raggi dei limitanei. */
const SAETTE = quadro(ROSSO, (y, z) => {
  const v = Math.abs(y), o = Math.abs(z);
  if (o < 0.1 && v < 0.8) return ORO;
  if (v > 0.5 && v < 0.8 && Math.abs(o - (v - 0.5) * 1.5 - 0.1) < 0.13) return ORO; // le punte delle saette
  return o > 0.2 && o < 0.72 && Math.abs(v - 0.1 - o * 0.35) < 0.085 ? PANNA : null; // le ali
});
const RAGGI = quadro(ROSSO, (y, z) => (Math.abs(Math.abs(y) - Math.abs(z)) < 0.13 && Math.abs(y) < 0.8 ? PANNA : Math.hypot(y * 1.5, z) < 0.42 ? ORO : null));

const ROMANI: Partial<Record<UnitaId, Stile>> = {
  longsword: { colore: ROSSO, petto: maglia, capo: 'cresta', elmo: FERRO, cresta: { colore: rgb('#d8372a') }, scudo: { largo: 0.36, alto: 0.5, m: RUOTA(ROSSO) }, arma: 'gladio', fodero: true },
  hoplite: { colore: ROSSO, petto: squame, capo: 'cresta', elmo: FERRO, scudo: { largo: 0.43, alto: 0.45, m: STELLA(ROSSO) }, arma: 'lancia' },
  composite_bowman: { colore: ROSSO, petto: { colore: rgb('#c9a56a'), trama: (x, y, z, b) => per(b, Math.abs(((Math.atan2(z, x) * 4) % 1)) < 0.2 || Math.abs((y * 3) % 1) < 0.15 ? 0.78 : 1) }, elmo: OTTONE, capo: 'punta', faretra: true, orlo: PANNA, arma: 'arco', sottanaLunga: true },
  cavalry: { colore: ROSSO, petto: maglia, capo: 'cresta', elmo: FERRO, pennacchio: stoffa(ROSSO), scudo: { largo: 0.32, alto: 0.32, m: SPICCHI(ROSSO) }, arma: 'lancia', monta: 'cavallo', cavallo: { manto: rgb('#8a5230'), crine: rgb('#2c1c14'), balza: true } },
  heavy_cavalry: { colore: PORPORA, petto: squame, capo: 'cresta', elmo: OTTONE, pennacchio: LINO, arma: 'spatha', mantello: stoffa(PORPORA), monta: 'cavallo', cavallo: { manto: rgb('#a9a49c'), crine: rgb('#4c4844'), balza: false } },
};

/** I fanti d'Occidente: gli stessi uomini, con lo scudo rettangolare. */
const OCCIDENTE: Partial<Record<UnitaId, Stile>> = {
  longsword: { ...ROMANI.longsword!, scudo: SAETTE },
  hoplite: { ...ROMANI.hoplite!, scudo: RAGGI },
};

// ---- I popoli ----------------------------------------------------------------------
const colore = (id: string): V => rgb(FAZIONI.find((f) => f.id === id)!.colore);
const NERO = rgb('#241a16'), BIONDO = rgb('#c99a4a'), ROSSICCIO = rgb('#a2502a'), CASTANO = rgb('#5c3c22');
const CHIARA = rgb('#e0a882'), OLIVA = rgb('#b97f56'), SCURA = rgb('#8a5636'), STEPPA = rgb('#c68e5e');
/** Lana a quadri: due tinte che si incrociano. */
const quadri = (a: V, b: V): Materia => ({ colore: a, trama: (x, y, z) => { const u = Math.sin(Math.atan2(z, x) * 5) > 0.1, v = Math.sin(y * 14) > 0.1; return u && v ? b : u || v ? tra(a, b, 0.5) : a; } });
/** Pelle dipinta: spirali e fasce. */
const dipinta = (pelle: V, tinta: V): Materia => ({ colore: pelle, trama: (x, y, z, b) => { const a = Math.atan2(z, x); return Math.abs(y + 0.25 * Math.sin(a * 2)) < 0.16 ? tinta : b; } });
const trapunta = (c: V): Materia => ({ colore: c, trama: (x, y, z, b) => per(b, Math.abs((Math.atan2(z, x) * 4) % 1) < 0.18 || Math.abs((y * 3) % 1) < 0.14 ? 0.72 : 1) });
const ricamo = (c: V, filo: V): Materia => ({ colore: c, trama: (x, y, z, b) => { const a = Math.atan2(z, x); return Math.abs(a) < 0.16 ? filo : Math.sin(a * 6) * Math.sin(y * 10) > 0.72 ? filo : per(b, 0.94 + 0.08 * Math.cos(a * 8)); } });
const vimini = (c: V): Materia => ({ colore: rgb('#c4a060'), trama: (x, y, z, b) => { const r = Math.hypot(y, z); return r > 0.86 ? c : r > 0.36 && r < 0.46 ? c : per(b, (Math.floor(y * 9) + Math.floor(z * 5)) & 1 ? 1 : 0.76); } });

interface Popolo {
  pelle: V; capelli: V; taglio: Stile['taglio']; barba: Stile['barba']; pittura?: V;
  /** abito, orlo, calzoni */
  abito: Materia; orlo: V; gambe: Materia; polpacci?: Materia; piedi?: Materia;
  nudo?: boolean; bracciaNude?: boolean; collo?: Materia; mantello?: Materia; lungo?: boolean;
  capo?: Stile['capo']; panno?: Materia;
  scudo: Stile['scudo'];
  /** per chi porta l'elmo (spade, cavalieri pesanti) */
  elmo: { capo: Stile['capo']; m: Materia; pennacchio?: Materia }; corazza: Materia;
  cavallo: { manto: V; crine: V; balza: boolean; nudo?: boolean };
}
const T: Record<string, V> = Object.fromEntries(FAZIONI.map((f) => [f.id, colore(f.id)]));
const nuda = (v: V): Materia => ({ colore: v });
const tondo = (r: number, m: Materia, umbone: Materia = FERRO): Stile['scudo'] => ({ largo: r, alto: r, m, umbone });
const cav = (manto: string, crine: string, balza = false, nudo = false) => ({ manto: rgb(manto), crine: rgb(crine), balza, nudo });
const PUNTA = { capo: 'punta' as const, m: FERRO };

const POPOLI: Record<string, Popolo> = {
  // Irlandesi: capelli rossi, gambe nude, mantello di lana, scudetto.
  scoti: { pelle: CHIARA, capelli: ROSSICCIO, taglio: 'lunghi', barba: 'lunga', abito: tunica(T.scoti, PANNA), orlo: PANNA, gambe: nuda(CHIARA), polpacci: nuda(CHIARA), piedi: CUOIO, bracciaNude: true, mantello: quadri(rgb('#5a4430'), per(T.scoti, 0.7)),
    scudo: tondo(0.24, scudo(per(T.scoti, 0.9), (r, a) => (r < 0.75 && Math.sin(a * 3 + r * 7) > 0.35 ? PANNA : null)), OTTONE), elmo: PUNTA, corazza: maglia, cavallo: cav('#7c6248', '#3a2a1e') },
  // Pitti: torso dipinto, calzoni a quadri, scudo quadrato.
  picti: { pelle: CHIARA, capelli: rgb('#7a3a1e'), taglio: 'irti', barba: 'baffi', pittura: rgb('#2f56a8'), abito: dipinta(CHIARA, rgb('#2450c0')), orlo: PANNA, gambe: quadri(T.picti, rgb('#22375e')), polpacci: quadri(T.picti, rgb('#22375e')), nudo: true, bracciaNude: true,
    scudo: { largo: 0.3, alto: 0.33, umbone: OTTONE, taglio: (_x, y, z) => Math.abs(y) < 0.72 && Math.abs(z) < 0.72, m: { colore: T.picti, trama: (x, y, z, b) => (x < 0 ? rgb('#8a6236') : Math.max(Math.abs(y), Math.abs(z)) > 0.6 ? PANNA : Math.abs(y) < 0.1 || Math.abs(z) < 0.1 ? PANNA : b) } }, elmo: PUNTA, corazza: maglia, cavallo: cav('#8e8478', '#3c3630') },
  // Mauri: pelle scura, treccine, tunica corta senza maniche, cavalli senza sella.
  berberi: { pelle: SCURA, capelli: NERO, taglio: 'caschetto', barba: 'corta', abito: tunica(T.berberi, PANNA), orlo: PANNA, gambe: nuda(SCURA), polpacci: nuda(SCURA), piedi: CUOIO, bracciaNude: true, mantello: stoffa(rgb('#e2d2a8')),
    scudo: tondo(0.31, { colore: rgb('#d8c49a'), trama: (x, y, z, b) => { const r = Math.hypot(y, z); return x < 0 ? rgb('#7a5432') : r > 0.86 || (r > 0.42 && r < 0.54) ? T.berberi : Math.sin(y * 9) * Math.sin(z * 7) > 0.5 ? per(b, 0.72) : b; } }, CUOIO), elmo: { capo: 'turbante', m: LINO }, corazza: trapunta(PANNA), cavallo: cav('#6a4a34', '#1e1612', false, true) },
  // Sassoni: biondi, barba lunga, fasce alle gambe, scudo a girandola.
  saxones: { pelle: CHIARA, capelli: BIONDO, taglio: 'lunghi', barba: 'lunga', abito: tunica(T.saxones, rgb('#e8d9a8')), orlo: PANNA, gambe: stoffa(rgb('#6b5a42')),
    scudo: tondo(0.38, scudo(T.saxones, (r, a) => (Math.sin(a * 2 + r * 6) > 0.25 ? PANNA : null))), elmo: PUNTA, corazza: maglia, cavallo: cav('#94704a', '#4a3420', true) },
  // Alemanni: il nodo suebo e la pelliccia sulle spalle.
  allemani: { pelle: CHIARA, capelli: rgb('#b07a38'), taglio: 'nodo', barba: 'lunga', abito: tunica(T.allemani, ORO), orlo: ORO, gambe: quadri(rgb('#6a5648'), rgb('#4a3a50')), collo: pelo(rgb('#6e5238')),
    scudo: tondo(0.39, scudo(T.allemani, (r, a) => (r < 0.86 && Math.abs(Math.sin(a * 2)) < 0.24 ? ORO : r > 0.6 && r < 0.7 ? ORO : null))), elmo: PUNTA, corazza: maglia, cavallo: cav('#5e4230', '#20160f') },
  // Vandali: grigio e rosso scuro, elmi a spicchi, scudo a quarti.
  vandali: { pelle: CHIARA, capelli: rgb('#a88a5a'), taglio: 'lunghi', barba: 'baffi', abito: tunica(T.vandali, rgb('#7c2a2a')), orlo: rgb('#7c2a2a'), gambe: stoffa(rgb('#6a2c2a')), collo: stoffa(rgb('#7c2a2a')),
    scudo: tondo(0.39, scudo(rgb('#a4a4a4'), (_r, a) => (Math.sin(a * 2) > 0 ? rgb('#5a2020') : null))), elmo: PUNTA, corazza: maglia, cavallo: cav('#4a4240', '#1a1614', true) },
  // Burgundi: chiome rosse, casacca trapuntata, scudo a raggi.
  burgundii: { pelle: CHIARA, capelli: ROSSICCIO, taglio: 'lunghi', barba: 'corta', abito: tunica(T.burgundii, rgb('#4a2c18')), orlo: rgb('#4a2c18'), gambe: stoffa(rgb('#54452f')), mantello: pelo(rgb('#7a5a3a')),
    scudo: tondo(0.39, scudo(T.burgundii, (r, a) => (Math.sin(a * 5) > 0.45 && r < 0.85 ? rgb('#4a2010') : null))), elmo: { capo: 'punta', m: OTTONE }, corazza: trapunta(rgb('#a07848')), cavallo: cav('#a2693c', '#e0c89a') },
  // Visigoti: caschetto e baffi, ricami, scudo con il sole.
  visigothi: { pelle: CHIARA, capelli: CASTANO, taglio: 'caschetto', barba: 'baffi', abito: ricamo(T.visigothi, rgb('#7a2a1c')), orlo: rgb('#7a2a1c'), gambe: stoffa(rgb('#5c6038')), mantello: stoffa(rgb('#6a3a22')),
    scudo: tondo(0.39, scudo(T.visigothi, (r, a) => (r < 0.34 + 0.4 * Math.abs(Math.sin(a * 6)) ? rgb('#7a2a1c') : null)), OTTONE), elmo: { capo: 'punta', m: FERRO, pennacchio: stoffa(T.visigothi) }, corazza: maglia, cavallo: cav('#7a4a2a', '#2a1a10') },
  // Ostrogoti: blu e oro, cavalieri corazzati.
  ostragothi: { pelle: CHIARA, capelli: BIONDO, taglio: 'lunghi', barba: 'baffi', abito: ricamo(T.ostragothi, ORO), orlo: ORO, gambe: stoffa(rgb('#4c4a58')), mantello: stoffa(rgb('#8a7a5c')),
    scudo: tondo(0.4, scudo(T.ostragothi, (r, a) => (r > 0.55 && r < 0.72 ? ORO : r < 0.55 && Math.abs(Math.cos(a)) > 0.8 ? ORO : null)), OTTONE), elmo: { capo: 'punta', m: OTTONE, pennacchio: stoffa(T.ostragothi) }, corazza: maglia, cavallo: cav('#3a2c26', '#120d0a') },
  // Unni: berretto di pelliccia, caftano, cavallini della steppa.
  hunni: { pelle: STEPPA, capelli: NERO, taglio: 'lunghi', barba: 'baffi', abito: ricamo(T.hunni, rgb('#e0b860')), orlo: rgb('#5a3a22'), gambe: stoffa(rgb('#5e4a34')), polpacci: CUOIO, collo: pelo(rgb('#8a6a48')), lungo: true, capo: 'pelliccia', panno: pelo(rgb('#6a4a30')),
    scudo: tondo(0.26, scudo(T.hunni, (r) => (r > 0.4 && r < 0.6 ? rgb('#e0b860') : null)), OTTONE), elmo: { capo: 'pelliccia', m: FERRO }, corazza: trapunta(rgb('#8a6844')), cavallo: cav('#b08c5a', '#33261a') },
  // Arabi: turbante, veste lunga e chiara, dromedari.
  arabi: { pelle: OLIVA, capelli: NERO, taglio: 'corti', barba: 'lunga', abito: tunica(T.arabi, rgb('#8a3a2a')), orlo: rgb('#8a3a2a'), gambe: stoffa(per(T.arabi, 0.85)), polpacci: nuda(OLIVA), piedi: CUOIO, lungo: true, capo: 'turbante', panno: stoffa(rgb('#f2ecdc')),
    scudo: tondo(0.28, scudo(rgb('#8a3a2a'), (r, a) => (r > 0.45 && r < 0.6 ? T.arabi : r < 0.45 && Math.sin(a * 4) > 0.3 ? T.arabi : null)), OTTONE), elmo: { capo: 'turbante', m: LINO }, corazza: tunica(T.arabi, rgb('#8a3a2a')), cavallo: cav('#d8d0c4', '#8a8278') },
  // Armeni: berretto frigio, scaglie, cavalli corazzati.
  armenii: { pelle: OLIVA, capelli: NERO, taglio: 'lunghi', barba: 'corta', abito: ricamo(T.armenii, rgb('#7a2020')), orlo: rgb('#7a2020'), gambe: ricamo(rgb('#7a2a2a'), ORO), polpacci: CUOIO, capo: 'frigio', panno: stoffa(rgb('#8a2420')),
    scudo: { largo: 0.33, alto: 0.44, umbone: OTTONE, m: scudo(T.armenii, (r, a) => (r < 0.8 && Math.abs(Math.sin(a * 4)) < 0.22 ? rgb('#7a2020') : null)) }, elmo: { capo: 'frigio', m: stoffa(rgb('#8a2420')) }, corazza: squame, cavallo: cav('#7a4a2e', '#22160e', true) },
  // Persiani: tiara, barba arricciata, seta e scaglie, scudi di vimini.
  persii: { pelle: OLIVA, capelli: NERO, taglio: 'lunghi', barba: 'lunga', abito: ricamo(T.persii, ORO), orlo: ORO, gambe: ricamo(rgb('#d8b050'), T.persii), polpacci: CUOIO, lungo: true, capo: 'tiara', panno: stoffa(T.persii),
    scudo: { largo: 0.36, alto: 0.42, m: vimini(T.persii), umbone: OTTONE }, elmo: { capo: 'punta', m: OTTONE, pennacchio: stoffa(T.persii) }, corazza: squame, cavallo: cav('#cfc6b8', '#e8e0d0') },
};

const NOMI: Record<UnitaId, string> = { longsword: 'legionario', hoplite: 'limitaneo', composite_bowman: 'arciere', cavalry: 'cavaliere', heavy_cavalry: 'catafratto', clubman: 'clava', axeman: 'ascia', shortsword: 'spada', bowman: 'arco', slinger: 'fionda', scout: 'cavalleggero', horse_archer: 'arciere-a-cavallo', camel_rider: 'cammelliere', chariot_archer: 'carro', armored_elephant: 'elefante' };
export const nomeFile = (id: UnitaId, chi: string): string => (chi === 'comandante' ? 'comandante' : chi === 'romani' ? NOMI[id] : `${chi}-${NOMI[id]}`);

const pronti = new Map<string, Stile>();
export function stile(id: UnitaId, chi: string): Stile {
  const k = `${id}-${chi}`, gia = pronti.get(k);
  if (gia) return gia;
  const st = chi === 'romani' || chi === 'comandante' ? ROMANI[id]! : chi === 'occidente' ? OCCIDENTE[id]! : barbaro(id, chi);
  pronti.set(k, st);
  return st;
}
function barbaro(id: UnitaId, chi: string): Stile {
  const p = POPOLI[chi], pesante = id === 'shortsword' || id === 'heavy_cavalry', nuda_: Materia = { colore: p.pelle };
  const st: Stile = {
    colore: T[chi], orlo: p.orlo, petto: pesante ? p.corazza : p.abito, pelle: p.pelle, capelli: p.capelli, taglio: p.taglio, barba: p.barba, pittura: p.pittura, gambe: p.gambe, polpacci: p.polpacci, piedi: p.piedi,
    capo: pesante ? p.elmo.capo : p.capo ?? 'nudo', elmo: pesante ? p.elmo.m : p.panno ?? FERRO, pennacchio: pesante ? p.elmo.pennacchio : undefined, calzoni: p.nudo, collo: pesante ? undefined : p.collo, sottanaLunga: p.lungo,
    manica: p.bracciaNude ? (p.nudo ? p.abito : nuda_) : undefined, avambraccio: p.bracciaNude ? (p.nudo ? p.abito : nuda_) : undefined,
    mantello: p.mantello && ['clubman', 'axeman', 'scout', 'shortsword'].includes(id) ? p.mantello : undefined, mantelloCorto: true, arma: 'lancia',
  };
  if (id === 'clubman') return { ...st, arma: 'clava', scudo: chi === 'berberi' ? undefined : p.scudo };
  if (id === 'axeman') return { ...st, arma: 'ascia', scudo: p.scudo };
  if (id === 'shortsword') return { ...st, arma: 'spatha', scudo: p.scudo };
  if (id === 'slinger') return { ...st, arma: 'fionda', borsa: true, mantello: undefined };
  if (id === 'bowman') return { ...st, arma: 'arco', faretra: true, mantello: undefined };
  const piccolo = p.scudo && { ...p.scudo, largo: p.scudo.largo * 0.85, alto: p.scudo.alto * 0.85 };
  if (id === 'scout') return { ...st, scudo: piccolo, monta: 'cavallo', cavallo: p.cavallo };
  if (id === 'horse_archer') return { ...st, arma: 'arco', faretra: true, monta: 'cavallo', cavallo: p.cavallo };
  if (id === 'heavy_cavalry') return { ...st, monta: 'cavallo', cavallo: { ...p.cavallo, barda: chi === 'ostragothi' ? { ...maglia } : squame } };
  if (id === 'camel_rider') return { ...st, scudo: piccolo, monta: 'cammello' };
  return { ...st, arma: 'arco', faretra: true, monta: id === 'chariot_archer' ? 'carro' : 'elefante', cavallo: p.cavallo };
}

/** Tutto ciò che serve al gioco: chi, quale unità, quali azioni. */
export const ELENCO: { id: UnitaId; chi: string; azioni: AzioneId[] }[] = [
  ...(['longsword', 'hoplite', 'composite_bowman', 'cavalry'] as UnitaId[]).map((id) => ({ id, chi: 'romani', azioni: ['walk', 'attack', 'idle', 'death', ...(id === 'longsword' || id === 'hoplite' ? ['muro', 'tetto', 'esulta'] : [])] as AzioneId[] })),
  ...(['longsword', 'hoplite'] as UnitaId[]).map((id) => ({ id, chi: 'occidente', azioni: ['walk', 'attack', 'idle', 'death', 'muro', 'tetto', 'esulta'] as AzioneId[] })),
  { id: 'heavy_cavalry', chi: 'comandante', azioni: ['walk', 'idle'] },
  ...FAZIONI.flatMap((f) => {
    const l = (Object.keys(f.truppe) as UnitaId[]).map((id) => ({ id, chi: f.id, azioni: ['walk', ...(siLancia(id, f.id) ? ['corsa'] : []), ...(batteLoScudo(id) ? ['batte'] : []), 'attack', 'idle', 'death', ...(batteLoScudo(id) ? ['decapitato', 'testa'] : [])] as AzioneId[] })), m = messaggeroDi(f.id) as UnitaId;
    // Chi non ha cavalleggeri ne manda comunque uno a trattare: cammina e aspetta.
    return l.some((u) => u.id === m) ? l : [...l, { id: m, chi: f.id, azioni: ['walk', 'idle'] as AzioneId[] }];
  }),
];
