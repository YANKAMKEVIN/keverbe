import { VALEURS } from './lettres';
import type { Plateau } from './plateau';

export const POINTS_PAR_COUP_RESTANT = 120;

export interface DetailPoints {
  readonly base: number;
  readonly multiplicateur: number;
  readonly rime: boolean;
  readonly serieRimes: number;
  readonly total: number;
}

/** Deux mots riment s'ils partagent leurs deux dernières lettres (et diffèrent). */
export function riment(a: string, b: string | null): boolean {
  if (!b || a === b || a.length < 3 || b.length < 3) return false;
  return a.slice(-2) === b.slice(-2);
}

export function multiplicateurLongueur(longueur: number): number {
  return Math.max(1, longueur - 2);
}

export function multiplicateurRime(serie: number): number {
  return serie <= 0 ? 1 : Math.min(3, 1 + 0.5 * serie);
}

/**
 * Points d'un mot : somme des lettres (sceau d'or = double) × (longueur − 2) × 10,
 * puis ×1,5 / ×2 / … ×3 pour une série de rimes consécutives.
 */
export function pointsMot(p: Plateau, chemin: readonly number[], mot: string, motPrecedent: string | null, seriePrecedente: number): DetailPoints {
  let base = 0;
  for (const i of chemin) {
    const t = p.tuiles[i];
    if (!t) continue;
    base += VALEURS[t.face] * (t.or ? 2 : 1);
  }
  const mult = multiplicateurLongueur(mot.length);
  const rime = riment(mot, motPrecedent);
  const serie = rime ? seriePrecedente + 1 : 0;
  const brut = 10 * base * mult * multiplicateurRime(serie);
  return { base, multiplicateur: mult, rime, serieRimes: serie, total: Math.round(brut / 5) * 5 };
}
