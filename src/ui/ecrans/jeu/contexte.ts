import type { Chapitre } from '../../../core/chapitres';
import type { NiveauDef } from '../../../core/niveau';
import type { Partie } from '../../../core/partie';
import type { App, Dicos } from '../../app';
import type { VuePlateau } from '../../plateauVue';
import type { Hud } from './hud';

/** État partagé par les modules de l'écran de jeu. */
export interface EtatJeu {
  /** Partie terminée (plus aucune entrée acceptée). */
  fini: boolean;
  /** Animation ou action en cours. */
  occupe: boolean;
  /** Score de Madame Virgule au défi du jour, calculé en différé. */
  scoreVirgule: number | null;
  /** Mots et rimes déjà comptés au lexique (une partie relancée par « +5 mots » finit deux fois). */
  motsEnregistres: number;
  rimesEnregistrees: number;
}

export interface ContexteJeu {
  readonly app: App;
  readonly def: NiveauDef;
  readonly dicos: Dicos;
  readonly partie: Partie;
  readonly chapitre: Chapitre;
  readonly campagne: boolean;
  readonly racine: HTMLElement;
  readonly hud: Hud;
  readonly vue: VuePlateau;
  readonly etat: EtatJeu;
}

/** Verrouille ou libère les entrées pendant une animation. */
export function occuper(ctx: ContexteJeu, oui: boolean): void {
  ctx.etat.occupe = oui;
  ctx.vue.verrou = oui;
}
