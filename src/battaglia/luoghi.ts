// Dove si combatte: per ogni provincia il terreno, le piante, gli edifici sullo sfondo e il pretorio del forte.
// Solo aspetto: il motore (sim.ts) non sa niente del luogo. I nomi sono fogli di aoe-locale/ (tools/aoe/atlanti.ts).

/** Misura dei fogli dei terreni: si affiancano senza giunte. */
export const SUOLO = { w: 1690, h: 845 };
/** Terreni di AoE (file t_*_x2). `ripiego` è il colore di base quando la grafica manca. */
export const SUOLI = {
  prato: { file: 't_grass_aoe1', ripiego: 'prato' },
  secco: { file: 't_grass_dry', ripiego: 'prato' },
  zolle: { file: 't_grass_dirt', ripiego: 'steppa' },
  pietraia: { file: 't_grass_gravel', ripiego: 'prato' },
  bosco: { file: 't_forest_needle', ripiego: 'prato' },
  macchia: { file: 't_grass_sand_1', ripiego: 'steppa' },
  gariga: { file: 't_grass_sand_small', ripiego: 'steppa' },
  arido: { file: 't_grass_sand_large', ripiego: 'sabbia' },
  dune: { file: 't_sand_dunes', ripiego: 'sabbia' },
  ciottoli: { file: 't_sand_pebbles', ripiego: 'sabbia' },
  sabbia: { file: 't_sand_plain', ripiego: 'sabbia' },
  terra: { file: 't_dirt', ripiego: 'steppa' },
  ghiaia: { file: 't_gravel', ripiego: 'steppa' },
} as const satisfies Record<string, { file: string; ripiego: 'prato' | 'steppa' | 'sabbia' }>;
export type Suolo = keyof typeof SUOLI;

/** Le terre d'Occidente: qui i fanti romani portano lo scudo rettangolare, altrove quello tondo. Le stesse di src/core/scenario.ts e src/data/conquests.ts. */
export const OCCIDENTE: ReadonlySet<string> = new Set(['ITALIA', 'GALLIA', 'BRITANNIA', 'HISPANIA', 'ILLYRIA', 'AFRICA', 'HELVETIA', 'CALEDONIA', 'FRISIA', 'HIBERNIA', 'MORAVIA', 'PHAZANIA', 'GERMANIA']);

/** Sprite fermi: file SLP e fotogrammi (le varianti di una pianta stanno sullo stesso foglio). */
export const DECORI = {
  quercia: ['n_all_treeOak', [0, 4, 8]],
  olmo: ['n_all_treeElm', [0, 5, 10]],
  frassino: ['n_all_treeAsh', [0, 5, 10]],
  acero: ['n_all_treeMaple', [0, 5, 10]],
  abete: ['n_all_treeSpruce', [0, 9, 12]],
  pino: ['n_all_treeItalianPine', [0, 3, 6]],
  cipresso: ['n_all_treeCypress', [0, 3, 6]],
  olivo: ['n_all_treeOlive', [0, 3, 6]],
  palma: ['n_all_treeDatePalm', [0, 9, 18]],
  ventaglio: ['n_all_treeFanPalm', [0, 3, 6]],
  palmetto: ['n_all_treePalmetto', [0, 2, 4]],
  'cespuglio-verde': ['n_all_shrubGreen_02', [0, 2, 4]],
  'cespuglio-secco': ['n_all_shrubDry_02', [0, 2, 4]],
  'cespuglio-morto': ['n_all_shrubDead_01', [0, 3, 6]],
  'sassi-grigi': ['n_all_rocks_grey', [0, 3, 6]],
  'sassi-gialli': ['n_all_rocks_desert', [0, 1, 2]],
  ossa: ['n_all_bones', [0, 1, 2]],
  ceppo: ['n_all_tree_stump', [0]],
  zolla: ['n_all_clump_grass', [0, 1, 2]],
  crepa: ['n_all_desert_crack', [0, 2, 4]],
  rupe: ['n_all_cliff', [0, 4]],
  capanna: ['b_all_house', [0]],
  'capanna-tonda': ['b_asi_house', [0]],
  pietre: ['b_all_ruins', [0]],
  accampamento: ['b_all_town_center', [0]],
  campi: ['b_all_farm', [0]],
  'casa-rustica': ['b_rom_house', [0]],
  'casa-romana': ['b_rom_house', [1, 2]],
  'tempio-romano': ['b_rom_temple', [1]],
  'mercato-romano': ['b_rom_market', [1]],
  'granaio-romano': ['b_rom_granary', [1]],
  accademia: ['b_rom_academy', [0]],
  colosseo: ['b_rom_wonder', [0]],
  'casa-greca': ['b_gre_house', [0, 1, 2]],
  'tempio-greco': ['b_gre_temple', [3]],
  'mercato-greco': ['b_gre_market', [1]],
  'casa-egizia': ['b_egy_house', [0, 1, 2]],
  'tempio-egizio': ['b_egy_temple', [1]],
  piramide: ['b_egy_wonder', [0]],
  'casa-orientale': ['b_bab_house', [0, 1, 2]],
  'tempio-orientale': ['b_bab_temple', [1]],
  ziggurat: ['b_bab_wonder', [0]],
  pretorio: ['b_rom_government', [0]],
  'pretorio-greco': ['b_gre_government', [1]],
  'pretorio-egizio': ['b_egy_government', [1]],
  'pretorio-orientale': ['b_bab_government', [1]],
} as const satisfies Record<string, readonly [string, readonly number[]]>;
export type Decoro = keyof typeof DECORI;

/** Le case dei barbari non portano il rosso di Roma. */
export const BARBARI: readonly Decoro[] = ['capanna', 'capanna-tonda', 'pietre', 'accampamento', 'campi'];

export interface Luogo {
  suolo: Suolo;
  /** il terreno che affiora a chiazze */
  chiazze: Suolo;
  strada: Suolo;
  piante: Decoro[];
  /** quante piante sullo sfondo, da 0 (deserto) a 1 (foresta) */
  fitto: number;
  /** cespugli e sassi sparsi, che si calpestano */
  bassi: Decoro[];
  /** sullo sfondo, da sinistra a destra */
  edifici: Decoro[];
  pretorio: Decoro;
}

const L = (suolo: Suolo, chiazze: Suolo, strada: Suolo, fitto: number, piante: Decoro[], bassi: Decoro[], edifici: Decoro[], pretorio: Decoro = 'pretorio'): Luogo =>
  ({ suolo, chiazze, strada, fitto, piante, bassi, edifici, pretorio });
const VERDI: Decoro[] = ['cespuglio-verde', 'sassi-grigi', 'zolla'];
const SECCHI: Decoro[] = ['cespuglio-secco', 'cespuglio-verde', 'sassi-gialli'];
const DESERTO: Decoro[] = ['cespuglio-morto', 'sassi-gialli', 'crepa'];

/** Una voce per provincia, coi nomi di src/data/provinces.ts. */
export const LUOGHI: Record<string, Luogo> = {
  ITALIA: L('secco', 'macchia', 'ghiaia', 0.5, ['pino', 'cipresso', 'olivo'], VERDI, ['casa-romana', 'tempio-romano', 'colosseo', 'mercato-romano']),
  GALLIA: L('prato', 'zolle', 'terra', 0.6, ['quercia', 'olmo', 'acero'], VERDI, ['casa-romana', 'granaio-romano', 'casa-rustica', 'mercato-romano']),
  BRITANNIA: L('prato', 'bosco', 'terra', 0.7, ['quercia', 'frassino'], VERDI, ['casa-rustica', 'casa-romana', 'pietre', 'capanna']),
  HISPANIA: L('macchia', 'terra', 'terra', 0.4, ['olivo', 'cipresso'], SECCHI, ['casa-romana', 'accademia', 'casa-rustica', 'casa-romana']),
  ILLYRIA: L('secco', 'pietraia', 'ghiaia', 0.6, ['pino', 'abete'], VERDI, ['casa-romana', 'rupe', 'granaio-romano', 'casa-rustica']),
  AFRICA: L('arido', 'ciottoli', 'sabbia', 0.35, ['palma', 'palmetto'], SECCHI, ['casa-romana', 'tempio-romano', 'casa-romana', 'mercato-romano']),
  PONTUS: L('secco', 'zolle', 'terra', 0.6, ['pino', 'quercia'], VERDI, ['casa-greca', 'mercato-greco', 'casa-greca', 'rupe'], 'pretorio-greco'),
  ASIA: L('gariga', 'terra', 'terra', 0.4, ['cipresso', 'olivo'], SECCHI, ['casa-greca', 'tempio-greco', 'casa-greca', 'mercato-greco'], 'pretorio-greco'),
  THRACIA: L('secco', 'terra', 'terra', 0.5, ['olmo', 'cipresso'], VERDI, ['casa-greca', 'casa-rustica', 'tempio-greco', 'casa-greca'], 'pretorio-greco'),
  MACEDONIA: L('gariga', 'pietraia', 'ghiaia', 0.45, ['cipresso', 'pino'], SECCHI, ['tempio-greco', 'casa-greca', 'rupe', 'casa-greca'], 'pretorio-greco'),
  DACIA: L('zolle', 'bosco', 'terra', 0.75, ['abete', 'acero'], VERDI, ['capanna', 'casa-rustica', 'rupe', 'capanna']),
  ORIENTIS: L('ciottoli', 'terra', 'terra', 0.35, ['palma', 'olivo'], DESERTO, ['casa-orientale', 'tempio-orientale', 'casa-orientale', 'casa-greca'], 'pretorio-orientale'),
  AEGYPTUS: L('sabbia', 'dune', 'ciottoli', 0.35, ['palma', 'ventaglio'], DESERTO, ['casa-egizia', 'piramide', 'casa-egizia', 'tempio-egizio'], 'pretorio-egizio'),
  HIBERNIA: L('prato', 'pietraia', 'terra', 0.4, ['frassino', 'olmo'], VERDI, ['capanna-tonda', 'pietre', 'capanna-tonda', 'campi']),
  CALEDONIA: L('pietraia', 'bosco', 'terra', 0.6, ['abete'], ['sassi-grigi', 'cespuglio-secco', 'zolla'], ['rupe', 'capanna', 'pietre', 'rupe']),
  PHAZANIA: L('dune', 'ciottoli', 'sabbia', 0.12, ['palma', 'palmetto'], ['ossa', 'crepa', 'sassi-gialli'], ['casa-egizia', 'casa-egizia'], 'pretorio-egizio'),
  FRISIA: L('prato', 'zolle', 'terra', 0.4, ['frassino', 'acero'], VERDI, ['capanna-tonda', 'campi', 'capanna', 'capanna-tonda']),
  HELVETIA: L('pietraia', 'prato', 'ghiaia', 0.7, ['abete', 'pino'], VERDI, ['rupe', 'capanna', 'rupe', 'casa-rustica']),
  GERMANIA: L('bosco', 'prato', 'terra', 1, ['abete', 'quercia'], ['ceppo', 'cespuglio-verde', 'sassi-grigi'], ['capanna', 'capanna']),
  MORAVIA: L('bosco', 'zolle', 'terra', 0.85, ['olmo', 'acero', 'abete'], ['ceppo', 'cespuglio-verde', 'zolla'], ['capanna-tonda', 'campi', 'capanna']),
  MOESIA: L('zolle', 'secco', 'terra', 0.45, ['olmo', 'quercia'], VERDI, ['casa-rustica', 'granaio-romano', 'casa-rustica', 'capanna']),
  BOSPORUS: L('secco', 'gariga', 'terra', 0.25, ['cipresso', 'olmo'], SECCHI, ['casa-greca', 'accampamento', 'casa-greca'], 'pretorio-greco'),
  SARMATIA: L('secco', 'terra', 'terra', 0.12, ['frassino'], ['cespuglio-secco', 'ossa', 'zolla'], ['accampamento', 'capanna-tonda', 'accampamento']),
  ARABIA: L('ciottoli', 'dune', 'sabbia', 0.2, ['palma', 'ventaglio'], ['ossa', 'cespuglio-morto', 'crepa'], ['casa-orientale', 'casa-egizia', 'rupe'], 'pretorio-orientale'),
  ARMENIA: L('pietraia', 'terra', 'ghiaia', 0.45, ['pino', 'abete'], ['sassi-grigi', 'cespuglio-secco'], ['rupe', 'casa-orientale', 'rupe', 'tempio-orientale'], 'pretorio-orientale'),
  PERSIA: L('sabbia', 'terra', 'ciottoli', 0.3, ['palma', 'cipresso'], DESERTO, ['casa-orientale', 'ziggurat', 'casa-orientale', 'tempio-orientale'], 'pretorio-orientale'),
};
/** Un luogo qualunque purché esista: i nomi sconosciuti finiscono in Gallia. */
export const luogo = (nome: string): Luogo => LUOGHI[nome] ?? LUOGHI.GALLIA;
