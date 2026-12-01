import type { Objectif } from './objectifs';

/**
 * Les mots du bilan : titres de victoire qui varient, phrase qui nomme l'exploit de la partie,
 * et raison précise d'une défaite. Tout est déterministe (même partie, mêmes mots).
 */
export const TITRES_VICTOIRE: Readonly<Record<1 | 2 | 3, readonly string[]>> = {
  1: ['Bien joué', 'Atelier rangé'],
  2: ['Très bien joué', 'Belle plume !', 'Joliment tourné'],
  3: ['Parfait !', 'Magistral !', 'Sans une rature !'],
};

/** Milliers séparés d'une espace fine insécable, comme partout dans le jeu. */
const nombre = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u202f');

/** Le titre change d'un niveau à l'autre et d'un score à l'autre, jamais au hasard. */
export function titreVictoire(etoiles: 0 | 1 | 2 | 3, numero: number, score = 0): string {
  const choix = TITRES_VICTOIRE[etoiles === 0 ? 1 : etoiles];
  return choix[(numero + score) % choix.length] ?? choix[0]!;
}

export interface Exploits {
  readonly meilleurMot: { readonly mot: string; readonly points: number } | null;
  readonly plusLong: string | null;
  readonly rimes: number;
  readonly meilleureSerie: number;
  /** Mots encore disponibles à la victoire (0 en partie sans limite). */
  readonly coupsRestants: number;
}

/** Une seule phrase, celle de l'exploit le plus remarquable de la partie. */
export function phrasePerformance(e: Exploits): string {
  if (e.meilleureSerie >= 3) return `${e.meilleureSerie} rimes d'affilée, quelle oreille !`;
  if (e.plusLong && e.plusLong.length >= 7) return `« ${e.plusLong} », un mot de ${e.plusLong.length} lettres !`;
  if (e.coupsRestants >= 3) return `Fini avec ${e.coupsRestants} mots d'avance.`;
  if (e.rimes >= 2) return `${e.rimes} rimes dans la partie.`;
  if (e.meilleurMot) return `« ${e.meilleurMot.mot} » t'a rapporté ${nombre(e.meilleurMot.points)} points.`;
  return 'Chaque mot a compté.';
}

const MANQUE: Readonly<Record<Objectif['type'], readonly [string, string]>> = {
  score: ['point', 'points'],
  or: ["sceau d'or", "sceaux d'or"],
  encre: ["tache d'encre", "taches d'encre"],
  plomb: ['plomb', 'plombs'],
  cire: ['cachet de cire', 'cachets de cire'],
  long: ['mot long', 'mots longs'],
  rime: ['rime', 'rimes'],
};

/** Pourquoi la partie est perdue : l'objectif manqué le plus proche du but, en clair. */
export function raisonDefaite(objectifs: readonly Objectif[], progres: readonly number[]): string {
  let pire: { o: Objectif; manque: number; part: number } | null = null;
  objectifs.forEach((o, k) => {
    const manque = o.cible - (progres[k] ?? 0);
    if (manque <= 0) return;
    const part = manque / o.cible;
    if (!pire || part < pire.part) pire = { o, manque, part };
  });
  const p = pire as { o: Objectif; manque: number; part: number } | null;
  if (!p) return 'Plus de mots disponibles.';
  const [un, plusieurs] = MANQUE[p.o.type];
  const quoi = p.o.type === 'long' ? `${p.manque > 1 ? 'mots' : 'mot'} de ${p.o.longueur} lettres ou plus` : p.manque > 1 ? plusieurs : un;
  return `Plus de mots disponibles : il te manquait ${nombre(p.manque)} ${quoi}.`;
}
