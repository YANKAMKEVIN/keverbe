/**
 * Grille hexagonale « pointes sur les côtés » (flat-top), colonnes impaires décalées
 * d'une demi-case vers le bas. Les colonnes restent verticales : la gravité y est
 * naturelle. Index d'une case : c * lignes + l.
 */
export interface Dimensions {
  readonly cols: number;
  readonly lignes: number;
}

export function index(d: Dimensions, c: number, l: number): number {
  return c * d.lignes + l;
}

export function colonne(d: Dimensions, i: number): number {
  return Math.floor(i / d.lignes);
}

export function ligne(d: Dimensions, i: number): number {
  return i % d.lignes;
}

export function dansGrille(d: Dimensions, c: number, l: number): boolean {
  return c >= 0 && c < d.cols && l >= 0 && l < d.lignes;
}

/** Les 6 voisines (dans la grille) de la case i. */
export function voisines(d: Dimensions, i: number): number[] {
  const c = colonne(d, i);
  const l = ligne(d, i);
  const impaire = c % 2 === 1;
  const deltas: ReadonlyArray<[number, number]> = impaire
    ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]]
    : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
  const res: number[] = [];
  for (const [dc, dl] of deltas) {
    const cc = c + dc;
    const ll = l + dl;
    if (dansGrille(d, cc, ll)) res.push(index(d, cc, ll));
  }
  return res;
}

export function sontVoisines(d: Dimensions, a: number, b: number): boolean {
  return voisines(d, a).includes(b);
}

/** Centre d'une case en unités de « rayon » (R = 1). */
export function centre(d: Dimensions, i: number): { x: number; y: number } {
  const c = colonne(d, i);
  const l = ligne(d, i);
  const h = Math.sqrt(3);
  return { x: 1 + c * 1.5, y: h / 2 + l * h + (c % 2 === 1 ? h / 2 : 0) };
}

/** Taille totale de la grille en unités de rayon. */
export function etendue(d: Dimensions): { largeur: number; hauteur: number } {
  const h = Math.sqrt(3);
  return { largeur: 2 + (d.cols - 1) * 1.5, hauteur: d.lignes * h + (d.cols > 1 ? h / 2 : 0) };
}
