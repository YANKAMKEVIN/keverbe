export type Objectif =
  | { readonly type: 'score'; readonly cible: number }
  | { readonly type: 'or'; readonly cible: number }
  | { readonly type: 'encre'; readonly cible: number }
  | { readonly type: 'plomb'; readonly cible: number }
  | { readonly type: 'cire'; readonly cible: number }
  | { readonly type: 'long'; readonly cible: number; readonly longueur: number }
  | { readonly type: 'rime'; readonly cible: number };

export type TypeObjectif = Objectif['type'];

export function libelleObjectif(o: Objectif): string {
  switch (o.type) {
    case 'score':
      return `Atteins ${o.cible.toLocaleString('fr-FR')} points`;
    case 'or':
      return `Collecte ${o.cible} sceau${o.cible > 1 ? 'x' : ''} d'or`;
    case 'encre':
      return `Nettoie ${o.cible} tache${o.cible > 1 ? 's' : ''} d'encre`;
    case 'plomb':
      return `Fais descendre ${o.cible} plomb${o.cible > 1 ? 's' : ''}`;
    case 'cire':
      return `Brise ${o.cible} cachet${o.cible > 1 ? 's' : ''} de cire`;
    case 'long':
      return `Forme ${o.cible} mot${o.cible > 1 ? 's' : ''} de ${o.longueur} lettres ou plus`;
    case 'rime':
      return `Enchaîne ${o.cible} rime${o.cible > 1 ? 's' : ''}`;
  }
}

export function libelleCourt(o: Objectif): string {
  switch (o.type) {
    case 'score':
      return 'Points';
    case 'or':
      return 'Sceaux';
    case 'encre':
      return 'Encre';
    case 'plomb':
      return 'Plombs';
    case 'cire':
      return 'Cachets';
    case 'long':
      return `${o.longueur}+ lettres`;
    case 'rime':
      return 'Rimes';
  }
}
