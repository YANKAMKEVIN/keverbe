/**
 * Dictionnaire compact : trie en tableaux typés (mémoire maîtrisée sur mobile,
 * aucun objet par nœud). Construit à partir d'une liste triée codée par préfixe
 * (voir tools/build_dict.py).
 */
export class Dictionnaire {
  private readonly premierEnfant: Int32Array;
  private readonly frereSuivant: Int32Array;
  private readonly lettre: Uint8Array;
  private readonly terminal: Uint8Array;
  readonly taille: number;
  readonly noeuds: number;

  private constructor(capacite: number) {
    this.premierEnfant = new Int32Array(capacite).fill(-1);
    this.frereSuivant = new Int32Array(capacite).fill(-1);
    this.lettre = new Uint8Array(capacite);
    this.terminal = new Uint8Array(capacite);
    this.taille = 0;
    this.noeuds = 1;
  }

  /** Décode le format « chiffre + suffixe » en liste de mots. */
  static decoder(code: string): string[] {
    const mots: string[] = [];
    let prec = '';
    let i = 0;
    while (i < code.length) {
      const n = code.charCodeAt(i) - 48;
      i++;
      let j = i;
      while (j < code.length) {
        const c = code.charCodeAt(j);
        if (c >= 48 && c <= 57) break;
        j++;
      }
      prec = prec.slice(0, n) + code.slice(i, j);
      mots.push(prec);
      i = j;
    }
    return mots;
  }

  static depuisCode(code: string): Dictionnaire {
    // Nombre de nœuds = 1 + nombre de lettres de suffixe (exact pour une liste triée).
    let lettres = 0;
    for (let i = 0; i < code.length; i++) {
      const c = code.charCodeAt(i);
      if (c < 48 || c > 57) lettres++;
    }
    return Dictionnaire.construire(Dictionnaire.decoder(code), lettres + 1);
  }

  static depuisMots(mots: readonly string[]): Dictionnaire {
    const tries = [...new Set(mots.map((m) => m.toUpperCase()))].sort();
    const capacite = 1 + tries.reduce((s, m) => s + m.length, 0);
    return Dictionnaire.construire(tries, capacite);
  }

  private static construire(motsTries: readonly string[], capacite: number): Dictionnaire {
    const d = new Dictionnaire(capacite);
    const dernierEnfant = new Int32Array(capacite).fill(-1);
    const chemin: number[] = [0];
    let prec = '';
    let n = 1;
    let total = 0;
    for (const mot of motsTries) {
      let commun = 0;
      const max = Math.min(mot.length, prec.length);
      while (commun < max && mot.charCodeAt(commun) === prec.charCodeAt(commun)) commun++;
      chemin.length = commun + 1;
      let parent = chemin[commun]!;
      for (let k = commun; k < mot.length; k++) {
        const noeud = n++;
        d.lettre[noeud] = mot.charCodeAt(k) - 65;
        const der = dernierEnfant[parent]!;
        if (der === -1) d.premierEnfant[parent] = noeud;
        else d.frereSuivant[der] = noeud;
        dernierEnfant[parent] = noeud;
        chemin.push(noeud);
        parent = noeud;
      }
      if (!d.terminal[parent]) total++;
      d.terminal[parent] = 1;
      prec = mot;
    }
    (d as { taille: number }).taille = total;
    (d as { noeuds: number }).noeuds = n;
    return d;
  }

  /** Nœud enfant pour la lettre (code 0-25), ou -1. */
  enfant(noeud: number, code: number): number {
    let c = this.premierEnfant[noeud]!;
    while (c !== -1) {
      if (this.lettre[c] === code) return c;
      c = this.frereSuivant[c]!;
    }
    return -1;
  }

  /** Avance d'une chaîne (ex. « QU ») depuis un nœud, ou -1. */
  avancer(noeud: number, texte: string): number {
    let n = noeud;
    for (let i = 0; i < texte.length && n !== -1; i++) n = this.enfant(n, texte.charCodeAt(i) - 65);
    return n;
  }

  estTerminal(noeud: number): boolean {
    return this.terminal[noeud] === 1;
  }

  aDesEnfants(noeud: number): boolean {
    return this.premierEnfant[noeud] !== -1;
  }

  contient(mot: string): boolean {
    const n = this.avancer(0, mot);
    return n !== -1 && this.terminal[n] === 1;
  }

  estPrefixe(p: string): boolean {
    return this.avancer(0, p) !== -1;
  }
}
