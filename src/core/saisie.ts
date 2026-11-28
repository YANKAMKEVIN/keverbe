/**
 * Normalisation de la saisie au clavier, alignée sur le dictionnaire
 * (tools/build_dict.py) : ligatures dépliées (Œ → OE, Æ → AE), accents et
 * cédille retirés, puis seules les lettres A-Z sont conservées.
 */
export function normaliserSaisie(texte: string): string {
  return texte
    .toUpperCase()
    .replace(/Œ/g, 'OE')
    .replace(/Æ/g, 'AE')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Z]/g, '');
}

/** Lettres apportées par une touche du clavier ('' si la touche n'est pas une lettre). */
export function lettresDeTouche(touche: string): string {
  // Les touches spéciales (« Enter », « Shift »…) ont un nom de plusieurs caractères.
  if ([...touche].length !== 1) return '';
  return normaliserSaisie(touche);
}
