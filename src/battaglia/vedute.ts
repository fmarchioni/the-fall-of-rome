// Dal piano di gioco (sim.ts) allo schermo. Il motore non sa niente di tutto questo.
// Campo aperto: visto di fronte e specchiato, così i nemici arrivano da ovest.
// Assedio: isometrico, col fronte della città rivolto a sud-ovest e i nemici in basso a sinistra.
import { MURO_E, MURO_N, MURO_S, MURO_X, PIANO, type Scenario } from './sim';

export interface Punto { x: number; y: number }
export interface Rettangolo { x: number; y: number; w: number; h: number }
export interface Veduta {
  /** dal piano allo schermo */
  p(x: number, y: number): Punto;
  /** dallo schermo al piano */
  inversa(x: number, y: number): Punto;
  /** una direzione del piano, sullo schermo */
  d(dx: number, dy: number): Punto;
  /** scala dei soldati (sprite a 47 px per metro) */
  scala: number;
  /** pixel per unità del piano: ombre e simili */
  k: number;
  /** ciò che si deve sempre vedere, e tutto il mondo dipinto */
  scena: Rettangolo;
  mondo: Rettangolo;
}

const A = Math.SQRT1_2;
const VISTE: Record<'campo' | 'fortino', Veduta> = {
  campo: {
    p: (x, y) => ({ x: PIANO.campo.w - x, y }),
    inversa: (x, y) => ({ x: PIANO.campo.w - x, y }),
    d: (dx, dy) => ({ x: -dx, y: dy }),
    scala: 0.66, k: 1,
    scena: { x: 0, y: -90, w: PIANO.campo.w, h: PIANO.campo.h + 100 },
    mondo: { x: -650, y: -560, w: PIANO.campo.w + 1300, h: 1800 },
  },
  fortino: {
    p: (x, y) => ({ x: A * (y - x), y: (A / 2) * (y + x) }),
    inversa: (x, y) => ({ x: (y / (A / 2) - x / A) / 2, y: (y / (A / 2) + x / A) / 2 }),
    d: (dx, dy) => ({ x: A * (dy - dx), y: (A / 2) * (dy + dx) }),
    scala: 0.48, k: 0.73,
    scena: { x: -960, y: -20, w: 1610, h: 830 },
    mondo: { x: -1700, y: -620, w: 3100, h: 2100 },
  },
};
/** Il fortino dei barbari si guarda come la città: chi assale arriva sempre dal basso a sinistra. */
export const VEDUTE: Record<Scenario, Veduta> = { ...VISTE, conquista: VISTE.fortino };

/**
 * Strati dell'assedio, dal più lontano: 0 dietro la città, 1 mura di fondo, 2 dentro, 3 mura davanti, 4 fuori davanti.
 * Dentro uno strato si disegna per x + y crescenti.
 */
export const strato = (x: number, y: number): number =>
  x <= MURO_E || (y <= MURO_N && x <= MURO_X) ? 0 : x < MURO_X && y < MURO_S ? 2 : 4;
