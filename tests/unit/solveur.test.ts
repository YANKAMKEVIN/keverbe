import { describe, expect, it } from 'vitest';
import { creerPlateau, motDuChemin, verifierChemin } from '../../src/core/plateau';
import { creerRng } from '../../src/core/rng';
import { cheminPour, existeUnMot, trouverMots } from '../../src/core/solveur';
import { dicos } from './aide';

describe('Solveur', () => {
  it('ne trouve que des mots valides sur des chemins valides', () => {
    const { mots } = dicos();
    for (let g = 1; g <= 10; g++) {
      const p = creerPlateau({ cols: 7, lignes: 7, pOr: 0 }, creerRng(g));
      const res = trouverMots(p, mots);
      expect(res.length).toBeGreaterThan(20);
      for (const t of res) {
        expect(verifierChemin(p, t.chemin)).toBeNull();
        expect(motDuChemin(p, t.chemin)).toBe(t.mot);
        expect(mots.contient(t.mot)).toBe(true);
      }
    }
  });

  it('retrouve le chemin d\'un mot tapé au clavier', () => {
    const { mots } = dicos();
    const p = creerPlateau({ cols: 7, lignes: 7, pOr: 0 }, creerRng(5));
    const t = trouverMots(p, mots, { longueurMin: 5 })[0]!;
    const c = cheminPour(p, t.mot.toLowerCase());
    expect(c).not.toBeNull();
    expect(motDuChemin(p, c!)).toBe(t.mot);
    expect(cheminPour(p, 'ZZZZZ')).toBeNull();
  });

  it('gère la tuile QU', () => {
    const { mots } = dicos();
    const p = creerPlateau({ cols: 2, lignes: 2, pOr: 0 }, creerRng(1));
    p.tuiles[0]!.face = 'QU';
    p.tuiles[1]!.face = 'A';
    p.tuiles[2]!.face = 'I';
    p.tuiles[3]!.face = 'S';
    const res = trouverMots(p, mots).map((t) => t.mot);
    expect(res).toContain('QUAI');
    expect(existeUnMot(p, mots)).toBe(true);
  });

  it('reste rapide sur un grand plateau', () => {
    const { mots } = dicos();
    const p = creerPlateau({ cols: 7, lignes: 8, pOr: 0 }, creerRng(77));
    const t0 = performance.now();
    for (let k = 0; k < 10; k++) trouverMots(p, mots);
    expect((performance.now() - t0) / 10).toBeLessThan(80);
  });
});
