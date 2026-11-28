import type { Dictionnaire } from './dictionnaire';
import { voisines } from './hex';
import { type Plateau, estSelectionnable } from './plateau';

export interface Trouvaille {
  readonly mot: string;
  readonly chemin: readonly number[];
}

export interface OptionsRecherche {
  longueurMin?: number;
  longueurMax?: number;
  /** Nombre de chemins différents gardés par mot (défaut 1). */
  cheminsParMot?: number;
  /** Arrêt dès la première trouvaille. */
  premier?: boolean;
  /** Arrêt dès que ce nombre de mots est atteint. */
  limite?: number;
}

function tableVoisines(p: Plateau): number[][] {
  return p.tuiles.map((_, i) => voisines(p, i));
}

/** Tous les mots formables sur le plateau (parcours guidé par le trie). */
export function trouverMots(p: Plateau, dico: Dictionnaire, opts: OptionsRecherche = {}): Trouvaille[] {
  const min = opts.longueurMin ?? 3;
  const max = opts.longueurMax ?? 10;
  const parMot = opts.cheminsParMot ?? 1;
  const limite = opts.premier ? 1 : (opts.limite ?? Number.POSITIVE_INFINITY);
  const vois = tableVoisines(p);
  const res: Trouvaille[] = [];
  const compte = new Map<string, number>();
  const pris = new Uint8Array(p.tuiles.length);
  const chemin: number[] = [];
  let stop = false;

  const explorer = (i: number, noeud: number, mot: string): void => {
    if (stop) return;
    const t = p.tuiles[i];
    if (!estSelectionnable(t ?? null)) return;
    const n = dico.avancer(noeud, t!.face);
    if (n === -1) return;
    const m = mot + t!.face;
    if (m.length > max) return;
    pris[i] = 1;
    chemin.push(i);
    if (m.length >= min && dico.estTerminal(n)) {
      const c = compte.get(m) ?? 0;
      if (c < parMot) {
        compte.set(m, c + 1);
        res.push({ mot: m, chemin: [...chemin] });
        if (res.length >= limite) stop = true;
      }
    }
    if (dico.aDesEnfants(n)) {
      for (const j of vois[i]!) if (!pris[j]) explorer(j, n, m);
    }
    chemin.pop();
    pris[i] = 0;
  };

  for (let i = 0; i < p.tuiles.length && !stop; i++) explorer(i, 0, '');
  return res;
}

export function existeUnMot(p: Plateau, dico: Dictionnaire): boolean {
  return trouverMots(p, dico, { premier: true }).length > 0;
}

/** Cherche un chemin qui épelle exactement `mot` (saisie au clavier). */
export function cheminPour(p: Plateau, mot: string): number[] | null {
  const cible = mot.toUpperCase();
  const vois = tableVoisines(p);
  const pris = new Uint8Array(p.tuiles.length);
  const chemin: number[] = [];
  const explorer = (i: number, pos: number): boolean => {
    const t = p.tuiles[i];
    if (!estSelectionnable(t ?? null)) return false;
    const f = t!.face;
    if (!cible.startsWith(f, pos)) return false;
    pris[i] = 1;
    chemin.push(i);
    const suite = pos + f.length;
    if (suite === cible.length) return true;
    for (const j of vois[i]!) if (!pris[j] && explorer(j, suite)) return true;
    chemin.pop();
    pris[i] = 0;
    return false;
  };
  for (let i = 0; i < p.tuiles.length; i++) if (explorer(i, 0)) return chemin;
  return null;
}
