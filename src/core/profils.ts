import type { ProfilBot } from './bot';
import type { Dictionnaire } from './dictionnaire';

/** Joueur de référence : vocabulaire courant, mots de 6 lettres au plus. */
export const PROFIL_HUMAIN = (courants: Dictionnaire): ProfilBot => ({ vocabulaire: courants, longueurMax: 6 });
