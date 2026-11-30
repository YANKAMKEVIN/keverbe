import { FORMES, trous } from './campagne';
import type { NiveauDef } from './niveau';
import { creerRng, hacher } from './rng';

export const COUPS_DEFI = 12;

/** Date locale au format AAAA-MM-JJ. */
export function cleDuJour(date: Date = new Date()): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const j = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${j}`;
}

/** Clé du jour d'un défi (celle de son plateau, pas celle de l'horloge au moment où il se termine). */
export function cleDuDefi(def: Pick<NiveauDef, 'id'>): string {
  return def.id.startsWith('defi-') ? def.id.slice(5) : cleDuJour();
}

/** Date locale (midi) correspondant à une clé AAAA-MM-JJ. */
export function dateDeCle(cle: string): Date {
  return new Date(+cle.slice(0, 4), +cle.slice(5, 7) - 1, +cle.slice(8, 10), 12);
}

/** Nombre de jours entre deux clés (b − a). */
export function ecartJours(a: string, b: string): number {
  const da = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const db = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((db - da) / 86_400_000);
}

/** Défi du jour : même plateau pour tout le monde, 12 mots pour faire le meilleur score. */
export function defiDuJour(cle: string): NiveauDef {
  const graine = hacher(`keverbe-defi-${cle}`);
  const rng = creerRng(graine);
  const d = { cols: 7, lignes: 7 };
  const forme = FORMES[rng.int(FORMES.length)]!;
  return {
    id: `defi-${cle}`,
    mode: 'quotidien',
    numero: 0,
    chapitre: 0,
    graine,
    plateau: { cols: d.cols, lignes: d.lignes, trous: trous(forme, d), pOr: 0.09 },
    coups: COUPS_DEFI,
    objectifs: [],
    plombsATomber: 0,
    plombsMax: 0,
    etoiles: [0, 0],
    jusquAuBout: true,
  };
}

/** Partie libre : sans limite de coups, pour le plaisir. */
export function partieLibre(graine: number): NiveauDef {
  return {
    id: `libre-${graine}`,
    mode: 'libre',
    numero: 0,
    chapitre: 0,
    graine,
    plateau: { cols: 7, lignes: 8, pOr: 0.06 },
    coups: Number.POSITIVE_INFINITY,
    objectifs: [],
    plombsATomber: 0,
    plombsMax: 0,
    etoiles: [0, 0],
    jusquAuBout: true,
  };
}

export type Medaille = 'or' | 'argent' | 'bronze' | null;

/** Médaille du défi, relative au score de Madame Virgule (le bot de référence). */
export function medailleDefi(score: number, scoreVirgule: number): Medaille {
  if (scoreVirgule <= 0) return null;
  if (score >= scoreVirgule) return 'or';
  if (score >= scoreVirgule * 0.75) return 'argent';
  if (score >= scoreVirgule * 0.45) return 'bronze';
  return null;
}
