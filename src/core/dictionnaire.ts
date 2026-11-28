/** Tableaux bruts du trie : transmissibles tels quels d'un Web Worker au fil principal. */
export interface TableauxDico {
  readonly premierEnfant: Int32Array;
  readonly frereSuivant: Int32Array;
  readonly lettre: Uint8Array;
  readonly terminal: Uint8Array;
  readonly taille: number;
  readonly noeuds: number;
}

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

  private constructor(t: TableauxDico) {
    this.premierEnfant = t.premierEnfant;
    this.frereSuivant = t.frereSuivant;
    this.lettre = t.lettre;
    this.terminal = t.terminal;
    this.taille = t.taille;
    this.noeuds = t.noeuds;
  }

  private static vide(capacite: number): Dictionnaire {
    return new Dictionnaire({
      premierEnfant: new Int32Array(capacite).fill(-1),
      frereSuivant: new Int32Array(capacite).fill(-1),
      lettre: new Uint8Array(capacite),
      terminal: new Uint8Array(capacite),
      taille: 0,
      noeuds: 1,
    });
  }

  /** Reconstruit un dictionnaire à partir de tableaux reçus (aucune recopie). */
  static depuisTableaux(t: TableauxDico): Dictionnaire {
    const n = t.noeuds;
    const coherent = n >= 1 && t.premierEnfant.length >= n && t.frereSuivant.length >= n && t.lettre.length >= n && t.terminal.length >= n;
    if (!coherent || !Number.isInteger(t.taille) || t.taille < 0) throw new Error('Tableaux de dictionnaire incohérents');
    return new Dictionnaire(t);
  }

  /**
   * Copie des tableaux, réduits aux nœuds utilisés, prête à être transférée
   * (postMessage avec liste de transfert) sans priver ce dictionnaire des siens.
   */
  exporter(): TableauxDico {
    const n = this.noeuds;
    return {
      premierEnfant: this.premierEnfant.slice(0, n),
      frereSuivant: this.frereSuivant.slice(0, n),
      lettre: this.lettre.slice(0, n),
      terminal: this.terminal.slice(0, n),
      taille: this.taille,
      noeuds: n,
    };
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
    const d = Dictionnaire.vide(capacite);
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
