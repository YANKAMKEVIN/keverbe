import { centre } from './hex';
import type { Plateau } from './plateau';
import type { SelectionChemin } from './selection';

/** Doigt (ou souris) posé : identifiant de pointeur et position en unités de rayon de case (R = 1). */
export interface Pointeur {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

/** Tolérance au toucher : un doigt posé un peu à côté d'une case la choisit quand même. */
export const TOLERANCE_APPUI = 0.95;
/** Tolérance réduite en glissant, pour pouvoir passer en diagonale entre deux cases. */
export const TOLERANCE_GLISSE = 0.72;

/** Case occupée la plus proche d'un point (unités de rayon), ou null au-delà de `tolerance`. */
export function caseSous(plateau: Plateau, x: number, y: number, tolerance: number): number | null {
  let meilleur: number | null = null;
  let dMin = Infinity;
  for (let i = 0; i < plateau.tuiles.length; i++) {
    if (!plateau.tuiles[i]) continue;
    const c = centre(plateau, i);
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < dMin) {
      dMin = d;
      meilleur = i;
    }
  }
  return dMin <= tolerance ? meilleur : null;
}

export interface RappelsGestes {
  /** Le chemin a changé (aperçu du mot). */
  onChange(chemin: readonly number[]): void;
  /** Le mot est proposé (doigt levé après un glisser, ou appui sur la dernière lettre). */
  onSoumettre(chemin: readonly number[]): void;
  /** Une lettre vient d'être ajoutée, au rang donné (son, vibration). */
  onSelectionTuile(rang: number): void;
  /** Mode joker : un appui désigne une case au lieu de la sélectionner. */
  onDesigner?: (idx: number) => void;
  /** Le geste est annulé par le système (appel entrant, défilement…) : la vue efface la sélection. */
  onAnnuler(): void;
}

/**
 * Gestes sur le plateau, sans DOM : un seul doigt actif à la fois (un deuxième doigt
 * est ignoré), glisser avec retour arrière, appuis successifs, relâcher n'importe où
 * (même hors du plateau : le pointeur est capturé) pour proposer le mot, annulation système.
 * La vue traduit les évènements pointeur en appels à `bas`, `deplacer`, `haut`, `annuler`.
 */
export class GestesPlateau {
  /** Pendant une animation : aucun geste n'est pris en compte. */
  verrou = false;
  /** Mode joker (désignation d'une case). */
  modeDesignation = false;
  private actif: number | null = null;
  private depart: number | null = null;
  private glisse = false;
  private bouge = false;

  constructor(
    private readonly plateau: Plateau,
    private readonly sel: SelectionChemin,
    private readonly rappels: RappelsGestes,
  ) {}

  /** Identifiant du doigt suivi, ou null. */
  get pointeurActif(): number | null {
    return this.actif;
  }

  private get chemin(): readonly number[] {
    return this.sel.chemin;
  }

  /**
   * Doigt posé. Renvoie vrai si le geste est pris en charge : la vue doit alors
   * empêcher le comportement par défaut et capturer le pointeur.
   */
  bas(p: Pointeur): boolean {
    if (this.verrou || this.actif !== null) return false;
    const i = caseSous(this.plateau, p.x, p.y, TOLERANCE_APPUI);
    if (i === null) return false;
    if (this.modeDesignation) {
      this.rappels.onDesigner?.(i);
      return true;
    }
    this.actif = p.id;
    this.bouge = false;
    this.depart = i;
    const avant = this.chemin.length;
    // Mode « appuis successifs » : une sélection en cours se prolonge ou se valide.
    const r = this.sel.appui(i, this.glisse);
    if (r === 'soumettre') {
      this.depart = null;
      this.rappels.onSoumettre(this.chemin);
      return true;
    }
    if (r === 'ajoutee') this.rappels.onSelectionTuile(this.chemin.length - 1);
    else if (r === 'nouvelle' && this.chemin.length > 0) this.rappels.onSelectionTuile(0);
    // Toujours notifier (même un chemin vidé sur une case injouable, pour effacer l'aperçu).
    if (r !== 'nouvelle' || this.chemin.length > 0 || avant > 0) this.rappels.onChange(this.chemin);
    return true;
  }

  /** Doigt déplacé (seul le doigt suivi compte). */
  deplacer(p: Pointeur): void {
    if (p.id !== this.actif || this.verrou || this.depart === null) return;
    const i = caseSous(this.plateau, p.x, p.y, TOLERANCE_GLISSE);
    if (i === null || i === this.chemin[this.chemin.length - 1]) return;
    this.bouge = true;
    this.glisse = true;
    const r = this.sel.ajouter(i);
    if (r === 'ajoutee') this.rappels.onSelectionTuile(this.chemin.length - 1);
    if (r) this.rappels.onChange(this.chemin);
  }

  /** Doigt levé, où que ce soit : après un glisser, le mot est proposé. */
  haut(p: Pointeur): void {
    this.terminer(p.id, false);
  }

  /** Geste annulé par le système : la sélection glissée est abandonnée. */
  annuler(p: Pointeur): void {
    this.terminer(p.id, true);
  }

  private terminer(id: number, annule: boolean): void {
    if (id !== this.actif) return;
    this.actif = null;
    if (this.glisse && this.bouge) {
      if (annule) {
        this.sel.vider();
        this.rappels.onAnnuler();
        this.rappels.onChange(this.chemin);
      } else if (this.chemin.length > 0) this.rappels.onSoumettre(this.chemin);
    }
    this.glisse = false;
    this.depart = null;
  }
}
