// Dati della demo "assedio al fortino": unità, fazioni, colori.
// Demo separata dalla campagna: qui l'esito lo decide la battaglia (sim.ts), non il
// BattleReport di src/core/combat.ts. I valori sono di bilanciamento, non del gioco originale.

export type Classe = 'fanti' | 'tiratori' | 'cavalieri' | 'macchine';

export interface Tipo {
  nome: string;
  classe: Classe;
  montato: boolean;
  hp: number;
  /** danno di un colpo in mischia, e di un tiro */
  danno: number;
  tiro?: { danno: number; gittata: number; durata: number; arma: 'freccia' | 'pietra' };
  /** secondi fra un colpo e l'altro in mischia */
  durata: number;
  corazza: number;
  velocita: number;
  raggio: number;
  /** moltiplicatori: contro chi è montato, contro la porta */
  controMontati?: number;
  controPorta?: number;
  /** colpisce più nemici insieme (elefanti) */
  area?: number;
  /** pixel di campo percorsi in un ciclo di camminata */
  falcata: number;
  /** nomi delle animazioni nei file SLP, quando non sono walkA/attackA/idleA/deathA */
  file?: Partial<Record<Azione, string>>;
}

export type Azione = 'walk' | 'attack' | 'idle' | 'death';

const freccia = (danno: number, gittata: number, durata = 1.6) => ({ danno, gittata, durata, arma: 'freccia' as const });
const FANTE = { classe: 'fanti', montato: false, durata: 1, raggio: 10, falcata: 44 } as const;
const CAVALLO = { classe: 'cavalieri', montato: true, durata: 1.1, raggio: 15, falcata: 95 } as const;

export const TIPI = {
  longsword: { ...FANTE, nome: 'Legionari', hp: 105, danno: 16, corazza: 0.25, velocita: 44 },
  hoplite: { ...FANTE, nome: 'Legioni statiche', hp: 125, danno: 13, corazza: 0.35, velocita: 36, controMontati: 1.7 },
  composite_bowman: { ...FANTE, classe: 'tiratori', nome: 'Ausiliari', hp: 60, danno: 7, corazza: 0.1, velocita: 44, tiro: freccia(15, 430), file: { death: 'deathC' } },
  cavalry: { ...CAVALLO, nome: 'Cavalleria', hp: 140, danno: 19, corazza: 0.2, velocita: 115, file: { walk: 'trotA' } },
  clubman: { ...FANTE, nome: 'Clave', hp: 65, danno: 11, corazza: 0, velocita: 50 },
  axeman: { ...FANTE, nome: 'Asce', hp: 80, danno: 15, corazza: 0.05, velocita: 47, controPorta: 1.4 },
  shortsword: { ...FANTE, nome: 'Spade', hp: 90, danno: 14, corazza: 0.15, velocita: 45 },
  bowman: { ...FANTE, classe: 'tiratori', nome: 'Arcieri', hp: 50, danno: 6, corazza: 0, velocita: 46, tiro: freccia(10, 360, 1.8) },
  slinger: { ...FANTE, classe: 'tiratori', nome: 'Frombolieri', hp: 50, danno: 6, corazza: 0, velocita: 48, tiro: { danno: 9, gittata: 350, durata: 1.6, arma: 'pietra' }, file: { attack: 'attackB' } },
  horse_archer: { ...CAVALLO, classe: 'tiratori', nome: 'Arcieri a cavallo', hp: 90, danno: 9, corazza: 0.05, velocita: 105, tiro: freccia(12, 370, 1.7) },
  scout: { ...CAVALLO, nome: 'Cavalleggeri', hp: 95, danno: 13, corazza: 0.05, velocita: 125, file: { walk: 'trotA', attack: 'attackC' } },
  camel_rider: { ...CAVALLO, nome: 'Cammellieri', hp: 120, danno: 15, corazza: 0.1, velocita: 105, controMontati: 1.6 },
  heavy_cavalry: { ...CAVALLO, nome: 'Catafratti', hp: 160, danno: 20, corazza: 0.3, velocita: 98, file: { walk: 'trotA' } },
  chariot_archer: { ...CAVALLO, classe: 'tiratori', nome: 'Carri', hp: 120, danno: 9, corazza: 0.1, velocita: 95, raggio: 20, tiro: freccia(13, 370, 1.7) },
  armored_elephant: { ...CAVALLO, classe: 'fanti', nome: 'Elefanti', hp: 480, danno: 32, durata: 1.6, corazza: 0.2, velocita: 34, raggio: 24, controPorta: 3, area: 3, falcata: 60 },
  // Le macchine: il danno è quello contro porta, mura e torri (sim.ts, OPERE).
  ariete: { classe: 'macchine', montato: false, nome: 'Ariete', hp: 900, danno: 230, durata: 2.6, corazza: 0.1, velocita: 30, raggio: 26, falcata: 60 },
  onagro: { classe: 'macchine', montato: false, nome: 'Onagro', hp: 420, danno: 270, durata: 6.5, corazza: 0, velocita: 26, raggio: 24, falcata: 60 },
} satisfies Record<string, Tipo>;
export type TipoId = keyof typeof TIPI;
export const tipo = (id: TipoId): Tipo => TIPI[id];

/** Le forze romane della schermata di preparazione, con i nomi del gioco. */
export const ROMANI = { mob: 'longsword', stat: 'hoplite', aux: 'composite_bowman', cav: 'cavalry' } as const satisfies Record<string, TipoId>;
export type Romano = keyof typeof ROMANI;
export const COLORE_ROMANO = '#c8241c';
/** Chi riceve i messaggeri: un comandante a cavallo, in porpora. */
export const COMANDANTE: TipoId = 'heavy_cavalry';
export const COLORE_COMANDANTE = '#8a2c9c';
/** I fanti barbari non marciano fino al nemico: gli ultimi passi li fanno di corsa. Armeni e Persiani sono eserciti regolari. */
export const siLancia = (id: TipoId, popolo: string): boolean => (['clubman', 'axeman', 'shortsword'] as TipoId[]).includes(id) && popolo !== 'armenii' && popolo !== 'persii';
/** Chi prima della battaglia batte l'arma sullo scudo: tutti i fanti dei popoli nemici. */
export const batteLoScudo = (id: TipoId): boolean => (['clubman', 'axeman', 'shortsword'] as TipoId[]).includes(id);
/** Il cavaliere che ogni popolo manda a trattare. */
export const messaggeroDi = (fazione: string): TipoId => (fazione === 'hunni' ? 'horse_archer' : 'scout');

export type Macchina = 'ariete' | 'onagro';
/** Chi sa costruire che cosa: arieti per tutti, gli onagri per chi ha conosciuto gli assedi di Roma e per l'Oriente. */
export const MACCHINE: Record<string, Record<Macchina, number>> = {
  scoti: { ariete: 1, onagro: 0 }, picti: { ariete: 1, onagro: 0 }, berberi: { ariete: 1, onagro: 0 }, saxones: { ariete: 1, onagro: 0 },
  allemani: { ariete: 2, onagro: 0 }, arabi: { ariete: 1, onagro: 0 }, vandali: { ariete: 1, onagro: 1 }, burgundii: { ariete: 2, onagro: 0 },
  visigothi: { ariete: 1, onagro: 1 }, ostragothi: { ariete: 1, onagro: 1 }, hunni: { ariete: 2, onagro: 1 }, armenii: { ariete: 1, onagro: 1 }, persii: { ariete: 1, onagro: 2 },
};

export interface Fazione {
  id: string;
  nome: string;
  colore: string;
  /** la provincia dove la si affronta nella pagina di prova (luoghi.ts) */
  luogo: string;
  /** attaccanti proposti contro la guarnigione di partenza (14/10/12/6), da tools/aoe/bilancia.ts */
  proposti: number;
  /** lo stesso, in campo aperto */
  propostiCampo: number;
  /** quota di ogni unità sul totale */
  truppe: Partial<Record<TipoId, number>>;
}

export const FAZIONI: Fazione[] = [
  { id: 'scoti', nome: 'Scoti', colore: '#2f9a3c', luogo: 'HIBERNIA', proposti: 117, propostiCampo: 82, truppe: { clubman: 0.7, slinger: 0.3 } },
  { id: 'picti', nome: 'Picti', colore: '#3f74d8', luogo: 'CALEDONIA', proposti: 117, propostiCampo: 82, truppe: { clubman: 0.55, axeman: 0.2, bowman: 0.25 } },
  { id: 'berberi', nome: 'Berberi', colore: '#a86a34', luogo: 'AFRICA', proposti: 97, propostiCampo: 70, truppe: { clubman: 0.35, slinger: 0.35, scout: 0.3 } },
  { id: 'saxones', nome: 'Saxones', colore: '#23a0a0', luogo: 'BRITANNIA', proposti: 112, propostiCampo: 77, truppe: { axeman: 0.8, bowman: 0.2 } },
  { id: 'allemani', nome: 'Allemani', colore: '#9a5ac8', luogo: 'GERMANIA', proposti: 95, propostiCampo: 65, truppe: { axeman: 0.65, bowman: 0.2, scout: 0.15 } },
  { id: 'vandali', nome: 'Vandali', colore: '#8c8c8c', luogo: 'MORAVIA', proposti: 95, propostiCampo: 67, truppe: { axeman: 0.4, shortsword: 0.3, bowman: 0.15, scout: 0.15 } },
  { id: 'burgundii', nome: 'Burgundii', colore: '#e07a2c', luogo: 'HELVETIA', proposti: 102, propostiCampo: 72, truppe: { axeman: 0.55, shortsword: 0.25, bowman: 0.2 } },
  { id: 'visigothi', nome: 'Visigothi', colore: '#b8a82a', luogo: 'MOESIA', proposti: 92, propostiCampo: 67, truppe: { axeman: 0.35, shortsword: 0.35, bowman: 0.15, scout: 0.15 } },
  { id: 'ostragothi', nome: 'Ostragothi', colore: '#34508e', luogo: 'DACIA', proposti: 77, propostiCampo: 65, truppe: { axeman: 0.3, shortsword: 0.35, bowman: 0.15, heavy_cavalry: 0.2 } },
  { id: 'hunni', nome: 'Hunni', colore: '#b04058', luogo: 'SARMATIA', proposti: 67, propostiCampo: 57, truppe: { horse_archer: 0.45, scout: 0.25, clubman: 0.3 } },
  { id: 'arabi', nome: 'Arabi', colore: '#e4dcc0', luogo: 'ARABIA', proposti: 83, propostiCampo: 55, truppe: { camel_rider: 0.35, slinger: 0.3, shortsword: 0.35 } },
  { id: 'armenii', nome: 'Armenii', colore: '#f09030', luogo: 'ARMENIA', proposti: 63, propostiCampo: 50, truppe: { shortsword: 0.45, horse_archer: 0.3, heavy_cavalry: 0.25 } },
  { id: 'persii', nome: 'Persii', colore: '#8a4ab8', luogo: 'PERSIA', proposti: 65, propostiCampo: 52, truppe: { shortsword: 0.5, armored_elephant: 0.08, chariot_archer: 0.2, heavy_cavalry: 0.22 } },
];
export const fazione = (id: string): Fazione => FAZIONI.find((f) => f.id === id) ?? FAZIONI[0];

/** Divide `n` uomini secondo le quote (resti più alti), così il totale è sempre esatto. */
export function componi(f: Fazione, n: number): [TipoId, number][] {
  const voci = (Object.entries(f.truppe) as [TipoId, number][]).map(([id, q]) => ({ id, n: Math.floor(q * n), resto: (q * n) % 1 }));
  let manca = n - voci.reduce((s, v) => s + v.n, 0);
  for (const v of [...voci].sort((a, b) => b.resto - a.resto)) if (manca > 0) { v.n++; manca--; }
  return voci.filter((v) => v.n > 0).map((v) => [v.id, v.n]);
}
