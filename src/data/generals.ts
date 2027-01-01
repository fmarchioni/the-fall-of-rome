// Commander mode: the Roman general of each province that starts Roman. The player leads
// the battles of the chosen ones; the legates lead all the others.

/**
 * By province id: who commands, and from which turn on. Only the name changes, the portrait stays.
 * Men of those years, near the real dates: where no name is known the nearest one serves longer,
 * and in Britannia after 411 they are figures of the tradition. No one is in two places at once.
 * Nobody here leads the enemies too (HISTORY).
 */
export const GENERALS: readonly (readonly (readonly [from: number, name: string])[])[] = [
  /* Italia */ [[395, 'Flavio Stilicone'], [410, 'Flavio Costanzo'], [425, 'Flavio Felice'], [430, 'Flavio Ezio'], [455, 'Ricimero'], [475, 'Flavio Oreste']],
  /* Gallia */ [[395, 'Cariobaude'], [410, 'Flavio Gaudenzio'], [425, 'Flavio Ezio'], [430, 'Litorio'], [440, 'Eparchio Avito'], [455, 'Egidio'], [465, 'Siagrio']],
  /* Britannia */ [[395, 'Marco'], [405, 'Costantino III'], [415, 'Vortigern'], [455, 'Ambrosio Aureliano']],
  /* Hispania */ [[395, 'Didimo'], [410, 'Geronzio'], [415, 'Asterio'], [430, 'Censorio'], [440, 'Flavio Merobaude'], [445, 'Vito'], [455, 'Nepoziano'], [465, 'Arborio'], [470, 'Vincenzo']],
  /* Illyria */ [[395, 'Flavio Giovio'], [410, 'Generido'], [455, 'Marcellino'], [470, 'Giulio Nepote']],
  /* Africa */ [[395, 'Mascezel'], [400, 'Giovanni'], [410, 'Eracliano'], [415, 'Conte Bonifacio'], [435, 'Flavio Sigisvulto'], [455, 'Eraclio di Edessa']],
  /* Pontus */ [[395, 'Flavio Varane'], [420, 'Areobindo'], [450, 'Flavio Zenone'], [455, 'Dagalaifo']],
  /* Asia */ [[395, 'Arbazacio'], [425, 'Procopio'], [470, 'Zenone l’Isaurico']],
  /* Thracia */ [[395, 'Fravitta'], [405, 'Flavio Costante'], [420, 'Flavio Plinta'], [430, 'Flavio Aspare'], [475, 'Armato']],
  /* Macedonia */ [[395, 'Timasio'], [410, 'Erculio'], [445, 'Arnegisclo'], [450, 'Antemio'], [470, 'Sabiniano']],
  /* Dacia */ [[395, 'Aginteo'], [465, 'Anagasto']],
  /* Orientis */ [[395, 'Addeo'], [435, 'Flavio Anatolio'], [450, 'Ardaburio'], [470, 'Illo']],
  /* Aegyptus */ [[395, 'Massimino'], [455, 'Floro']],
];
/** Who commands the province in that year. Undefined for the provinces that start outside the empire. */
export const generalOf = (province: number, year: number): string | undefined =>
  GENERALS[province]?.reduce((name, [from, who]) => (from <= year ? who : name), GENERALS[province][0][1]);

/** How many the player leads in person. */
export const LED = 2;

/** Strength of the Romans under a general chosen by the player: as if they were a tenth more. */
export const LED_STRENGTH = 1.1;

/** True when the player fights the battles of the province. Without a choice (older saves): all of them. */
export const ledByPlayer = (chosen: readonly number[] | undefined, province: number): boolean => !chosen || chosen.includes(province);
