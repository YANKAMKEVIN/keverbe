import type { Dictionnaire } from './dictionnaire';
import type { Face } from './lettres';
import type { NiveauDef } from './niveau';
import {
  type Apparition, type Deplacement, type Effet, type Plateau,
  appliquerChemin, creerPlateau, estSelectionnable, melangerLettres, motDuChemin, verifierChemin,
} from './plateau';
import { type Rng, creerRng } from './rng';
import { type DetailPoints, POINTS_PAR_COUP_RESTANT, pointsMot } from './score';
import { existeUnMot, trouverMots } from './solveur';

export type EtatPartie = 'en-cours' | 'gagnee' | 'perdue';

export type Refus = 'chemin' | 'court' | 'inconnu' | 'deja' | 'terminee';

export type ResultatCoup =
  | { readonly ok: false; readonly raison: Refus; readonly mot: string }
  | {
      readonly ok: true;
      readonly mot: string;
      readonly points: DetailPoints;
      readonly effet: Effet;
      /** Mélange automatique si plus aucun mot n'était possible. */
      readonly melangeAuto: Deplacement[] | null;
      readonly etat: EtatPartie;
      readonly bonusFinal: number;
    };

export interface Statistiques {
  meilleurMot: { mot: string; points: number } | null;
  plusLong: string | null;
  rimes: number;
  meilleureSerie: number;
}

/** Nombre minimal de mots jouables sur le plateau au début d'une partie. */
export const MOTS_AU_DEPART = 8;

export class Partie {
  readonly def: NiveauDef;
  readonly plateau: Plateau;
  private readonly dico: Dictionnaire;
  private readonly rng: Rng;
  private readonly apparition: Apparition;
  score = 0;
  coupsJoues = 0;
  coupsAjoutes = 0;
  etat: EtatPartie = 'en-cours';
  bonusFinal = 0;
  serieRimes = 0;
  readonly mots: string[] = [];
  readonly stats: Statistiques = { meilleurMot: null, plusLong: null, rimes: 0, meilleureSerie: 0 };
  /** Avancement par objectif (même ordre que def.objectifs). */
  readonly progres: number[];
  private compteurs = { or: 0, encre: 0, plomb: 0, cire: 0, rime: 0, long: new Map<number, number>() };

  constructor(def: NiveauDef, dico: Dictionnaire) {
    this.def = def;
    this.dico = dico;
    this.rng = creerRng(def.graine);
    this.plateau = creerPlateau(def.plateau, this.rng);
    this.apparition = {
      pOr: def.plateau.pOr,
      plombsATomber: Math.max(0, def.plombsATomber),
      plombsMaxSimultanes: def.plombsMax,
    };
    this.progres = def.objectifs.map(() => 0);
    // Un plateau de départ doit offrir un vrai choix de mots : sinon on mélange les lettres libres.
    let essais = 0;
    while (essais++ < 20 && trouverMots(this.plateau, dico, { limite: MOTS_AU_DEPART }).length < MOTS_AU_DEPART) melangerLettres(this.plateau, this.rng);
    essais = 0;
    while (!existeUnMot(this.plateau, dico) && essais++ < 20) melangerLettres(this.plateau, this.rng);
  }

  get coupsRestants(): number {
    return this.def.coups + this.coupsAjoutes - this.coupsJoues;
  }

  get motPrecedent(): string | null {
    return this.mots[this.mots.length - 1] ?? null;
  }

  objectifsAtteints(): boolean {
    return this.def.objectifs.every((o, k) => this.progres[k]! >= o.cible);
  }

  etoiles(): 0 | 1 | 2 | 3 {
    if (this.etat !== 'gagnee') return 0;
    if (this.def.mode === 'libre') return 0;
    const [deux, trois] = this.def.etoiles;
    return this.score >= trois ? 3 : this.score >= deux ? 2 : 1;
  }

  /** Valide un mot sans le jouer (aperçu pendant la sélection). */
  evaluer(chemin: readonly number[]): { mot: string; statut: 'court' | 'inconnu' | 'deja' | 'valide' | 'chemin'; points: number } {
    const mot = motDuChemin(this.plateau, chemin);
    if (verifierChemin(this.plateau, chemin)) return { mot, statut: 'chemin', points: 0 };
    if (mot.length < 3) return { mot, statut: 'court', points: 0 };
    if (!this.dico.contient(mot)) return { mot, statut: 'inconnu', points: 0 };
    if (this.mots.includes(mot)) return { mot, statut: 'deja', points: 0 };
    const pts = pointsMot(this.plateau, chemin, mot, this.motPrecedent, this.serieRimes);
    return { mot, statut: 'valide', points: pts.total };
  }

  jouer(chemin: readonly number[]): ResultatCoup {
    const mot = motDuChemin(this.plateau, chemin);
    if (this.etat !== 'en-cours') return { ok: false, raison: 'terminee', mot };
    if (verifierChemin(this.plateau, chemin)) return { ok: false, raison: 'chemin', mot };
    if (mot.length < 3) return { ok: false, raison: 'court', mot };
    if (!this.dico.contient(mot)) return { ok: false, raison: 'inconnu', mot };
    if (this.mots.includes(mot)) return { ok: false, raison: 'deja', mot };

    const points = pointsMot(this.plateau, chemin, mot, this.motPrecedent, this.serieRimes);
    const effet = appliquerChemin(this.plateau, chemin, this.rng, this.apparition, mot.length);
    this.mots.push(mot);
    this.coupsJoues++;
    this.score += points.total;
    this.serieRimes = points.serieRimes;
    if (points.rime) {
      this.stats.rimes++;
      this.compteurs.rime++;
    }
    this.stats.meilleureSerie = Math.max(this.stats.meilleureSerie, points.serieRimes);
    if (!this.stats.meilleurMot || points.total > this.stats.meilleurMot.points) this.stats.meilleurMot = { mot, points: points.total };
    if (!this.stats.plusLong || mot.length > this.stats.plusLong.length) this.stats.plusLong = mot;
    this.compteurs.or += effet.orGagne;
    this.compteurs.encre += effet.encreNettoyee;
    this.compteurs.plomb += effet.plombsLivres.length;
    this.compteurs.cire += effet.cire.filter((c) => c.cire === 0).length;
    for (const o of this.def.objectifs) {
      if (o.type === 'long' && mot.length >= o.longueur) {
        this.compteurs.long.set(o.longueur, (this.compteurs.long.get(o.longueur) ?? 0) + 1);
      }
    }
    this.majProgres();

    let melangeAuto: Deplacement[] | null = null;
    if (!existeUnMot(this.plateau, this.dico)) {
      melangeAuto = [];
      let essais = 0;
      do melangeAuto.push(...melangerLettres(this.plateau, this.rng));
      while (!existeUnMot(this.plateau, this.dico) && essais++ < 20);
    }

    this.verifierFin();
    return { ok: true, mot, points, effet, melangeAuto, etat: this.etat, bonusFinal: this.bonusFinal };
  }

  private majProgres(): void {
    this.def.objectifs.forEach((o, k) => {
      let v = 0;
      switch (o.type) {
        case 'score': v = this.score; break;
        case 'or': v = this.compteurs.or; break;
        case 'encre': v = this.compteurs.encre; break;
        case 'plomb': v = this.compteurs.plomb; break;
        case 'cire': v = this.compteurs.cire; break;
        case 'rime': v = this.compteurs.rime; break;
        case 'long': v = this.compteurs.long.get(o.longueur) ?? 0; break;
      }
      this.progres[k] = Math.min(v, o.cible);
    });
  }

  private verifierFin(): void {
    if (this.def.jusquAuBout) {
      if (this.coupsRestants <= 0) this.etat = 'gagnee';
      return;
    }
    if (this.objectifsAtteints() && this.def.objectifs.length > 0) {
      this.etat = 'gagnee';
      this.bonusFinal = Number.isFinite(this.coupsRestants) ? this.coupsRestants * POINTS_PAR_COUP_RESTANT : 0;
      this.score += this.bonusFinal;
      return;
    }
    if (this.coupsRestants <= 0) this.etat = 'perdue';
  }

  /** Coups supplémentaires (bonus acheté après une défaite). */
  ajouterCoups(n: number): void {
    this.coupsAjoutes += n;
    if (this.etat === 'perdue' && this.coupsRestants > 0) this.etat = 'en-cours';
  }

  melanger(): Deplacement[] {
    const dep = melangerLettres(this.plateau, this.rng);
    let essais = 0;
    while (!existeUnMot(this.plateau, this.dico) && essais++ < 20) dep.push(...melangerLettres(this.plateau, this.rng));
    return dep;
  }

  /** Joker : remplace la lettre d'une tuile libre. */
  changerLettre(idx: number, face: Face): boolean {
    const t = this.plateau.tuiles[idx] ?? null;
    if (!estSelectionnable(t)) return false;
    t.face = face;
    return true;
  }
}
