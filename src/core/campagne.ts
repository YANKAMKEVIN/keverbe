import calibrage from '../data/calibrage.json';
import { CHAPITRES, NIVEAUX_PAR_CHAPITRE } from './chapitres';
import { type Dimensions, colonne, index, ligne } from './hex';
import type { NiveauDef } from './niveau';
import type { Objectif } from './objectifs';
import { type Rng, creerRng, hacher, melanger } from './rng';

export const NOMBRE_NIVEAUX = CHAPITRES.length * NIVEAUX_PAR_CHAPITRE;

/** Formes de plateau : cases retirées pour varier la géométrie. */
export type Forme = 'pleine' | 'coins' | 'coeur' | 'sablier' | 'arche' | 'creneaux';

export function trous(forme: Forme, d: Dimensions): number[] {
  const res: number[] = [];
  const { cols, lignes } = d;
  const mc = Math.floor(cols / 2);
  const ml = Math.floor(lignes / 2);
  for (let c = 0; c < cols; c++) {
    for (let l = 0; l < lignes; l++) {
      let trou = false;
      switch (forme) {
        case 'pleine':
          break;
        case 'coins':
          trou = (c === 0 || c === cols - 1) && (l === 0 || (l === lignes - 1 && c % 2 === 1));
          break;
        case 'coeur':
          trou = c === mc && l === ml;
          break;
        case 'sablier':
          trou = (c === 0 || c === cols - 1) && l === ml;
          break;
        case 'arche':
          trou = c === mc && l === lignes - 1;
          break;
        case 'creneaux':
          trou = l === 0 && c % 2 === 1;
          break;
      }
      if (trou) res.push(index(d, c, l));
    }
  }
  return res;
}

export const FORMES: readonly Forme[] = ['pleine', 'coins', 'coeur', 'sablier', 'arche', 'creneaux'];

function choisir<T>(rng: Rng, tab: readonly T[]): T {
  return tab[rng.int(tab.length)]!;
}

function casesLibres(d: Dimensions, trousListe: readonly number[]): number[] {
  const t = new Set(trousListe);
  const res: number[] = [];
  for (let i = 0; i < d.cols * d.lignes; i++) if (!t.has(i)) res.push(i);
  return res;
}

interface Brouillon {
  objectifs: Objectif[];
  encre: [number, number][];
  cire: [number, number][];
  plombs: number[];
  plombsATomber: number;
  plombsMax: number;
  pOr: number;
}

function brouillonVide(): Brouillon {
  return { objectifs: [], encre: [], cire: [], plombs: [], plombsATomber: 0, plombsMax: 0, pOr: 0.04 };
}

/** Ajoute une mécanique au niveau (t = difficulté 0..1 dans l'atelier). */
function ajouter(meca: Objectif['type'], b: Brouillon, d: Dimensions, libres: number[], rng: Rng, t: number, global: number, f: number): void {
  switch (meca) {
    case 'score':
      b.objectifs.push({ type: 'score', cible: Math.round((f * (1600 + 2600 * t + 5000 * global)) / 50) * 50 });
      break;
    case 'or': {
      b.pOr = 0.11 - 0.04 * t;
      b.objectifs.push({ type: 'or', cible: Math.round(f * (4 + 6 * t + 2 * global)) });
      break;
    }
    case 'plomb': {
      const total = Math.round(f * (3 + 4 * t + 2 * global));
      const initiaux = Math.min(total, 1 + Math.round(t));
      const hauts = libres.filter((i) => ligne(d, i) <= 1);
      melanger(hauts, rng);
      const colsPrises = new Set<number>();
      for (const i of hauts) {
        if (b.plombs.length >= initiaux) break;
        if (colsPrises.has(colonne(d, i))) continue;
        colsPrises.add(colonne(d, i));
        b.plombs.push(i);
      }
      b.plombsATomber = total - b.plombs.length;
      b.plombsMax = 2 + Math.round(t);
      b.objectifs.push({ type: 'plomb', cible: total });
      break;
    }
    case 'encre': {
      const epais = t > 0.45 || global > 0.5;
      const n = Math.min(Math.round(f * (9 + 5 * t + 3 * global)), libres.length - 6);
      const zone = choisir(rng, ['bas', 'centre', 'diagonale', 'eparpille'] as const);
      const cands = libres.filter((i) => !b.plombs.includes(i)).sort((a, c) => {
        const score = (i: number): number => {
          const cc = colonne(d, i);
          const ll = ligne(d, i);
          switch (zone) {
            case 'bas': return -ll * 10 + rng.next();
            case 'centre': return Math.abs(cc - d.cols / 2 + 0.5) + Math.abs(ll - d.lignes / 2 + 0.5) + rng.next() * 0.5;
            case 'diagonale': return Math.abs(cc - ll) + rng.next() * 0.8;
            case 'eparpille': return rng.next();
          }
        };
        return score(a) - score(c);
      });
      let couches = 0;
      for (const i of cands.slice(0, n)) {
        const k = (epais || f > 1.5) && rng.next() < 0.25 + 0.2 * t + (f - 1) * 0.3 ? 2 : 1;
        b.encre.push([i, k]);
        couches += k;
      }
      // Objectif à ~80 % : les dernières taches perdues dans un coin ne bloquent pas.
      b.objectifs.push({ type: 'encre', cible: Math.max(4, Math.round(couches * 0.8)) });
      break;
    }
    case 'cire': {
      const n = Math.round(Math.min(f * (6 + 7 * t + 4 * global), libres.length * 0.45));
      const cands = melanger(libres.filter((i) => !b.plombs.includes(i) && ligne(d, i) >= 1), rng);
      for (const i of cands.slice(0, n)) b.cire.push([i, rng.next() < 0.2 + 0.5 * t + (f - 1) * 0.4 ? 2 : 1]);
      b.objectifs.push({ type: 'cire', cible: b.cire.length });
      break;
    }
    case 'rime':
      b.objectifs.push({ type: 'rime', cible: Math.round(f * (2 + 2 * t + global)) });
      break;
    case 'long': {
      const longueur = t > 0.7 || global > 0.6 ? 6 : 5;
      b.objectifs.push({ type: 'long', longueur, cible: Math.round(f * (1 + 2 * t + global)) });
      break;
    }
  }
}

const MECANIQUES_CHAPITRE: readonly (readonly Objectif['type'][])[] = [
  ['score'],
  ['or'],
  ['plomb'],
  ['encre'],
  ['cire'],
  ['rime'],
  ['or', 'plomb', 'encre', 'cire', 'rime', 'long'],
  ['or', 'plomb', 'encre', 'cire', 'rime', 'long'],
];

/** Définition d'un niveau sans calibrage (coups et étoiles provisoires). */
export function niveauBrut(numero: number, facteur = 1): NiveauDef {
  if (numero < 1 || numero > NOMBRE_NIVEAUX) throw new Error(`Niveau ${numero} inexistant`);
  const chapitre = Math.floor((numero - 1) / NIVEAUX_PAR_CHAPITRE);
  const j = (numero - 1) % NIVEAUX_PAR_CHAPITRE;
  const t = j / (NIVEAUX_PAR_CHAPITRE - 1);
  const global = (numero - 1) / (NOMBRE_NIVEAUX - 1);
  const graine = hacher(`keverbe-niveau-${numero}`);
  const rng = creerRng(graine ^ 0x9e3779b9);
  const petit = numero <= 4;
  const d: Dimensions = { cols: petit ? 6 : 7, lignes: petit ? 6 : numero > 60 && j % 3 === 2 ? 8 : 7 };
  const forme: Forme = petit || j === 0 ? 'pleine' : choisir(rng, FORMES);
  const tr = trous(forme, d);
  const libres = casesLibres(d, tr);
  const b = brouillonVide();
  const mecas = MECANIQUES_CHAPITRE[chapitre]!;
  const boss = j === NIVEAUX_PAR_CHAPITRE - 1;

  if (chapitre === 0) {
    ajouter('score', b, d, libres, rng, t, global, facteur);
    if (j >= 5 && (j % 2 === 1 || boss)) ajouter('long', b, d, libres, rng, t, global, facteur);
  } else if (chapitre < 6) {
    ajouter(mecas[0]!, b, d, libres, rng, t, global, facteur);
    // Second objectif : une mécanique déjà apprise, un niveau sur trois, et au boss.
    if (j % 3 === 2 || boss) {
      const deja = ['score', 'or', 'plomb', 'encre', 'cire', 'rime'].slice(0, chapitre + 1).filter((m) => m !== mecas[0]) as Objectif['type'][];
      ajouter(choisir(rng, deja), b, d, libres, rng, t * 0.7, global, facteur);
    }
  } else {
    const pool = melanger([...mecas], rng);
    const n = boss || (chapitre === 7 && j >= 8) ? 3 : 2;
    for (const m of pool.slice(0, n)) ajouter(m, b, d, libres, rng, t * 0.8, global, facteur);
  }
  if (!b.objectifs.some((o) => o.type === 'or')) b.pOr = 0.04;

  return {
    id: `n${numero}`,
    mode: 'campagne',
    numero,
    chapitre,
    graine,
    plateau: { cols: d.cols, lignes: d.lignes, trous: tr, encre: b.encre, cire: b.cire, plombs: b.plombs, pOr: b.pOr },
    coups: 60,
    objectifs: b.objectifs,
    plombsATomber: b.plombsATomber,
    plombsMax: Math.max(b.plombsMax, b.plombs.length),
    etoiles: [0, 0],
  };
}

export interface Calibrage {
  readonly coups: number;
  readonly etoiles: readonly [number, number];
  /** Multiplicateur appliqué aux cibles d'objectifs (niveaux trop courts). */
  readonly facteur?: number;
}

const TABLE = calibrage as unknown as Record<string, Calibrage>;

/** Niveau prêt à jouer, avec coups et seuils d'étoiles calibrés par le bot. */
export function niveau(numero: number): NiveauDef {
  const brut = niveauBrut(numero);
  const cal = TABLE[brut.id];
  if (!cal) return { ...brut, coups: 25, etoiles: [1500, 2500] };
  const def = cal.facteur ? niveauBrut(numero, cal.facteur) : brut;
  return { ...def, coups: cal.coups, etoiles: [cal.etoiles[0], cal.etoiles[1]] };
}
