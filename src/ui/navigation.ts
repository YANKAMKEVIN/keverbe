import type { NiveauDef } from '../core/niveau';

/** Registre de navigation (évite les dépendances circulaires entre écrans). */
export const nav = {
  titre: (): void => {},
  carte: (_chapitre?: number): void => {},
  jeu: (_def: NiveauDef): void => {},
  defi: (): void => {},
  libre: (): void => {},
  lexique: (): void => {},
  reglages: (): void => {},
  fin: (): void => {},
};
