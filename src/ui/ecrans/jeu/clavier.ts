import { lettresDeTouche } from '../../../core/saisie';
import { cheminPour } from '../../../core/solveur';
import type { ContexteJeu } from './contexte';

/**
 * Saisie au clavier (ordinateur) : on tape le mot, le chemin se dessine,
 * Entrée valide, Échap efface. Accents et ligatures sont acceptés (é → E, œ → OE).
 * Renvoie la fonction qui retire l'écouteur.
 */
export function installerClavier(ctx: ContexteJeu, soumettre: (chemin: readonly number[]) => void): () => void {
  const { partie, vue, hud, etat } = ctx;
  let frappe = '';
  const clavier = (e: KeyboardEvent): void => {
    if (document.querySelector('.voile, .dialogue') || etat.occupe || etat.fini) return;
    if (e.key === 'Escape') {
      frappe = '';
      vue.effacerSelection();
      hud.majApercu(vue, []);
      return;
    }
    if (e.key === 'Enter') {
      if (vue.selection.length) soumettre(vue.selection);
      frappe = '';
      return;
    }
    const lettres = lettresDeTouche(e.key);
    if (e.key === 'Backspace') frappe = frappe.slice(0, -1);
    else if (lettres) frappe += lettres;
    else return;
    e.preventDefault();
    const c = frappe ? cheminPour(partie.plateau, frappe) : null;
    vue.definirSelection(c ?? []);
    if (c) hud.majApercu(vue, c);
    else {
      hud.majApercu(vue, []);
      if (frappe) hud.apercuTexte(frappe, 'introuvable sur le plateau', 'introuvable');
    }
  };
  window.addEventListener('keydown', clavier);
  return () => window.removeEventListener('keydown', clavier);
}
