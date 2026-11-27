/** Les huit ateliers de la campagne : univers, couleurs et récit. */
export interface Chapitre {
  readonly index: number;
  readonly nom: string;
  readonly sousTitre: string;
  /** Couleur d'accent (hex) et teinte de fond de l'atelier. */
  readonly accent: string;
  readonly fond: string;
  /** Motif SVG décoratif de l'atelier. */
  readonly motif: 'casse' | 'papier' | 'forge' | 'jardin' | 'biblio' | 'astres' | 'marche' | 'presse';
  /** Étoiles nécessaires pour ouvrir l'atelier. */
  readonly etoilesRequises: number;
  readonly intro: readonly string[];
  readonly fin: string;
}

export const NIVEAUX_PAR_CHAPITRE = 15;

export const CHAPITRES: readonly Chapitre[] = [
  {
    index: 0, nom: 'La Casse', sousTitre: 'Où dorment les lettres', accent: '#e0b25a', fond: '#14203d', motif: 'casse', etoilesRequises: 0,
    intro: [
      "Te voilà enfin, apprenti ! Je suis Madame Virgule, gardienne de l'Atelier Keverbe.",
      "Cette nuit, une tempête d'encre a tout renversé. Les lettres se sont mélangées dans la casse.",
      "Relie des lettres voisines pour former des mots. Chaque mot remet de l'ordre dans l'atelier.",
    ],
    fin: "La casse respire de nouveau. Mais j'entends du bruit du côté de la papeterie…",
  },
  {
    index: 1, nom: 'La Papeterie', sousTitre: 'Feuilles et sceaux d\'or', accent: '#7fc8a9', fond: '#11302d', motif: 'papier', etoilesRequises: 20,
    intro: [
      "Les sceaux d'or de la papeterie se sont collés aux lettres.",
      'Une lettre dorée compte double. Glisse-la dans tes mots pour récupérer les sceaux.',
    ],
    fin: 'Tous les sceaux sont rangés. La fonderie, elle, gronde encore.',
  },
  {
    index: 2, nom: 'La Fonderie', sousTitre: 'Le poids des plombs', accent: '#f08a4b', fond: '#2b1712', motif: 'forge', etoilesRequises: 42,
    intro: [
      'À la fonderie, les plombs encombrent les étagères.',
      "Un plomb ne s'épelle pas. Forme un mot qui le touche : il coule d'une case. Vide les cases dessous : il tombe. Arrivé en bas, il est à toi.",
    ],
    fin: "Les plombs sont au chaud dans leur bac. Mais qui a renversé l'encre dans le jardin ?",
  },
  {
    index: 3, nom: "Le Jardin d'encre", sousTitre: 'Taches et fleurs de plume', accent: '#58c4d8', fond: '#0d2a33', motif: 'jardin', etoilesRequises: 65,
    intro: [
      "L'encre a coulé sur les allées du jardin. Les cases tachées sont sombres.",
      "Utilise les lettres posées sur une tache pour l'effacer. Certaines taches sont épaisses : il faut deux passages.",
    ],
    fin: 'Le jardin refleurit. La bibliothèque, elle, est restée scellée…',
  },
  {
    index: 4, nom: 'La Bibliothèque scellée', sousTitre: 'Cachets de cire', accent: '#e4573d', fond: '#2c1220', motif: 'biblio', etoilesRequises: 88,
    intro: [
      'Des cachets de cire bloquent les lettres les plus précieuses.',
      "Une lettre scellée ne se sélectionne pas. Forme un mot juste à côté pour faire craquer la cire.",
    ],
    fin: 'Les livres respirent. Là-haut, l\'observatoire attend ses poètes.',
  },
  {
    index: 5, nom: "L'Observatoire des rimes", sousTitre: 'Quand les mots résonnent', accent: '#a98bf0', fond: '#1a1438', motif: 'astres', etoilesRequises: 112,
    intro: [
      "Ici, les étoiles écoutent les rimes. Deux mots qui finissent pareil font vibrer la coupole.",
      'Enchaîne-les : chaque rime de la série multiplie tes points.',
    ],
    fin: "La coupole chante. Le marché des mots rouvre ses étals !",
  },
  {
    index: 6, nom: 'Le Marché des mots', sousTitre: 'Tout se mélange', accent: '#f2c14e', fond: '#2a2110', motif: 'marche', etoilesRequises: 136,
    intro: [
      "Au marché, tout ce que tu as appris se croise : or, plombs, encre, cire et rimes.",
      'Garde un œil sur tes objectifs, et tes coups pour la fin : chaque coup restant rapporte des points.',
    ],
    fin: "Il ne reste qu'une machine à réveiller : la Grande Presse.",
  },
  {
    index: 7, nom: 'La Grande Presse', sousTitre: "Le cœur de l'atelier", accent: '#f6e7c1', fond: '#121212', motif: 'presse', etoilesRequises: 160,
    intro: [
      "La Grande Presse imprime tous les mots du monde. Elle s'est grippée pendant la tempête.",
      'Mets-y tout ton vocabulaire, apprenti. Je crois en toi.',
    ],
    fin: "La Grande Presse tourne ! L'Atelier Keverbe est sauvé, et tu en es désormais maître typographe.",
  },
];
