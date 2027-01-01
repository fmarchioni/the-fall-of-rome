// Le manopole del motore di battaglia. La matematica è quella di Alto Medioevo (combat-engine.md e
// docs/motore-battaglie.md in quel progetto): matrice delle formazioni, coesione, morale, rotta, cariche, parate.
// Tutti i valori di bilanciamento stanno qui; le unità dei popoli stanno in dati.ts.

/** A linea + arcieri ai lati, B quadrato + lati, C linea + dietro, D quadrato + dietro. Ciclo: A > D > B > C > A. */
export type Schema = 'A' | 'B' | 'C' | 'D';

export const COMBAT = {
  /** Vantaggio di chi colpisce (riga) contro chi subisce (colonna): somma zero. Vale solo in campo aperto. */
  matrice: {
    A: { A: 0, B: -1, C: -1, D: 2 },
    B: { A: 1, B: 0, C: 2, D: -1 },
    C: { A: 1, B: -2, C: 0, D: -1 },
    D: { A: -2, B: 1, C: 1, D: 0 },
  } as Record<Schema, Record<Schema, number>>,
  passoTattico: 0.08,
  /** Precisione, protezione (chi è esposto subisce 1/protezione) e danno in più ai fanti, secondo il posto degli arcieri. */
  arcieri: {
    lati: { precisione: 0.85, protezione: 0.7, fanti: 1.1 },
    dietro: { precisione: 0.65, protezione: 1, fanti: 1 },
    mura: { precisione: 0.85, protezione: 1, fanti: 1 },
  },
  /** Tirare dentro una mischia rende poco: si rischia di colpire i propri. */
  nellaMischia: 0.3,
  /** Frecce sulla linea e sul quadrato. */
  frecce: { linea: 0.8, quadrato: 1.25 },
  /** Probabilità di parare un colpo in mischia, solo in campo aperto: allunga lo scontro e lascia il tempo di correggere. */
  parata: { fanti: 0.5, cavalieri: 0.35, quadrato: 0.12, coesione: 0.5, max: 0.8 },
  /** La linea in superiorità avvolge, in inferiorità è avvolta. */
  numero: { avvolge: 0.15, avvolta: 0.1, adattaSotto: 0.85, adattaSopra: 1.15, adattaOgni: 3 },
  carica: {
    frontale: { linea: 1.25, quadrato: 0.7, lati: 1.3, dietro: 0.9, cavalieri: 1 },
    laterale: { linea: 1.5, quadrato: 1.1, lati: 1.7, dietro: 1.2, cavalieri: 1.2 },
    /** secondi di corsa per avere lo slancio, e quanto dura dal primo colpo */
    rincorsa: 1, slancio: 5,
    /** il quadrato con almeno questa coesione respinge la carica: ferita al cavaliere e coesione persa */
    quadrato: { soglia: 40, contraccolpo: 22, coesione: 20 },
    urto: { frontale: 8, laterale: 14, morale: 4 },
    intercettata: 15,
    sfondamento: 1.25,
  },
  /**
   * L'attacco dei barbari in campo aperto: i fanti davanti, gli arcieri dietro a coprirli. `dietro`: quanto spesso tengono gli arcieri
   * dietro invece che ai lati; `muove`: secondi prima di partire; `salva`: quanto più lontano arriva la salva, tirata in alto sopra i
   * loro fanti. `cavalleria` e `aspetta`, per i Romani: a che distanza dei fanti nemici parte la carica sul fianco, `sgancia` secondi dopo l'urto si ritira, e fin quando i fanti reggono fermi.
   */
  copertura: { dietro: 1, muove: 2, salva: 200, cavalleria: 430, sgancia: 1.5, aspetta: 30 },
  /** Conquista di un forte: gli arcieri romani tirano anche in alto, oltre le mura, su chi sta dentro. `gittata`: quanto più lontano arrivano così; `ogni`: secondi dopo i quali ognuno cambia fra chi è sulle mura e chi è dentro; `accosta`: di quanto si avvicinano più dello stretto necessario, per arrivare a tutti e due. */
  parabola: { gittata: 260, ogni: 6, accosta: 60 },
  /** La carica su barbari che avanzano ne spezza lo slancio: chi è entro `raggio` da un cavaliere che urta resta scosso per tanti secondi (barcolla e non colpisce), e l'esercito perde, una volta per carica, coesione e morale. */
  scompiglio: { raggio: 150, secondi: 4, coesione: 15, morale: 6 },
  /** I fanti barbari si lanciano sul nemico, e sulla porta quando ci va una squadra: da quanto lontano partono (in campo, e fra le mura), di quanto può riallontanarsi chi già corre, quanto più in fretta vanno, il passo di prima, e i secondi senza mischia per ripartire. */
  assalto: { parte: 420, parteMura: 230, continua: 70, fretta: 1.5, passo: 0.88, riposo: 15 },
  coesione: { perdite: 1.2, mischia: 0.04, recupero: 0.5, ritirata: 6, rottura: 30, fanti: 0.9, arcieri: 0.8, moraleRotta: 20 },
  morale: {
    /** peso delle perdite: in campo aperto, e per chi difende mura intatte */
    campo: 1.2, mura: 1.2,
    arcieriCampo: 0.5, arcieriMura: 0.25,
    repartoPerso: 10, repartoPreso: 5,
    ritirata: 2, ritirataMax: 75,
    controllo: 5,
    rotta: [[25, 0.05], [20, 0.15], [15, 0.3], [10, 0.6]] as [number, number][],
    certa: 10,
  },
  /** Punti al secondo di morale e metà di coesione, secondo il rapporto di forza ponderata. */
  pressione: [[0.5, -0.35], [0.7, -0.25], [0.85, -0.12], [1.15, 0], [1.3, 0.05], [1.5, 0.08], [Infinity, 0.12]] as [number, number][],
  cambio: { durata: 4, coesione: 8, attacco: 0.85 },
  forza: { fanti: 1, tiratori: 0.7, cavalieri: 1.5, macchine: 0 },
  /** Chi difende le mura da dentro subisce i colpi divisi per tanto: è la manopola degli assedi. */
  tenacia: { campo: 1, fortino: 1.12, conquista: 1 },
  /** Con almeno tanti uomini in più, una sortita non fa perdere la tenacia. */
  superiori: 1.1,
};
