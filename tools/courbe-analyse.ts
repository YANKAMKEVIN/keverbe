/**
 * Analyse de la courbe de difficulté (logique pure, testée dans tests/unit/courbe.test.ts) :
 * pour chaque mesure, on compare un niveau à la médiane de ses voisins ; un écart
 * anormalement grand (score robuste, fondé sur la médiane des écarts absolus) le signale.
 */

export interface MesureNiveau {
  readonly numero: number;
  readonly chapitre: number;
  /** Mots accordés par le calibrage. */
  readonly coups: number;
  /** Mots qu'il faut au joueur de référence (vocabulaire courant, 6 lettres max) pour gagner, ou null s'il échoue. */
  readonly besoinReference: number | null;
  /** Idem pour un débutant (vocabulaire courant, 4 lettres max). */
  readonly besoinDebutant: number | null;
  /** Mots courants jouables sur le plateau de départ. */
  readonly motsCourantsDepart: number;
  /** Étoiles obtenues par le joueur de référence avec les mots accordés (0 à 3). */
  readonly etoilesReference: number;
}

export interface Signal {
  readonly numero: number;
  readonly mesure: string;
  readonly valeur: number;
  readonly attendu: number;
  /** Écart en unités robustes (≈ écarts-types) ; positif = plus dur que les voisins. */
  readonly z: number;
  readonly sens: 'plus dur' | 'plus facile';
}

export interface Alerte {
  readonly numero: number;
  readonly raison: string;
}

/** Plafond des tensions : un échec compte comme « tous les mots et au-delà ». */
export const TENSION_ECHEC = 1.5;

/** Tension = part des mots accordés qu'il faut pour gagner (1 = pile, au-delà = impossible). */
export function tension(besoin: number | null, coups: number): number {
  return besoin === null ? TENSION_ECHEC : Math.min(TENSION_ECHEC, besoin / coups);
}

export function mediane(xs: readonly number[]): number {
  if (xs.length === 0) return Number.NaN;
  const t = [...xs].sort((a, b) => a - b);
  const m = t.length >> 1;
  return t.length % 2 ? t[m]! : (t[m - 1]! + t[m]!) / 2;
}

/**
 * Tendance locale : médiane des voisins dans une fenêtre de ±rayon, le niveau lui-même exclu.
 * Avec `groupes`, seuls les voisins du même groupe comptent (même atelier, même mécanique).
 */
export function tendanceLocale(valeurs: readonly number[], rayon: number, groupes?: readonly number[]): number[] {
  return valeurs.map((_, i) => {
    const voisins: number[] = [];
    for (let k = Math.max(0, i - rayon); k <= Math.min(valeurs.length - 1, i + rayon); k++) {
      if (k !== i && (!groupes || groupes[k] === groupes[i])) voisins.push(valeurs[k]!);
    }
    return mediane(voisins);
  });
}

/**
 * Niveaux hors courbe pour une mesure. `plusGrandEstPlusDur` oriente le sens ;
 * `seuil` est le score robuste au-delà duquel on signale (2,5 par défaut).
 */
export function horsCourbe(
  numeros: readonly number[],
  valeurs: readonly number[],
  mesure: string,
  options: { rayon?: number; seuil?: number; plusGrandEstPlusDur?: boolean; echelleMin?: number; groupes?: readonly number[] } = {},
): Signal[] {
  const { rayon = 5, seuil = 2.5, plusGrandEstPlusDur = true, echelleMin = 0.02, groupes } = options;
  const attendus = tendanceLocale(valeurs, rayon, groupes);
  const residus = valeurs.map((v, i) => v - attendus[i]!);
  // Échelle robuste : 1,4826 × médiane des écarts absolus (≈ écart-type pour une loi normale).
  const echelle = Math.max(echelleMin, 1.4826 * mediane(residus.map((r) => Math.abs(r - mediane(residus)))));
  const signaux: Signal[] = [];
  residus.forEach((r, i) => {
    const z = (plusGrandEstPlusDur ? r : -r) / echelle;
    if (Math.abs(z) < seuil) return;
    signaux.push({ numero: numeros[i]!, mesure, valeur: valeurs[i]!, attendu: attendus[i]!, z, sens: z > 0 ? 'plus dur' : 'plus facile' });
  });
  return signaux;
}

/** Alertes absolues, indépendantes des voisins. */
export function alertes(m: MesureNiveau, minimumMotsCourants: number): Alerte[] {
  const a: Alerte[] = [];
  if (m.besoinReference === null) a.push({ numero: m.numero, raison: 'le joueur de référence ne gagne pas, même avec 80 mots' });
  else if (m.besoinReference > m.coups) a.push({ numero: m.numero, raison: `le joueur de référence a besoin de ${m.besoinReference} mots pour ${m.coups} accordés` });
  else if (m.coups - m.besoinReference < 2) a.push({ numero: m.numero, raison: `marge de ${m.coups - m.besoinReference} mot pour le joueur de référence` });
  if (m.motsCourantsDepart < minimumMotsCourants) a.push({ numero: m.numero, raison: `seulement ${m.motsCourantsDepart} mots courants au départ` });
  return a;
}

/** Toutes les mesures analysées, avec leur orientation. */
export function analyser(mesures: readonly MesureNiveau[], options: { seuil?: number; minimumMotsCourants?: number } = {}): { signaux: Signal[]; alertes: Alerte[] } {
  const numeros = mesures.map((m) => m.numero);
  const seuil = options.seuil ?? 2.5;
  // Voisins pris dans le même atelier : chaque atelier a sa mécanique et sa propre montée.
  const groupes = mesures.map((m) => m.chapitre);
  const signaux = [
    ...horsCourbe(numeros, mesures.map((m) => tension(m.besoinReference, m.coups)), 'tension (référence)', { seuil, groupes }),
    ...horsCourbe(numeros, mesures.map((m) => tension(m.besoinDebutant, m.coups)), 'tension (débutant)', { seuil, groupes }),
    ...horsCourbe(numeros, mesures.map((m) => Math.log2(1 + m.motsCourantsDepart)), 'mots courants au départ (log)', { seuil, groupes, plusGrandEstPlusDur: false, echelleMin: 0.1 }),
  ].sort((a, b) => a.numero - b.numero || Math.abs(b.z) - Math.abs(a.z));
  return { signaux, alertes: mesures.flatMap((m) => alertes(m, options.minimumMotsCourants ?? 8)) };
}
