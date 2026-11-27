import type { Objectif } from './objectifs';
import type { CreationPlateau } from './plateau';

export type Mode = 'campagne' | 'quotidien' | 'libre';

export interface NiveauDef {
  readonly id: string;
  readonly mode: Mode;
  /** Numéro global (1..120) en campagne, 0 sinon. */
  readonly numero: number;
  /** Index d'atelier (0..7). */
  readonly chapitre: number;
  readonly graine: number;
  readonly plateau: CreationPlateau;
  /** Nombre de mots autorisés (Infinity en partie libre). */
  readonly coups: number;
  readonly objectifs: readonly Objectif[];
  readonly plombsATomber: number;
  readonly plombsMax: number;
  /** Seuils de score pour 2 et 3 étoiles. */
  readonly etoiles: readonly [number, number];
  /** Niveau qui se termine seulement quand les coups sont épuisés (défi du jour). */
  readonly jusquAuBout?: boolean;
}
