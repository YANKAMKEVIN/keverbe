import { NOMBRE_NIVEAUX } from './campagne';
import { CHAPITRES, NIVEAUX_PAR_CHAPITRE } from './chapitres';
import { type Medaille, ecartJours } from './quotidien';
import type { Sauvegarde } from './sauvegarde';

export type Booster = 'melange' | 'indice' | 'joker';

export const PRIX: Readonly<Record<Booster | 'coups', number>> = { melange: 15, indice: 10, joker: 25, coups: 40 };
export const COUPS_ACHETES = 5;

export function etoilesTotales(s: Sauvegarde): number {
  return Object.values(s.niveaux).reduce((t, r) => t + r.etoiles, 0);
}

export function etoilesChapitre(s: Sauvegarde, chapitre: number): number {
  let t = 0;
  for (let j = 1; j <= NIVEAUX_PAR_CHAPITRE; j++) t += s.niveaux[`n${chapitre * NIVEAUX_PAR_CHAPITRE + j}`]?.etoiles ?? 0;
  return t;
}

export function chapitreTermine(s: Sauvegarde, chapitre: number): boolean {
  return (s.niveaux[`n${(chapitre + 1) * NIVEAUX_PAR_CHAPITRE}`]?.etoiles ?? 0) > 0;
}

export function chapitreOuvert(s: Sauvegarde, chapitre: number): boolean {
  const c = CHAPITRES[chapitre];
  if (!c) return false;
  if (chapitre === 0) return true;
  return chapitreTermine(s, chapitre - 1) && etoilesTotales(s) >= c.etoilesRequises;
}

export function niveauOuvert(s: Sauvegarde, numero: number): boolean {
  if (numero < 1 || numero > NOMBRE_NIVEAUX) return false;
  const chapitre = Math.floor((numero - 1) / NIVEAUX_PAR_CHAPITRE);
  if (!chapitreOuvert(s, chapitre)) return false;
  if ((numero - 1) % NIVEAUX_PAR_CHAPITRE === 0) return true;
  return (s.niveaux[`n${numero - 1}`]?.etoiles ?? 0) > 0;
}

/** Prochain niveau à jouer (le premier ouvert non terminé, sinon le dernier ouvert). */
export function niveauCourant(s: Sauvegarde): number {
  let dernier = 1;
  for (let n = 1; n <= NOMBRE_NIVEAUX; n++) {
    if (!niveauOuvert(s, n)) break;
    dernier = n;
    if (!s.niveaux[`n${n}`]?.etoiles) return n;
  }
  return dernier;
}

export function campagneTerminee(s: Sauvegarde): boolean {
  return (s.niveaux[`n${NOMBRE_NIVEAUX}`]?.etoiles ?? 0) > 0;
}

export interface BilanNiveau {
  nouvellesEtoiles: number;
  plumes: number;
  record: boolean;
  premiereVictoire: boolean;
}

export function enregistrerNiveau(s: Sauvegarde, numero: number, etoiles: 0 | 1 | 2 | 3, score: number): BilanNiveau {
  const id = `n${numero}`;
  const avant = s.niveaux[id] ?? { etoiles: 0, meilleur: 0 };
  const premiereVictoire = avant.etoiles === 0 && etoiles > 0;
  const nouvellesEtoiles = Math.max(0, etoiles - avant.etoiles);
  const record = etoiles > 0 && score > avant.meilleur;
  if (etoiles > 0) s.niveaux[id] = { etoiles: Math.max(avant.etoiles, etoiles) as 0 | 1 | 2 | 3, meilleur: Math.max(avant.meilleur, score) };
  const plumes = etoiles === 0 ? 0 : nouvellesEtoiles * 5 + (premiereVictoire ? 5 : 1);
  s.plumes += plumes;
  return { nouvellesEtoiles, plumes, record, premiereVictoire };
}

export function enregistrerMots(s: Sauvegarde, mots: readonly string[], rimes: number, meilleur: { mot: string; points: number } | null): void {
  const lex = s.lexique;
  lex.motsJoues += mots.length;
  lex.rimes += rimes;
  const connus = new Set(lex.distincts);
  for (const m of mots) {
    if (!connus.has(m)) {
      connus.add(m);
      lex.distincts.push(m);
    }
    if (!lex.plusLong || m.length > lex.plusLong.length) lex.plusLong = m;
  }
  if (lex.distincts.length > 6000) lex.distincts.splice(0, lex.distincts.length - 6000);
  if (meilleur && (!lex.meilleurMot || meilleur.points > lex.meilleurMot.points)) lex.meilleurMot = { ...meilleur };
}

export interface BilanDefi {
  plumes: number;
  serie: number;
  record: boolean;
  premierEssai: boolean;
}

export function enregistrerDefi(s: Sauvegarde, cle: string, score: number, medaille: Medaille): BilanDefi {
  const d = s.defi;
  const avant = d.scores[cle];
  const premierEssai = !avant;
  // Un défi plus ancien que le dernier joué (commencé avant minuit, fini après dans un autre onglet)
  // ne fait ni reculer ni retomber la série.
  if (premierEssai && !(d.dernierJoue && ecartJours(d.dernierJoue, cle) < 0)) {
    d.serie = d.dernierJoue && ecartJours(d.dernierJoue, cle) === 1 ? d.serie + 1 : d.dernierJoue === cle ? d.serie : 1;
    d.dernierJoue = cle;
    d.meilleureSerie = Math.max(d.meilleureSerie, d.serie);
  }
  const record = !avant || score > avant.score;
  const rang = (m: Medaille): number => (m === 'or' ? 3 : m === 'argent' ? 2 : m === 'bronze' ? 1 : 0);
  if (record || rang(medaille) > rang(avant?.medaille ?? null)) {
    d.scores[cle] = { score: Math.max(score, avant?.score ?? 0), medaille: rang(medaille) >= rang(avant?.medaille ?? null) ? medaille : avant!.medaille };
  }
  const plumes = premierEssai ? 10 + rang(medaille) * 5 : 0;
  s.plumes += plumes;
  return { plumes, serie: d.serie, record, premierEssai };
}

/** Série en cours, remise à zéro si un jour a été manqué. */
export function serieActive(s: Sauvegarde, aujourdhui: string): number {
  const d = s.defi.dernierJoue;
  if (!d) return 0;
  const e = ecartJours(d, aujourdhui);
  return e <= 1 ? s.defi.serie : 0;
}

export function acheter(s: Sauvegarde, quoi: Booster | 'coups'): boolean {
  const prix = PRIX[quoi];
  if (s.plumes < prix) return false;
  s.plumes -= prix;
  if (quoi !== 'coups') s.boosters[quoi]++;
  return true;
}

export function utiliserBooster(s: Sauvegarde, quoi: Booster): boolean {
  if (s.boosters[quoi] <= 0) return false;
  s.boosters[quoi]--;
  return true;
}

/* ---------------- Succès ---------------- */

export interface Succes {
  readonly id: string;
  readonly nom: string;
  readonly description: string;
  readonly atteint: (s: Sauvegarde) => boolean;
}

export const SUCCES: readonly Succes[] = [
  { id: 'premier-mot', nom: 'Première épreuve', description: 'Jouer ton premier mot', atteint: (s) => s.lexique.motsJoues >= 1 },
  { id: 'sept', nom: 'Belle tirade', description: 'Former un mot de 7 lettres', atteint: (s) => (s.lexique.plusLong?.length ?? 0) >= 7 },
  { id: 'neuf', nom: 'Grand format', description: 'Former un mot de 9 lettres', atteint: (s) => (s.lexique.plusLong?.length ?? 0) >= 9 },
  { id: 'cent-mots', nom: 'Vocabulaire', description: '100 mots différents', atteint: (s) => s.lexique.distincts.length >= 100 },
  { id: 'mille-mots', nom: 'Dictionnaire vivant', description: '1 000 mots différents', atteint: (s) => s.lexique.distincts.length >= 1000 },
  { id: 'rimeur', nom: 'Rimeur', description: '25 rimes au total', atteint: (s) => s.lexique.rimes >= 25 },
  { id: 'gros-mot', nom: 'Coup de maître', description: 'Un mot à 1 500 points ou plus', atteint: (s) => (s.lexique.meilleurMot?.points ?? 0) >= 1500 },
  { id: 'chapitre-1', nom: 'Casse rangée', description: 'Terminer La Casse', atteint: (s) => chapitreTermine(s, 0) },
  { id: 'chapitre-4', nom: 'Main verte', description: "Terminer Le Jardin d'encre", atteint: (s) => chapitreTermine(s, 3) },
  { id: 'campagne', nom: 'Maître typographe', description: 'Réveiller la Grande Presse', atteint: (s) => campagneTerminee(s) },
  { id: 'etoiles-90', nom: 'Constellation', description: '90 étoiles', atteint: (s) => etoilesTotales(s) >= 90 },
  { id: 'serie-7', nom: 'Fidèle au poste', description: '7 défis du jour d\'affilée', atteint: (s) => s.defi.meilleureSerie >= 7 },
  { id: 'or-defi', nom: 'Plus fort que Virgule', description: "Battre Madame Virgule au défi du jour", atteint: (s) => Object.values(s.defi.scores).some((d) => d.medaille === 'or') },
];

/** Ajoute les succès nouvellement atteints et les renvoie. */
export function verifierSucces(s: Sauvegarde): Succes[] {
  const nouveaux = SUCCES.filter((x) => !s.medailles.includes(x.id) && x.atteint(s));
  for (const x of nouveaux) s.medailles.push(x.id);
  return nouveaux;
}
