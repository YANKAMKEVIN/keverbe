import { describe, expect, it } from 'vitest';
import { TITRES_VICTOIRE, phrasePerformance, raisonDefaite, titreVictoire } from '../../src/core/eloges';

const rien = { meilleurMot: null, plusLong: null, rimes: 0, meilleureSerie: 0, coupsRestants: 0 };

describe('Mots du bilan', () => {
  it('huit titres de victoire, tous différents', () => {
    const tous = Object.values(TITRES_VICTOIRE).flat();
    expect(tous.length).toBeGreaterThanOrEqual(8);
    expect(new Set(tous).size).toBe(tous.length);
  });

  it('le titre varie d’un niveau à l’autre et reste dans la famille des étoiles gagnées', () => {
    for (const e of [1, 2, 3] as const) {
      const vus = new Set(Array.from({ length: 12 }, (_, n) => titreVictoire(e, n + 1)));
      expect(vus.size).toBe(TITRES_VICTOIRE[e].length);
      for (const t of vus) expect(TITRES_VICTOIRE[e]).toContain(t);
    }
    expect(TITRES_VICTOIRE[1]).toContain(titreVictoire(0, 4));
    expect(titreVictoire(3, 5, 1200)).toBe(titreVictoire(3, 5, 1200));
  });

  it('la phrase nomme l’exploit le plus remarquable', () => {
    expect(phrasePerformance({ ...rien, meilleureSerie: 4, plusLong: 'CASSEROLE' })).toBe("4 rimes d'affilée, quelle oreille !");
    expect(phrasePerformance({ ...rien, plusLong: 'CASSEROLE' })).toBe('« CASSEROLE », un mot de 9 lettres !');
    expect(phrasePerformance({ ...rien, coupsRestants: 5, plusLong: 'CHAT' })).toBe("Fini avec 5 mots d'avance.");
    expect(phrasePerformance({ ...rien, rimes: 2 })).toBe('2 rimes dans la partie.');
    expect(phrasePerformance({ ...rien, meilleurMot: { mot: 'PLUME', points: 1240 } })).toBe("« PLUME » t'a rapporté 1\u202f240 points.");
    expect(phrasePerformance(rien)).toBe('Chaque mot a compté.');
  });

  it('la défaite dit ce qui manquait, en visant l’objectif le plus proche du but', () => {
    expect(raisonDefaite([{ type: 'score', cible: 1000 }], [880])).toBe('Plus de mots disponibles : il te manquait 120 points.');
    expect(raisonDefaite([{ type: 'score', cible: 1000 }, { type: 'or', cible: 4 }], [200, 3])).toBe("Plus de mots disponibles : il te manquait 1 sceau d'or.");
    expect(raisonDefaite([{ type: 'long', cible: 3, longueur: 6 }], [1])).toBe('Plus de mots disponibles : il te manquait 2 mots de 6 lettres ou plus.');
    expect(raisonDefaite([{ type: 'long', cible: 3, longueur: 6 }], [2])).toBe('Plus de mots disponibles : il te manquait 1 mot de 6 lettres ou plus.');
    expect(raisonDefaite([{ type: 'rime', cible: 2 }, { type: 'encre', cible: 5 }, { type: 'plomb', cible: 2 }, { type: 'cire', cible: 3 }], [2, 5, 2, 1])).toBe('Plus de mots disponibles : il te manquait 2 cachets de cire.');
    expect(raisonDefaite([{ type: 'score', cible: 100 }], [100])).toBe('Plus de mots disponibles.');
    expect(raisonDefaite([{ type: 'score', cible: 2000 }], [510])).toBe('Plus de mots disponibles : il te manquait 1\u202f490 points.');
    expect(raisonDefaite([{ type: 'score', cible: 100 }], [])).toBe('Plus de mots disponibles : il te manquait 100 points.');
  });
});
