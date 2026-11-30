import { lettresDeTouche } from '../../../core/saisie';
import { cheminPour } from '../../../core/solveur';
import type { ContexteJeu } from './contexte';

/**
 * Saisie au clavier (ordinateur) : on tape le mot, le chemin se dessine,
 * Entrée valide, Échap efface. Accents et ligatures sont acceptés (é → E, œ → OE).
 * Joker : on tape la lettre à changer puis Entrée ; Échap annule la désignation.
 * Renvoie la fonction qui retire l'écouteur.
 */
export function installerClavier(ctx: ContexteJeu, soumettre: (chemin: readonly number[]) => void, designer: (idx: number) => void): () => void {
  const { partie, vue, hud, etat, racine } = ctx;
  let frappe = '';
  const clavier = (e: KeyboardEvent): void => {
    if (document.querySelector('.voile, .dialogue') || etat.occupe || etat.fini) return;
    if (e.key === 'Escape') {
      frappe = '';
      vue.effacerSelection();
      hud.majApercu(vue, []);
      if (vue.modeDesignation) {
        vue.modeDesignation = false;
        racine.classList.remove('designation');
      }
      return;
    }
    if (e.key === 'Enter') {
      const choix = vue.selection;
      frappe = '';
      if (!choix.length) return; // rien de tapé : Entrée garde son rôle sur le bouton qui a le focus
      // Sinon Entrée « appartient » au mot : elle ne doit pas aussi presser le bouton
      // qui a le focus (un bonus touché juste avant serait dépensé par erreur).
      e.preventDefault();
      if (vue.modeDesignation) {
        if (choix.length === 1) {
          vue.effacerSelection();
          designer(choix[0]!);
        }
        return;
      }
      soumettre(choix);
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
