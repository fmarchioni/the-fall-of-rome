// Commander mode: the Roman general of each province that starts Roman. The player leads
// the battles of the chosen ones; the legates lead all the others.

/** By province id. */
export const GENERALS: readonly string[] = [
  'Flavio Stilicone', 'Flavio Ezio', 'Costantino III', 'Flavio Merobaude', 'Generido', 'Conte Bonifacio', 'Areobindo',
  'Arbazacio', 'Flavio Aspare', 'Fravitta', 'Aginteo', 'Flavio Anatolio', 'Massimino',
];
/** How many the player leads in person. */
export const LED = 2;

/** Strength of the Romans under a general chosen by the player: as if they were a tenth more. */
export const LED_STRENGTH = 1.1;

/** True when the player fights the battles of the province. Without a choice (older saves): all of them. */
export const ledByPlayer = (chosen: readonly number[] | undefined, province: number): boolean => !chosen || chosen.includes(province);
