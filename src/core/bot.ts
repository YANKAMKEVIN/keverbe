import type { Dictionnaire } from './dictionnaire';
import { voisines } from './hex';
import type { Partie } from './partie';
import { pointsMot, riment } from './score';
import { type Trouvaille, trouverMots } from './solveur';

export interface ProfilBot {
  /** Vocabulaire du bot (les mots courants imitent un joueur humain). */
  readonly vocabulaire: Dictionnaire;
  readonly longueurMax: number;
}

/** Valeur stratégique d'un coup : points + progrès vers les objectifs encore ouverts. */
export function evaluerCoup(partie: Partie, t: Trouvaille): number {
  const p = partie.plateau;
  const pts = pointsMot(p, t.chemin, t.mot, partie.motPrecedent, partie.serieRimes).total;
  // Tant qu'un objectif hors score reste ouvert, il prime sur les points.
  const ouvert = partie.def.objectifs.some((o, k) => o.type !== 'score' && partie.progres[k]! < o.cible);
  let v = ouvert ? pts * 0.35 : pts;
  const chemin = new Set(t.chemin);
  partie.def.objectifs.forEach((o, k) => {
    if (partie.progres[k]! >= o.cible) return;
    switch (o.type) {
      case 'or':
        for (const i of t.chemin) if (p.tuiles[i]?.or) v += 400;
        break;
      case 'encre':
        for (const i of t.chemin) if (p.encre[i]! > 0) v += 350;
        break;
      case 'plomb': {
        // Toucher un plomb le fait couler ; vider les cases dessous le fait tomber.
        const touches = new Set<number>();
        for (const i of t.chemin) for (const j of voisines(p, i)) if (p.tuiles[j]?.type === 'plomb') touches.add(j);
        v += touches.size * 380;
        for (const i of t.chemin) {
          const c = Math.floor(i / p.lignes);
          for (let l = 0; l < i % p.lignes; l++) {
            if (p.tuiles[c * p.lignes + l]?.type === 'plomb') v += 320;
          }
        }
        break;
      }
      case 'cire': {
        const cirees = new Set<number>();
        for (const i of t.chemin) for (const j of voisines(p, i)) if (!chemin.has(j) && (p.tuiles[j]?.cire ?? 0) > 0) cirees.add(j);
        v += cirees.size * 300;
        break;
      }
      case 'long':
        if (t.mot.length >= o.longueur) v += 1000;
        break;
      case 'rime':
        if (riment(t.mot, partie.motPrecedent)) v += 700;
        break;
      case 'score':
        break;
    }
  });
  // Les bonus du plateau valent d'être déclenchés.
  for (const i of t.chemin) if (p.tuiles[i]?.special) v += 120;
  return v;
}

export function candidats(partie: Partie, dico: Dictionnaire, longueurMax: number): Trouvaille[] {
  return trouverMots(partie.plateau, dico, { longueurMax, cheminsParMot: 3 }).filter((t) => !partie.mots.includes(t.mot));
}

export function choisirCoup(partie: Partie, profil: ProfilBot, secours: Dictionnaire): Trouvaille | null {
  let liste = candidats(partie, profil.vocabulaire, profil.longueurMax);
  if (liste.length === 0) liste = candidats(partie, secours, profil.longueurMax);
  let meilleur: Trouvaille | null = null;
  let meilleurV = -Infinity;
  for (const t of liste) {
    const v = evaluerCoup(partie, t);
    if (v > meilleurV || (v === meilleurV && meilleur && t.mot < meilleur.mot)) {
      meilleur = t;
      meilleurV = v;
    }
  }
  return meilleur;
}

/** Joue une partie entière ; renvoie le nombre de coups joués. */
export function jouerJusquAuBout(partie: Partie, profil: ProfilBot, secours: Dictionnaire, maxCoups = 200): number {
  let n = 0;
  while (partie.etat === 'en-cours' && n < maxCoups) {
    const coup = choisirCoup(partie, profil, secours);
    if (!coup) break;
    const r = partie.jouer(coup.chemin);
    if (!r.ok) break;
    n++;
  }
  return n;
}
