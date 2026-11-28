import { sontVoisines } from './hex';
import { type Plateau, estSelectionnable } from './plateau';

/** Résultat d'un ajout de case au chemin en cours. */
export type Ajout = 'ajoutee' | 'retour' | null;

/** Résultat d'un appui (doigt posé) sur une case. */
export type Appui =
  /** Appui sur la dernière lettre en mode « appuis successifs » : on valide. */
  | 'soumettre'
  /** Appui sur une lettre déjà choisie : le chemin est raccourci jusqu'à elle. */
  | 'tronquee'
  /** La lettre prolonge le chemin en cours. */
  | 'ajoutee'
  /** Un nouveau chemin commence (éventuellement vide si la case n'est pas jouable). */
  | 'nouvelle';

/**
 * Logique pure de sélection d'un chemin de lettres voisines (sans DOM) :
 * glisser, retour arrière en repassant sur l'avant-dernière lettre,
 * mode « appuis successifs » (touche par touche, puis la dernière pour valider).
 */
export class SelectionChemin {
  private liste: number[] = [];

  constructor(private readonly plateau: Plateau) {}

  get chemin(): readonly number[] {
    return this.liste;
  }

  definir(chemin: readonly number[]): void {
    this.liste = [...chemin];
  }

  vider(): void {
    this.liste = [];
  }

  /** Ajoute une case au chemin (glisser). */
  ajouter(i: number): Ajout {
    if (!estSelectionnable(this.plateau.tuiles[i] ?? null)) return null;
    const n = this.liste.length;
    if (n > 0 && this.liste[n - 1] === i) return null;
    // Retour arrière : revenir sur l'avant-dernière lettre retire la dernière.
    if (n >= 2 && this.liste[n - 2] === i) {
      this.liste.pop();
      return 'retour';
    }
    if (this.liste.includes(i)) return null;
    if (n > 0 && !sontVoisines(this.plateau, this.liste[n - 1]!, i)) return null;
    this.liste.push(i);
    return 'ajoutee';
  }

  /**
   * Doigt posé sur une case. `glisse` indique qu'un glissement est en cours
   * (le mode « appuis successifs » ne s'applique alors pas).
   */
  appui(i: number, glisse: boolean): Appui {
    const n = this.liste.length;
    if (n > 0 && !glisse) {
      if (this.liste[n - 1] === i) return 'soumettre';
      const k = this.liste.indexOf(i);
      if (k >= 0) {
        this.liste.length = k + 1;
        return 'tronquee';
      }
      if (sontVoisines(this.plateau, this.liste[n - 1]!, i) && this.ajouter(i) === 'ajoutee') return 'ajoutee';
    }
    this.liste = [];
    this.ajouter(i);
    return 'nouvelle';
  }
}
