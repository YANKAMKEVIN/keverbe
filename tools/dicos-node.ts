import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Dictionnaire } from '../src/core/dictionnaire';

const racine = fileURLToPath(new URL('..', import.meta.url));

/** Charge les dictionnaires depuis le disque (outils et tests Node). */
export function chargerDicos(): { mots: Dictionnaire; courants: Dictionnaire } {
  return {
    mots: Dictionnaire.depuisCode(readFileSync(`${racine}src/data/mots.txt`, 'ascii')),
    courants: Dictionnaire.depuisCode(readFileSync(`${racine}src/data/courants.txt`, 'ascii')),
  };
}
