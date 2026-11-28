import type { Medaille } from './quotidien';
import { hacher } from './rng';

/**
 * Sauvegarde versionnée et robuste :
 *  - enveloppe { v, somme, donnees } avec somme de contrôle (détecte la corruption) ;
 *  - copie de secours de la version précédente, utilisée si la principale est illisible ;
 *  - chaîne de migrations version par version ;
 *  - normalisation champ par champ (une donnée invalide reprend sa valeur par défaut) ;
 *  - une sauvegarde d'une version future n'est jamais écrasée.
 */
export const VERSION_SAUVEGARDE = 1;
export const CLE = 'keverbe.sauvegarde';
export const CLE_SECOURS = 'keverbe.sauvegarde.secours';

export interface ResultatNiveau {
  etoiles: 0 | 1 | 2 | 3;
  meilleur: number;
}

export interface Reglages {
  son: boolean;
  musique: boolean;
  vibrations: boolean;
  animationsReduites: boolean;
}

export interface Sauvegarde {
  version: number;
  creeLe: number;
  majLe: number;
  niveaux: Record<string, ResultatNiveau>;
  plumes: number;
  boosters: { melange: number; indice: number; joker: number };
  defi: {
    dernierJoue: string | null;
    serie: number;
    meilleureSerie: number;
    scores: Record<string, { score: number; medaille: Medaille }>;
  };
  lexique: {
    motsJoues: number;
    distincts: string[];
    plusLong: string | null;
    meilleurMot: { mot: string; points: number } | null;
    rimes: number;
  };
  libre: { meilleurScore: number };
  medailles: string[];
  reglages: Reglages;
  vus: string[];
}

export interface Stockage {
  getItem(cle: string): string | null;
  setItem(cle: string, valeur: string): void;
  removeItem(cle: string): void;
}

export type Migration = (d: Record<string, unknown>) => Record<string, unknown>;

/** Migrations : MIGRATIONS[n] transforme une sauvegarde v(n) en v(n+1). */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {};

export function sauvegardeNeuve(maintenant = Date.now()): Sauvegarde {
  return {
    version: VERSION_SAUVEGARDE,
    creeLe: maintenant,
    majLe: maintenant,
    niveaux: {},
    plumes: 30,
    boosters: { melange: 3, indice: 3, joker: 1 },
    defi: { dernierJoue: null, serie: 0, meilleureSerie: 0, scores: {} },
    lexique: { motsJoues: 0, distincts: [], plusLong: null, meilleurMot: null, rimes: 0 },
    libre: { meilleurScore: 0 },
    medailles: [],
    reglages: { son: true, musique: true, vibrations: true, animationsReduites: false },
    vus: [],
  };
}

const MAX_DISTINCTS = 6000;
const MAX_SCORES_DEFI = 120;

const estObjet = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const entier = (x: unknown, defaut: number, min = 0, max = Number.MAX_SAFE_INTEGER): number =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, Math.floor(x))) : defaut;
const booleen = (x: unknown, defaut: boolean): boolean => (typeof x === 'boolean' ? x : defaut);
const texte = (x: unknown): string | null => (typeof x === 'string' && x.length <= 40 ? x : null);
const motValide = (x: unknown): x is string => typeof x === 'string' && /^[A-Z]{3,12}$/.test(x);

/** Reconstruit une sauvegarde saine à partir de données quelconques. */
export function normaliser(brut: unknown): Sauvegarde {
  const base = sauvegardeNeuve();
  if (!estObjet(brut)) return base;
  const s = base;
  s.creeLe = entier(brut.creeLe, base.creeLe);
  s.majLe = entier(brut.majLe, base.majLe);
  if (estObjet(brut.niveaux)) {
    for (const [id, r] of Object.entries(brut.niveaux)) {
      if (!/^n\d{1,3}$/.test(id) || !estObjet(r)) continue;
      s.niveaux[id] = { etoiles: entier(r.etoiles, 0, 0, 3) as 0 | 1 | 2 | 3, meilleur: entier(r.meilleur, 0) };
    }
  }
  s.plumes = entier(brut.plumes, base.plumes, 0, 999_999);
  if (estObjet(brut.boosters)) {
    s.boosters = {
      melange: entier(brut.boosters.melange, base.boosters.melange, 0, 999),
      indice: entier(brut.boosters.indice, base.boosters.indice, 0, 999),
      joker: entier(brut.boosters.joker, base.boosters.joker, 0, 999),
    };
  }
  if (estObjet(brut.defi)) {
    const d = brut.defi;
    s.defi.dernierJoue = typeof d.dernierJoue === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.dernierJoue) ? d.dernierJoue : null;
    s.defi.serie = entier(d.serie, 0);
    s.defi.meilleureSerie = Math.max(entier(d.meilleureSerie, 0), s.defi.serie);
    if (estObjet(d.scores)) {
      const cles = Object.keys(d.scores).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().slice(-MAX_SCORES_DEFI);
      for (const k of cles) {
        const v = d.scores[k];
        if (!estObjet(v)) continue;
        const m = v.medaille;
        s.defi.scores[k] = { score: entier(v.score, 0), medaille: m === 'or' || m === 'argent' || m === 'bronze' ? m : null };
      }
    }
  }
  if (estObjet(brut.lexique)) {
    const l = brut.lexique;
    s.lexique.motsJoues = entier(l.motsJoues, 0);
    s.lexique.distincts = Array.isArray(l.distincts) ? [...new Set(l.distincts.filter(motValide))].slice(-MAX_DISTINCTS) : [];
    s.lexique.plusLong = motValide(l.plusLong) ? l.plusLong : null;
    s.lexique.meilleurMot = estObjet(l.meilleurMot) && motValide(l.meilleurMot.mot)
      ? { mot: l.meilleurMot.mot, points: entier(l.meilleurMot.points, 0) }
      : null;
    s.lexique.rimes = entier(l.rimes, 0);
  }
  if (estObjet(brut.libre)) s.libre.meilleurScore = entier(brut.libre.meilleurScore, 0);
  if (Array.isArray(brut.medailles)) s.medailles = [...new Set(brut.medailles.map(texte).filter((x): x is string => x !== null))];
  if (estObjet(brut.reglages)) {
    const r = brut.reglages;
    s.reglages = {
      son: booleen(r.son, true),
      musique: booleen(r.musique, true),
      vibrations: booleen(r.vibrations, true),
      animationsReduites: booleen(r.animationsReduites, false),
    };
  }
  if (Array.isArray(brut.vus)) s.vus = [...new Set(brut.vus.map(texte).filter((x): x is string => x !== null))];
  return s;
}

export function somme(json: string): string {
  return hacher(json).toString(36);
}

export function emballer(s: Sauvegarde): string {
  const donnees = JSON.stringify(s);
  return JSON.stringify({ v: s.version, somme: somme(donnees), donnees });
}

export type Diagnostic = 'neuve' | 'ok' | 'secours' | 'corrompue' | 'version-future';

export interface Chargement {
  sauvegarde: Sauvegarde;
  diagnostic: Diagnostic;
  /** Faux si l'écriture doit être bloquée (sauvegarde d'une version future). */
  ecriturePermise: boolean;
}

type Lecture = { ok: true; donnees: Record<string, unknown>; version: number } | { ok: false; future?: boolean };

function lire(texteBrut: string | null): Lecture {
  if (!texteBrut) return { ok: false };
  try {
    const env = JSON.parse(texteBrut) as unknown;
    if (!estObjet(env) || typeof env.donnees !== 'string' || typeof env.v !== 'number') return { ok: false };
    if (somme(env.donnees) !== env.somme) return { ok: false };
    if (env.v > VERSION_SAUVEGARDE) return { ok: false, future: true };
    const donnees = JSON.parse(env.donnees) as unknown;
    if (!estObjet(donnees)) return { ok: false };
    return { ok: true, donnees, version: env.v };
  } catch {
    return { ok: false };
  }
}

export function migrer(donnees: Record<string, unknown>, depuis: number, migrations: Readonly<Record<number, Migration>> = MIGRATIONS): Record<string, unknown> {
  let d = donnees;
  for (let v = depuis; v < VERSION_SAUVEGARDE; v++) {
    const m = migrations[v];
    if (!m) throw new Error(`Migration manquante v${v} → v${v + 1}`);
    d = m(d);
  }
  return d;
}

export function charger(stock: Stockage, migrations: Readonly<Record<number, Migration>> = MIGRATIONS): Chargement {
  let principal: string | null = null;
  let secours: string | null = null;
  try {
    principal = stock.getItem(CLE);
    secours = stock.getItem(CLE_SECOURS);
  } catch {
    return { sauvegarde: sauvegardeNeuve(), diagnostic: 'neuve', ecriturePermise: true };
  }
  if (principal === null && secours === null) return { sauvegarde: sauvegardeNeuve(), diagnostic: 'neuve', ecriturePermise: true };
  // Principale écrite par une version plus récente du jeu (ancienne version encore en cache) :
  // on ne retombe pas sur le secours, sinon la prochaine écriture écraserait la sauvegarde récente.
  const lecturePrincipale = lire(principal);
  if (!lecturePrincipale.ok && lecturePrincipale.future) {
    return { sauvegarde: sauvegardeNeuve(), diagnostic: 'version-future', ecriturePermise: false };
  }
  const essais: Array<[string | null, Diagnostic]> = [[principal, 'ok'], [secours, 'secours']];
  let future = false;
  for (const [txt, diag] of essais) {
    const l = lire(txt);
    if (!l.ok) {
      future ||= Boolean(l.future);
      continue;
    }
    try {
      const d = migrer(l.donnees, l.version, migrations);
      return { sauvegarde: normaliser(d), diagnostic: diag, ecriturePermise: true };
    } catch {
      continue;
    }
  }
  if (future) return { sauvegarde: sauvegardeNeuve(), diagnostic: 'version-future', ecriturePermise: false };
  return { sauvegarde: sauvegardeNeuve(), diagnostic: 'corrompue', ecriturePermise: true };
}

/** Écrit la sauvegarde ; l'ancienne version valide devient la copie de secours. */
export function ecrire(stock: Stockage, s: Sauvegarde, maintenant = Date.now()): boolean {
  try {
    s.majLe = maintenant;
    const precedent = stock.getItem(CLE);
    if (precedent && lire(precedent).ok) stock.setItem(CLE_SECOURS, precedent);
    stock.setItem(CLE, emballer(s));
    return true;
  } catch {
    return false;
  }
}

const PREFIXE_CODE = 'KVB1-';

export function exporterCode(s: Sauvegarde): string {
  const json = emballer(s);
  const octets = new TextEncoder().encode(json);
  let bin = '';
  for (const o of octets) bin += String.fromCharCode(o);
  return PREFIXE_CODE + btoa(bin);
}

export function importerCode(code: string): Sauvegarde | null {
  const propre = code.trim();
  if (!propre.startsWith(PREFIXE_CODE)) return null;
  try {
    const bin = atob(propre.slice(PREFIXE_CODE.length));
    const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    const l = lire(json);
    if (!l.ok) return null;
    return normaliser(migrer(l.donnees, l.version));
  } catch {
    return null;
  }
}
