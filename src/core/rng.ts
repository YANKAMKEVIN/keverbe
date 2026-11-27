/** Générateur pseudo-aléatoire déterministe (mulberry32) : niveaux et défis reproductibles. */
export interface Rng {
  /** Flottant dans [0, 1). */
  next(): number;
  /** Entier dans [0, max). */
  int(max: number): number;
  /** État courant, pour sauvegarder/rejouer. */
  readonly etat: number;
}

export function creerRng(graine: number): Rng {
  let a = graine >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(max: number) {
      return Math.floor(this.next() * max);
    },
    get etat() {
      return a;
    },
  };
}

/** Hachage FNV-1a 32 bits d'une chaîne (graines de défis quotidiens). */
export function hacher(texte: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function melanger<T>(tab: T[], rng: Rng): T[] {
  for (let i = tab.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    const tmp = tab[i] as T;
    tab[i] = tab[j] as T;
    tab[j] = tmp;
  }
  return tab;
}
