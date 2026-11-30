/**
 * Focus clavier des fenêtres (modales, dialogue de Madame Virgule) : le focus entre dans
 * la fenêtre, Tab y tourne en boucle sans s'échapper vers l'écran de dessous, Échap la
 * ferme si elle le permet, et le focus revient à l'élément d'origine à la fermeture.
 */
const FOCUSABLES = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function focusables(conteneur: HTMLElement): HTMLElement[] {
  return [...conteneur.querySelectorAll<HTMLElement>(FOCUSABLES)].filter((el) => !el.closest('[hidden]'));
}

/** Piège le focus dans `conteneur` ; renvoie la fonction qui le libère (et rend le focus). */
export function pieger(conteneur: HTMLElement, surEchap?: () => void): () => void {
  const origine = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (!conteneur.hasAttribute('tabindex')) conteneur.setAttribute('tabindex', '-1');
  const clavier = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && surEchap) {
      e.preventDefault();
      e.stopPropagation();
      surEchap();
      return;
    }
    if (e.key !== 'Tab') return;
    const liste = focusables(conteneur);
    if (!liste.length) {
      e.preventDefault();
      conteneur.focus();
      return;
    }
    const premier = liste[0]!;
    const dernier = liste[liste.length - 1]!;
    const actif = document.activeElement;
    if (e.shiftKey && (actif === premier || !conteneur.contains(actif))) {
      e.preventDefault();
      dernier.focus();
    } else if (!e.shiftKey && (actif === dernier || !conteneur.contains(actif))) {
      e.preventDefault();
      premier.focus();
    }
  };
  // Écoute sur le document : même un focus resté hors de la fenêtre (clic sur le fond) y revient.
  document.addEventListener('keydown', clavier, true);
  // Le contenu est souvent ajouté juste après l'ouverture : on vise le premier bouton utile
  // (pas la croix de fermeture) une fois la fenêtre remplie.
  conteneur.focus({ preventScroll: true });
  let libre = false;
  queueMicrotask(() => {
    if (libre || (document.activeElement !== conteneur && conteneur.contains(document.activeElement))) return;
    const liste = focusables(conteneur);
    (liste.find((el) => !el.classList.contains('fermer')) ?? liste[0] ?? conteneur).focus({ preventScroll: true });
  });
  return () => {
    if (libre) return;
    libre = true;
    document.removeEventListener('keydown', clavier, true);
    if (origine?.isConnected && conteneur.contains(document.activeElement)) origine.focus({ preventScroll: true });
    else if (conteneur.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  };
}
