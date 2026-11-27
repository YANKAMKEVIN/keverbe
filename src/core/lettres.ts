/** Alphabet du jeu : 25 lettres + la tuile « QU » (le Q n'existe jamais seul). */
export const FACES = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'QU', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
] as const;
export type Face = (typeof FACES)[number];

/** Valeur de chaque face (barème maison, inspiré de la rareté en français). */
export const VALEURS: Readonly<Record<Face, number>> = {
  A: 1, E: 1, I: 1, N: 1, O: 1, R: 1, S: 1, T: 1, U: 1, L: 1,
  D: 2, M: 2, C: 2, P: 2, G: 3,
  B: 3, F: 3, H: 3, V: 3,
  J: 6, QU: 5, K: 8, W: 8, X: 6, Y: 6, Z: 6,
};

/** Poids de tirage (‰ approximatifs, lissés pour des plateaux jouables). */
const POIDS_VOYELLES: ReadonlyArray<[Face, number]> = [
  ['E', 150], ['A', 85], ['I', 78], ['O', 58], ['U', 52], ['Y', 3],
];
const POIDS_CONSONNES: ReadonlyArray<[Face, number]> = [
  ['S', 72], ['N', 68], ['R', 68], ['T', 66], ['L', 52], ['C', 34], ['D', 34],
  ['M', 30], ['P', 30], ['V', 14], ['G', 12], ['B', 11], ['F', 11], ['H', 8],
  ['QU', 9], ['J', 4], ['X', 3], ['Z', 3], ['K', 1], ['W', 1],
];

export const VOYELLES: ReadonlySet<Face> = new Set(POIDS_VOYELLES.map(([f]) => f));

function tirerDans(table: ReadonlyArray<[Face, number]>, u: number): Face {
  const total = table.reduce((s, [, p]) => s + p, 0);
  let x = u * total;
  for (const [f, p] of table) {
    x -= p;
    if (x < 0) return f;
  }
  return table[table.length - 1]![0];
}

/**
 * Tire une face en visant ~42 % de voyelles sur le plateau : plus il en manque,
 * plus la probabilité d'une voyelle augmente (plateaux toujours jouables).
 */
export function tirerFace(u1: number, u2: number, ratioVoyelles: number): Face {
  const cible = 0.42;
  const pVoyelle = Math.min(0.85, Math.max(0.15, cible + (cible - ratioVoyelles) * 1.6));
  return u1 < pVoyelle ? tirerDans(POIDS_VOYELLES, u2) : tirerDans(POIDS_CONSONNES, u2);
}

export function estFace(x: string): x is Face {
  return (FACES as readonly string[]).includes(x);
}
