/**
 * Bouton retour d'Android, sans dépendance au navigateur (testé tel quel). Il défait la dernière
 * chose ouverte : il fait avancer Madame Virgule, ferme la fenêtre ouverte (comme Échap ou sa
 * croix), ouvre la pause en partie, ramène à l'accueil depuis les autres écrans, et ne quitte
 * l'appli que depuis l'accueil.
 */
export type ActionRetour = 'quitter' | 'dialogue' | 'fermer' | 'rien' | 'pause' | 'accueil';

export interface EtatRetour {
  /** Écran affiché : titre (accueil), carte, jeu, defi, lexique, reglages, fin. */
  ecran: string;
  /** Une fenêtre est ouverte ; `fermable` : elle a sa croix (le bilan de niveau n'en a pas). */
  fenetre: 'fermable' | 'bloquee' | null;
  /** Madame Virgule parle. */
  dialogue: boolean;
}

export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.dialogue) return 'dialogue';
  if (e.fenetre === 'fermable') return 'fermer';
  // Bilan de niveau : on choisit à son bouton (rejouer, suivant, carte), le retour ne décide pas.
  if (e.fenetre === 'bloquee') return 'rien';
  if (e.ecran === 'titre') return 'quitter';
  if (e.ecran === 'jeu') return 'pause';
  return 'accueil';
}
