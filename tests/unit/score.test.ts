import { describe, expect, it } from 'vitest';
import { creerPlateau } from '../../src/core/plateau';
import { creerRng } from '../../src/core/rng';
import { multiplicateurLongueur, multiplicateurRime, pointsMot, riment } from '../../src/core/score';

describe('Score', () => {
  it('rime sur les deux dernières lettres', () => {
    expect(riment('CHANTER', 'DANSER')).toBe(true);
    expect(riment('CHANTER', 'CHANTER')).toBe(false);
    expect(riment('MAISON', 'SAISON')).toBe(true);
    expect(riment('MAISON', 'MAISONS')).toBe(false);
    expect(riment('MAISON', null)).toBe(false);
  });

  it('récompense les mots longs et les séries de rimes', () => {
    expect(multiplicateurLongueur(3)).toBe(1);
    expect(multiplicateurLongueur(7)).toBe(5);
    expect(multiplicateurRime(0)).toBe(1);
    expect(multiplicateurRime(1)).toBe(1.5);
    expect(multiplicateurRime(9)).toBe(3);
  });

  it('un sceau d\'or double la lettre', () => {
    const p = creerPlateau({ cols: 3, lignes: 3, pOr: 0 }, creerRng(1));
    for (const t of p.tuiles) if (t) t.face = 'A';
    const sans = pointsMot(p, [0, 1, 2], 'AAA', null, 0).total;
    p.tuiles[1]!.or = true;
    const avec = pointsMot(p, [0, 1, 2], 'AAA', null, 0).total;
    expect(sans).toBe(30);
    expect(avec).toBe(40);
  });
});
