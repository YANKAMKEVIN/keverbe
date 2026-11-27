import { type Face, VOYELLES, tirerFace } from './lettres';
import { type Dimensions, index, ligne, sontVoisines, voisines } from './hex';
import type { Rng } from './rng';

export type Special = 'etoile' | 'presse';

export interface Tuile {
  readonly id: number;
  type: 'lettre' | 'plomb';
  face: Face;
  /** Sceau d'or : lettre comptée double, à collecter pour certains objectifs. */
  or: boolean;
  /** Cire : 0 = libre, sinon points de vie restants (tuile non sélectionnable). */
  cire: number;
  special: Special | null;
}

export interface Plateau extends Dimensions {
  readonly actives: readonly boolean[];
  /** Couches d'encre par case (0 = propre). */
  encre: number[];
  /** Une tuile par case active, null pour une case inactive. */
  tuiles: (Tuile | null)[];
  prochainId: number;
}

/** Règles d'apparition des nouvelles tuiles pendant la partie. */
export interface Apparition {
  pOr: number;
  /** Plombs qui doivent encore tomber du haut. */
  plombsATomber: number;
  plombsMaxSimultanes: number;
}

export interface Deplacement {
  readonly id: number;
  readonly de: number;
  readonly vers: number;
}

export interface NouvelleTuile {
  readonly tuile: Tuile;
  readonly idx: number;
  /** Décalage de départ (en cases, au-dessus de la colonne) pour l'animation. */
  readonly depuis: number;
}

export interface Effet {
  retirees: { id: number; idx: number; raison: 'mot' | 'etoile' | 'presse' }[];
  deplacements: Deplacement[];
  apparitions: NouvelleTuile[];
  orGagne: number;
  encreNettoyee: number;
  cire: { id: number; cire: number }[];
  plombsLivres: { id: number; idx: number }[];
  specialCree: { id: number; special: Special } | null;
}

export interface CreationPlateau {
  cols: number;
  lignes: number;
  /** Cases inactives (trous). */
  trous?: readonly number[];
  encre?: ReadonlyArray<readonly [number, number]>;
  cire?: ReadonlyArray<readonly [number, number]>;
  plombs?: readonly number[];
  pOr: number;
}

export function casesActives(p: Plateau): number[] {
  const res: number[] = [];
  for (let i = 0; i < p.actives.length; i++) if (p.actives[i]) res.push(i);
  return res;
}

function ratioVoyelles(p: Plateau): number {
  let v = 0;
  let n = 0;
  for (const t of p.tuiles) {
    if (!t || t.type !== 'lettre') continue;
    n++;
    if (VOYELLES.has(t.face)) v++;
  }
  return n === 0 ? 0.42 : v / n;
}

function nouvelleLettre(p: Plateau, rng: Rng, pOr: number): Tuile {
  const face = tirerFace(rng.next(), rng.next(), ratioVoyelles(p));
  return { id: p.prochainId++, type: 'lettre', face, or: rng.next() < pOr, cire: 0, special: null };
}

function nouveauPlomb(p: Plateau): Tuile {
  return { id: p.prochainId++, type: 'plomb', face: 'A', or: false, cire: 0, special: null };
}

export function creerPlateau(cfg: CreationPlateau, rng: Rng): Plateau {
  const dims = { cols: cfg.cols, lignes: cfg.lignes };
  const n = cfg.cols * cfg.lignes;
  const actives = Array.from({ length: n }, () => true);
  for (const t of cfg.trous ?? []) actives[t] = false;
  const p: Plateau = {
    ...dims,
    actives,
    encre: Array.from({ length: n }, () => 0),
    tuiles: Array.from({ length: n }, () => null),
    prochainId: 1,
  };
  for (const [i, couches] of cfg.encre ?? []) if (actives[i]) p.encre[i] = couches;
  // Remplissage ligne par ligne pour un équilibre voyelles/consonnes homogène.
  for (let l = 0; l < cfg.lignes; l++) {
    for (let c = 0; c < cfg.cols; c++) {
      const i = index(dims, c, l);
      if (actives[i]) p.tuiles[i] = nouvelleLettre(p, rng, cfg.pOr);
    }
  }
  for (const [i, pv] of cfg.cire ?? []) {
    const t = p.tuiles[i];
    if (t) t.cire = pv;
  }
  for (const i of cfg.plombs ?? []) {
    if (!actives[i]) continue;
    p.tuiles[i] = nouveauPlomb(p);
  }
  return p;
}

export function cloner(p: Plateau): Plateau {
  return {
    cols: p.cols,
    lignes: p.lignes,
    actives: p.actives,
    encre: [...p.encre],
    tuiles: p.tuiles.map((t) => (t ? { ...t } : null)),
    prochainId: p.prochainId,
  };
}

export function texteTuile(t: Tuile): string {
  return t.face;
}

export function estSelectionnable(t: Tuile | null): t is Tuile {
  return t !== null && t.type === 'lettre' && t.cire === 0;
}

export type ErreurChemin = 'vide' | 'non-selectionnable' | 'non-voisin' | 'repetition';

export function verifierChemin(p: Plateau, chemin: readonly number[]): ErreurChemin | null {
  if (chemin.length === 0) return 'vide';
  const vus = new Set<number>();
  for (let k = 0; k < chemin.length; k++) {
    const i = chemin[k]!;
    if (vus.has(i)) return 'repetition';
    vus.add(i);
    if (!estSelectionnable(p.tuiles[i] ?? null)) return 'non-selectionnable';
    if (k > 0 && !sontVoisines(p, chemin[k - 1]!, i)) return 'non-voisin';
  }
  return null;
}

export function motDuChemin(p: Plateau, chemin: readonly number[]): string {
  return chemin.map((i) => p.tuiles[i]?.face ?? '').join('');
}

function cellulesColonne(p: Plateau, c: number): number[] {
  const res: number[] = [];
  for (let l = 0; l < p.lignes; l++) {
    const i = index(p, c, l);
    if (p.actives[i]) res.push(i);
  }
  return res;
}

function compterPlombs(p: Plateau): number {
  return p.tuiles.reduce((s, t) => s + (t?.type === 'plomb' ? 1 : 0), 0);
}

/** Fait tomber les tuiles et remplit les colonnes ; renvoie les nouvelles tuiles. */
function gravite(p: Plateau, rng: Rng, app: Apparition, effet: Effet): void {
  for (let c = 0; c < p.cols; c++) {
    const cases = cellulesColonne(p, c);
    const restantes: { t: Tuile; de: number }[] = [];
    for (let k = cases.length - 1; k >= 0; k--) {
      const i = cases[k]!;
      const t = p.tuiles[i];
      if (t) restantes.push({ t, de: i });
    }
    let k = cases.length - 1;
    for (const { t, de } of restantes) {
      const vers = cases[k]!;
      p.tuiles[vers] = t;
      if (vers !== de) effet.deplacements.push({ id: t.id, de, vers });
      k--;
    }
    const vides = k + 1;
    for (let m = k; m >= 0; m--) {
      const i = cases[m]!;
      let tuile: Tuile;
      if (app.plombsATomber > 0 && compterPlombs(p) < app.plombsMaxSimultanes && rng.next() < 0.35) {
        tuile = nouveauPlomb(p);
        app.plombsATomber--;
      } else {
        tuile = nouvelleLettre(p, rng, app.pOr);
      }
      p.tuiles[i] = tuile;
      effet.apparitions.push({ tuile, idx: i, depuis: vides });
    }
  }
}

/** Fait descendre d'une case chaque plomb touché (échange avec la tuile du dessous). */
function coulerPlombs(p: Plateau, ids: ReadonlySet<number>, effet: Effet): void {
  for (let c = 0; c < p.cols; c++) {
    const cases = cellulesColonne(p, c);
    // Du bas vers le haut pour qu'un plomb ne descende qu'une fois.
    for (let k = cases.length - 2; k >= 0; k--) {
      const i = cases[k]!;
      const t = p.tuiles[i];
      if (t?.type !== 'plomb' || !ids.has(t.id)) continue;
      const dessous = cases[k + 1]!;
      const u = p.tuiles[dessous];
      if (!u || u.type === 'plomb') continue;
      p.tuiles[dessous] = t;
      p.tuiles[i] = u;
      effet.deplacements.push({ id: t.id, de: i, vers: dessous }, { id: u.id, de: dessous, vers: i });
    }
  }
}

/** Retire les plombs arrivés en bas de leur colonne ; renvoie true si au moins un. */
function livrerPlombs(p: Plateau, effet: Effet): boolean {
  let livre = false;
  for (let c = 0; c < p.cols; c++) {
    const cases = cellulesColonne(p, c);
    const bas = cases[cases.length - 1];
    if (bas === undefined) continue;
    const t = p.tuiles[bas];
    if (t?.type === 'plomb') {
      effet.plombsLivres.push({ id: t.id, idx: bas });
      p.tuiles[bas] = null;
      livre = true;
    }
  }
  return livre;
}

export function effetVide(): Effet {
  return {
    retirees: [],
    deplacements: [],
    apparitions: [],
    orGagne: 0,
    encreNettoyee: 0,
    cire: [],
    plombsLivres: [],
    specialCree: null,
  };
}

/**
 * Joue un chemin déjà validé : retire les tuiles (et celles des bonus déclenchés),
 * fissure la cire voisine, nettoie l'encre, applique la gravité et livre les plombs.
 */
export function appliquerChemin(p: Plateau, chemin: readonly number[], rng: Rng, app: Apparition, longueurMot: number): Effet {
  const effet = effetVide();
  const aRetirer = new Map<number, 'mot' | 'etoile' | 'presse'>();
  for (const i of chemin) aRetirer.set(i, 'mot');
  const touchees = new Set<number>();
  // Bonus en chaîne : une étoile ou une presse peut en déclencher une autre.
  const file = [...chemin];
  const declenchees = new Set<number>();
  while (file.length > 0) {
    const i = file.shift()!;
    const t = p.tuiles[i];
    if (!t?.special || declenchees.has(i)) continue;
    declenchees.add(i);
    const zone = t.special === 'etoile' ? voisines(p, i) : cellulesColonne(p, Math.floor(i / p.lignes));
    for (const j of zone) {
      const u = p.tuiles[j];
      if (!u || !p.actives[j]) continue;
      if (u.type === 'lettre' && u.cire === 0) {
        if (!aRetirer.has(j)) {
          aRetirer.set(j, t.special);
          file.push(j);
        }
      } else {
        touchees.add(j);
      }
    }
  }
  // Cire : chaque tuile cirée voisine d'une case vidée perd 1 point (une fois par coup).
  for (const i of aRetirer.keys()) for (const j of voisines(p, i)) touchees.add(j);
  for (const j of touchees) {
    const u = p.tuiles[j];
    if (u && u.cire > 0 && !aRetirer.has(j)) {
      u.cire--;
      effet.cire.push({ id: u.id, cire: u.cire });
    }
  }
  // Plombs touchés par le mot : ils couleront d'une case après la chute.
  const aCouler = new Set<number>();
  for (const j of touchees) {
    const u = p.tuiles[j];
    if (u?.type === 'plomb') aCouler.add(u.id);
  }
  for (const [i, raison] of aRetirer) {
    const t = p.tuiles[i];
    if (!t) continue;
    if (t.or) effet.orGagne++;
    if (p.encre[i]! > 0) {
      p.encre[i]!--;
      effet.encreNettoyee++;
    }
    effet.retirees.push({ id: t.id, idx: i, raison });
    p.tuiles[i] = null;
  }
  gravite(p, rng, app, effet);
  if (aCouler.size > 0) coulerPlombs(p, aCouler, effet);
  let garde = 0;
  while (livrerPlombs(p, effet) && garde++ < 20) gravite(p, rng, app, effet);
  // Bonus créé par un mot long : sur la plus haute nouvelle tuile de la colonne du dernier choix.
  const special: Special | null = longueurMot >= 8 ? 'presse' : longueurMot >= 6 ? 'etoile' : null;
  if (special) {
    const derniere = chemin[chemin.length - 1]!;
    const col = Math.floor(derniere / p.lignes);
    const candidates = effet.apparitions
      .filter((a) => Math.floor(a.idx / p.lignes) === col && a.tuile.type === 'lettre' && p.tuiles[a.idx]?.id === a.tuile.id)
      .sort((a, b) => ligne(p, a.idx) - ligne(p, b.idx));
    const cible = candidates[0] ?? effet.apparitions.find((a) => a.tuile.type === 'lettre' && p.tuiles[a.idx]?.id === a.tuile.id);
    if (cible) {
      const t = p.tuiles[cible.idx]!;
      t.special = special;
      effet.specialCree = { id: t.id, special };
    }
  }
  return effet;
}

/** Mélange les lettres libres (hors plombs et cire) entre leurs cases. */
export function melangerLettres(p: Plateau, rng: Rng): Deplacement[] {
  const cases: number[] = [];
  for (let i = 0; i < p.tuiles.length; i++) if (estSelectionnable(p.tuiles[i] ?? null)) cases.push(i);
  const tuiles = cases.map((i) => p.tuiles[i]!);
  for (let k = tuiles.length - 1; k > 0; k--) {
    const j = rng.int(k + 1);
    [tuiles[k], tuiles[j]] = [tuiles[j]!, tuiles[k]!];
  }
  const dep: Deplacement[] = [];
  const position = new Map<number, number>();
  for (const i of cases) position.set(p.tuiles[i]!.id, i);
  cases.forEach((i, k) => {
    const t = tuiles[k]!;
    p.tuiles[i] = t;
    const de = position.get(t.id)!;
    if (de !== i) dep.push({ id: t.id, de, vers: i });
  });
  return dep;
}
