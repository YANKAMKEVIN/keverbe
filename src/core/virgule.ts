import { jouerJusquAuBout } from './bot';
import type { Dictionnaire } from './dictionnaire';
import type { NiveauDef } from './niveau';
import { Partie } from './partie';
import { PROFIL_HUMAIN } from './profils';

/**
 * Score de Madame Virgule (le joueur de référence) sur un niveau : le robot au
 * vocabulaire courant le joue jusqu'au bout. Déterministe (graine du niveau).
 */
export function scoreVirgule(def: NiveauDef, mots: Dictionnaire, courants: Dictionnaire): number {
  const p = new Partie(def, mots);
  jouerJusquAuBout(p, PROFIL_HUMAIN(courants), mots);
  return p.score;
}
