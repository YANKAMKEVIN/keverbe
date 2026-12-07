/**
 * Habillage « atelier d'imprimerie » : les pièces d'interface faites de la matière du jeu
 * (caractères de plomb, composteur, casse, tampon). Les styles sont dans src/styles/atelier.css.
 */
import { h } from './dom';

/** Le verbe du jeu : on ne « joue » pas dans une imprimerie, on compose. */
export const VERBE = 'Composer';

/**
 * Bouton principal de l'accueil : le libellé composé lettre à lettre en caractères de plomb,
 * serrés dans un composteur. Le nom accessible reste le mot entier.
 */
export function boutonCompose(texte: string, action: () => void): HTMLButtonElement {
  const b = h('button.btn.primaire.composteur', { type: 'button', 'aria-label': texte },
    ...[...texte].map((lettre) => h('span.car', { 'aria-hidden': 'true' }, lettre)));
  b.addEventListener('click', action);
  return b;
}

/** Coup de tampon à l'encre rouge (décor : le sens est déjà porté par le texte voisin). */
export function tampon(texte: string): HTMLElement {
  return h('span.tampon', { 'aria-hidden': 'true' }, texte);
}

/** Ordre des cassetins d'une casse parisienne, haut de casse puis bas de casse (extrait). */
const CASSETINS = 'ABCDEFG HIKLMNO PQRSTVX âêîôûéè ctsmnai dulopqr bfghjyz';

/** La casse vue de dessus : des cassetins, un caractère au fond de certains (décor de l'accueil). */
export function casse(): HTMLElement {
  const cases = [...CASSETINS.replace(/ /g, '')].map((c, k) => h('i', {}, (k * 7) % 5 === 3 ? '' : c));
  return h('div.casse', { 'aria-hidden': 'true' }, ...cases);
}
